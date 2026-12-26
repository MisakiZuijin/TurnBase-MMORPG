/**
 * Lightweight, zero-dependency MQTT 3.1.1 over WebSocket (WSS) client for browser environments.
 * Supports CONNECT (with Last Will & Testament), CONNACK, SUBSCRIBE (QoS 0), PUBLISH (QoS 0),
 * PINGREQ/PINGRESP keepalive, and clean DISCONNECT.
 * Works natively on static hosts (Vercel, Netlify, Cloudflare Pages) with zero backend or Firebase.
 */

export interface MqttWsOptions {
  url: string;
  clientId: string;
  keepAliveSec?: number;
  will?: {
    topic: string;
    payload: string;
  };
  onConnect: () => void;
  onMessage: (topic: string, payload: string) => void;
  onClose: (opened: boolean) => void;
}

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

function encodeUtf8String(str: string): Uint8Array {
  const bytes = textEncoder.encode(str);
  const out = new Uint8Array(2 + bytes.length);
  out[0] = (bytes.length >> 8) & 0xff;
  out[1] = bytes.length & 0xff;
  out.set(bytes, 2);
  return out;
}

function encodeRemainingLength(len: number): Uint8Array {
  const out: number[] = [];
  let x = len;
  do {
    let encodedByte = x % 128;
    x = Math.floor(x / 128);
    if (x > 0) encodedByte |= 0x80;
    out.push(encodedByte);
  } while (x > 0);
  return new Uint8Array(out);
}

function concatBytes(chunks: Uint8Array[]): Uint8Array<ArrayBuffer> {
  let total = 0;
  for (const c of chunks) total += c.length;
  const out = new Uint8Array(new ArrayBuffer(total));
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.length;
  }
  return out;
}

function buildConnectPacket(
  clientId: string,
  keepAliveSec: number,
  will?: { topic: string; payload: string }
): Uint8Array<ArrayBuffer> {
  const protoName = encodeUtf8String('MQTT');
  const protoLevel = new Uint8Array([4]); // MQTT 3.1.1
  let connectFlags = 0x02; // Clean Session
  if (will) connectFlags |= 0x04; // Will Flag (QoS 0, retain 0)
  const flagsAndKeepAlive = new Uint8Array([
    connectFlags,
    (keepAliveSec >> 8) & 0xff,
    keepAliveSec & 0xff,
  ]);
  const payloadParts: Uint8Array[] = [encodeUtf8String(clientId)];
  if (will) {
    payloadParts.push(encodeUtf8String(will.topic));
    payloadParts.push(encodeUtf8String(will.payload));
  }
  const body = concatBytes([protoName, protoLevel, flagsAndKeepAlive, ...payloadParts]);
  const remLen = encodeRemainingLength(body.length);
  return concatBytes([new Uint8Array([0x10]), remLen, body]);
}

function buildSubscribePacket(packetId: number, topics: string[]): Uint8Array<ArrayBuffer> {
  const header = new Uint8Array([(packetId >> 8) & 0xff, packetId & 0xff]);
  const parts: Uint8Array[] = [header];
  for (const t of topics) {
    parts.push(encodeUtf8String(t));
    parts.push(new Uint8Array([0x00])); // QoS 0
  }
  const body = concatBytes(parts);
  const remLen = encodeRemainingLength(body.length);
  return concatBytes([new Uint8Array([0x82]), remLen, body]);
}

function buildPublishPacket(topic: string, payload: string): Uint8Array<ArrayBuffer> {
  const topicBytes = encodeUtf8String(topic);
  const payloadBytes = textEncoder.encode(payload);
  const body = concatBytes([topicBytes, payloadBytes]);
  const remLen = encodeRemainingLength(body.length);
  return concatBytes([new Uint8Array([0x30]), remLen, body]);
}

export class MqttWsClient {
  private ws: WebSocket | null = null;
  private pingTimer: number | null = null;
  private openTimer: number | null = null;
  private rxBuf: Uint8Array = new Uint8Array(0);
  private packetId = 1;
  private connected = false;
  private closed = false;
  private opts: MqttWsOptions;

  constructor(opts: MqttWsOptions) {
    this.opts = opts;
  }

  public connect(connectTimeoutMs = 4500) {
    if (this.closed) return;
    let ws: WebSocket;
    try {
      ws = new WebSocket(this.opts.url, ['mqtt']);
    } catch {
      this.opts.onClose(false);
      return;
    }
    ws.binaryType = 'arraybuffer';
    this.ws = ws;

    this.openTimer = window.setTimeout(() => {
      this.openTimer = null;
      if (!this.connected && !this.closed) {
        this.forceClose(false);
      }
    }, connectTimeoutMs);

    ws.onopen = () => {
      if (this.closed || this.ws !== ws) return;
      const keepAlive = this.opts.keepAliveSec ?? 25;
      try {
        ws.send(buildConnectPacket(this.opts.clientId, keepAlive, this.opts.will));
      } catch {
        this.forceClose(false);
      }
    };

    ws.onmessage = (evt) => {
      if (this.closed || this.ws !== ws) return;
      if (evt.data instanceof ArrayBuffer) {
        this.appendAndParse(new Uint8Array(evt.data));
      } else if (evt.data instanceof Blob) {
        evt.data.arrayBuffer().then((ab) => {
          if (!this.closed && this.ws === ws) {
            this.appendAndParse(new Uint8Array(ab));
          }
        });
      }
    };

    ws.onclose = () => {
      const wasConnected = this.connected;
      this.cleanupSocketOnly();
      if (!this.closed) {
        this.closed = true;
        this.opts.onClose(wasConnected);
      }
    };

    ws.onerror = () => {
      // onclose handles teardown
    };
  }

  public subscribe(topics: string[]) {
    if (!this.connected || !this.ws || this.ws.readyState !== WebSocket.OPEN || topics.length === 0) return;
    this.packetId = (this.packetId % 65000) + 1;
    try {
      this.ws.send(buildSubscribePacket(this.packetId, topics));
    } catch {
      // ignore
    }
  }

  public publish(topic: string, payload: string) {
    if (!this.connected || !this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    try {
      this.ws.send(buildPublishPacket(topic, payload));
    } catch {
      // ignore
    }
  }

  public disconnect() {
    if (this.closed) return;
    this.closed = true;
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      try {
        this.ws.send(new Uint8Array([0xe0, 0x00])); // DISCONNECT
      } catch {
        // ignore
      }
    }
    this.cleanupSocketOnly();
  }

  private forceClose(wasConnected: boolean) {
    this.cleanupSocketOnly();
    if (!this.closed) {
      this.closed = true;
      this.opts.onClose(wasConnected);
    }
  }

  private cleanupSocketOnly() {
    this.connected = false;
    if (this.openTimer !== null) {
      window.clearTimeout(this.openTimer);
      this.openTimer = null;
    }
    if (this.pingTimer !== null) {
      window.clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
    if (this.ws) {
      const s = this.ws;
      this.ws = null;
      s.onopen = null;
      s.onmessage = null;
      s.onclose = null;
      s.onerror = null;
      try {
        s.close();
      } catch {
        // ignore
      }
    }
    this.rxBuf = new Uint8Array(0);
  }

  private appendAndParse(chunk: Uint8Array) {
    if (this.rxBuf.length === 0) {
      this.rxBuf = chunk;
    } else {
      const merged = new Uint8Array(this.rxBuf.length + chunk.length);
      merged.set(this.rxBuf, 0);
      merged.set(chunk, this.rxBuf.length);
      this.rxBuf = merged;
    }

    let offset = 0;
    while (offset + 2 <= this.rxBuf.length) {
      const headerByte = this.rxBuf[offset];
      let multiplier = 1;
      let remLen = 0;
      let lenBytes = 0;
      let complete = false;

      for (let i = 1; i <= 4; i++) {
        if (offset + i >= this.rxBuf.length) break;
        const b = this.rxBuf[offset + i];
        remLen += (b & 0x7f) * multiplier;
        multiplier *= 128;
        lenBytes = i;
        if ((b & 0x80) === 0) {
          complete = true;
          break;
        }
      }

      if (!complete) break;
      const packetTotal = 1 + lenBytes + remLen;
      if (offset + packetTotal > this.rxBuf.length) break;

      const bodyStart = offset + 1 + lenBytes;
      const bodyEnd = offset + packetTotal;
      this.handlePacket(headerByte, this.rxBuf.subarray(bodyStart, bodyEnd));
      offset = bodyEnd;
    }

    if (offset > 0) {
      this.rxBuf = offset >= this.rxBuf.length ? new Uint8Array(0) : this.rxBuf.slice(offset);
    }
  }

  private handlePacket(headerByte: number, body: Uint8Array) {
    const packetType = (headerByte >> 4) & 0x0f;
    if (packetType === 2) {
      // CONNACK
      if (body.length >= 2 && body[1] === 0) {
        if (this.openTimer !== null) {
          window.clearTimeout(this.openTimer);
          this.openTimer = null;
        }
        this.connected = true;
        const keepAliveMs = Math.max(10_000, ((this.opts.keepAliveSec ?? 25) - 5) * 1000);
        this.pingTimer = window.setInterval(() => {
          if (this.ws && this.ws.readyState === WebSocket.OPEN) {
            try {
              this.ws.send(new Uint8Array([0xc0, 0x00])); // PINGREQ
            } catch {
              // ignore
            }
          }
        }, keepAliveMs);
        this.opts.onConnect();
      } else {
        this.forceClose(false);
      }
      return;
    }

    if (packetType === 3) {
      // PUBLISH
      if (body.length < 2) return;
      const topicLen = (body[0] << 8) | body[1];
      if (2 + topicLen > body.length) return;
      const topic = textDecoder.decode(body.subarray(2, 2 + topicLen));
      const qos = (headerByte >> 1) & 0x03;
      const payloadStart = 2 + topicLen + (qos > 0 ? 2 : 0);
      if (payloadStart > body.length) return;
      const payload = textDecoder.decode(body.subarray(payloadStart));
      this.opts.onMessage(topic, payload);
    }
  }
}

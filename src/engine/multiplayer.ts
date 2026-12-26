import {
  JobId,
  MultiplayerChatMessage,
  MultiplayerInvite,
  MultiplayerPartyState,
  RegionId,
  RemotePlayerState,
  WorldEventId,
} from '../types/game';

export interface ServerClockSync {
  day: number;
  worldSeconds: number;
  hour: number;
  minute: number;
  second: number;
  worldEventId: WorldEventId;
}

export interface RemoteActionEvent {
  playerId: string;
  playerName: string;
  kind: string;
  color: string;
  x: number;
  y: number;
  tx: number;
  ty: number;
  radius: number;
  label: string;
}

export interface PartyAssistEvent {
  fromId: string;
  fromName: string;
  regionId: RegionId;
  templateId: string;
  mobName: string;
  x: number;
  y: number;
  damage: number;
  killed: boolean;
  baseExp: number;
  jobExp: number;
  gold: number;
}

export interface PartySupportEvent {
  fromId: string;
  fromName: string;
  healAmount: number;
  shieldAmount: number;
  buffType: string;
  buffPower: number;
  buffTurns: number;
  skillName: string;
}

export interface LocalPlayerBroadcast {
  name: string;
  jobId: JobId;
  jobTier: 1 | 2 | 3;
  level: number;
  regionId: RegionId;
  x: number;
  y: number;
  facing: 'left' | 'right';
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  shield: number;
  isMoving: boolean;
  npcCount: number;
}

export interface MultiplayerCallbacks {
  onStateChanged: () => void;
  onClockSync: (clock: ServerClockSync, dayRolled: boolean) => void;
  onRemoteAction: (act: RemoteActionEvent) => void;
  onPartyAssist: (assist: PartyAssistEvent) => void;
  onPartySupport: (support: PartySupportEvent) => void;
  onNotice: (text: string) => void;
}

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private es: EventSource | null = null;
  private wsOpenTimer: number | null = null;
  private sseHeartbeatTimer: number | null = null;
  private reconnectTimer: number | null = null;
  private reconnectDelayMs = 1200;
  private closedManually = false;
  private preferSse = false;
  private sessionToken: string | null = null;
  private callbacks: MultiplayerCallbacks;
  private lastProfile: LocalPlayerBroadcast | null = null;
  private lastSentAt = 0;
  private pendingJoinCode: string | null = null;
  private unloadHandlerBound: (() => void) | null = null;

  public connected = false;
  public transportMode: 'ws' | 'sse' | 'none' = 'none';
  public selfId: string | null = null;
  public remotePlayers = new Map<string, RemotePlayerState>();
  public party: MultiplayerPartyState | null = null;
  public incomingInvites: MultiplayerInvite[] = [];
  public chatMessages: MultiplayerChatMessage[] = [];

  constructor(callbacks: MultiplayerCallbacks) {
    this.callbacks = callbacks;
    if (typeof window !== 'undefined') {
      try {
        const params = new URLSearchParams(window.location.search);
        const code = (params.get('join') || params.get('party') || '')
          .toUpperCase()
          .replace(/[^A-Z0-9]/g, '')
          .slice(0, 8);
        if (code.length >= 4) {
          this.pendingJoinCode = code;
        }
      } catch {
        // ignore URL parse error
      }
      this.unloadHandlerBound = () => this.sendLeaveBeacon();
      window.addEventListener('beforeunload', this.unloadHandlerBound);
    }
  }

  public connect(initialProfile: LocalPlayerBroadcast) {
    this.lastProfile = initialProfile;
    this.closedManually = false;
    if (this.connected) {
      this.sendJson({ type: 'player:hello', ...initialProfile });
      return;
    }
    if (this.ws && this.ws.readyState === WebSocket.CONNECTING) return;
    if (this.es && this.es.readyState !== EventSource.CLOSED) return;
    if (this.preferSse) {
      this.openSse();
    } else {
      this.openSocket();
    }
  }

  public disconnect() {
    this.closedManually = true;
    this.clearTimers();
    this.sendLeaveBeacon();
    this.closeTransports();
    this.connected = false;
    this.transportMode = 'none';
    this.selfId = null;
    this.sessionToken = null;
    this.remotePlayers.clear();
    this.party = null;
    this.incomingInvites = [];
    this.callbacks.onStateChanged();
  }

  public destroy() {
    this.disconnect();
    if (typeof window !== 'undefined' && this.unloadHandlerBound) {
      window.removeEventListener('beforeunload', this.unloadHandlerBound);
      this.unloadHandlerBound = null;
    }
  }

  private clearTimers() {
    if (this.wsOpenTimer !== null) {
      window.clearTimeout(this.wsOpenTimer);
      this.wsOpenTimer = null;
    }
    if (this.sseHeartbeatTimer !== null) {
      window.clearInterval(this.sseHeartbeatTimer);
      this.sseHeartbeatTimer = null;
    }
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  private closeTransports() {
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
    if (this.es) {
      const es = this.es;
      this.es = null;
      es.onmessage = null;
      es.onerror = null;
      try {
        es.close();
      } catch {
        // ignore
      }
    }
  }

  private sendLeaveBeacon() {
    if (this.transportMode !== 'sse' || !this.selfId || !this.sessionToken) return;
    if (typeof navigator === 'undefined') return;
    try {
      const payload = JSON.stringify({ selfId: this.selfId, sessionToken: this.sessionToken });
      if (navigator.sendBeacon) {
        const blob = new Blob([payload], { type: 'application/json' });
        navigator.sendBeacon('/api/mp/leave', blob);
      }
    } catch {
      // ignore
    }
  }

  private openSocket() {
    if (typeof window === 'undefined') return;
    this.closeTransports();
    if (this.wsOpenTimer !== null) {
      window.clearTimeout(this.wsOpenTimer);
      this.wsOpenTimer = null;
    }

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${proto}//${window.location.host}/ws`;

    let ws: WebSocket;
    try {
      ws = new WebSocket(url);
    } catch {
      this.preferSse = true;
      this.openSse();
      return;
    }

    this.ws = ws;
    let opened = false;

    // If WS cannot upgrade within 2.6s (e.g. proxy blocks WS), seamlessly switch to HTTP SSE
    this.wsOpenTimer = window.setTimeout(() => {
      this.wsOpenTimer = null;
      if (!opened && this.ws === ws && !this.closedManually) {
        this.preferSse = true;
        this.closeTransports();
        this.openSse();
      }
    }, 2600);

    ws.onopen = () => {
      opened = true;
      if (this.wsOpenTimer !== null) {
        window.clearTimeout(this.wsOpenTimer);
        this.wsOpenTimer = null;
      }
      this.connected = true;
      this.transportMode = 'ws';
      this.reconnectDelayMs = 1200;
      if (this.lastProfile) {
        this.sendJson({ type: 'player:hello', ...this.lastProfile });
      }
      this.callbacks.onStateChanged();
    };

    ws.onmessage = (evt) => {
      try {
        const msg = JSON.parse(String(evt.data));
        if (!msg || typeof msg !== 'object') return;
        this.handleMessage(msg);
      } catch {
        // ignore malformed packets
      }
    };

    ws.onclose = () => {
      if (this.wsOpenTimer !== null) {
        window.clearTimeout(this.wsOpenTimer);
        this.wsOpenTimer = null;
      }
      if (this.ws === ws) this.ws = null;
      this.connected = false;
      this.transportMode = 'none';
      this.remotePlayers.clear();
      this.party = null;
      this.incomingInvites = [];
      this.callbacks.onStateChanged();
      if (this.closedManually) return;
      if (!opened) {
        // WebSocket failed before opening -> immediately switch to real-time HTTP SSE transport
        this.preferSse = true;
        this.openSse();
      } else {
        this.scheduleReconnect();
      }
    };

    ws.onerror = () => {
      // onclose handles cleanup & automatic SSE fallback
    };
  }

  private openSse() {
    if (typeof window === 'undefined' || typeof EventSource === 'undefined') {
      this.scheduleReconnect();
      return;
    }
    this.closeTransports();
    if (this.sseHeartbeatTimer !== null) {
      window.clearInterval(this.sseHeartbeatTimer);
      this.sseHeartbeatTimer = null;
    }

    let es: EventSource;
    try {
      es = new EventSource('/api/mp/stream');
    } catch {
      this.scheduleReconnect();
      return;
    }
    this.es = es;

    es.onmessage = (evt) => {
      try {
        const msg = JSON.parse(String(evt.data));
        if (!msg || typeof msg !== 'object') return;
        if (!this.connected) {
          this.connected = true;
          this.transportMode = 'sse';
          this.reconnectDelayMs = 1200;
        }
        this.handleMessage(msg);
      } catch {
        // ignore malformed SSE chunk
      }
    };

    es.onerror = () => {
      if (this.es !== es) return;
      this.closeTransports();
      if (this.sseHeartbeatTimer !== null) {
        window.clearInterval(this.sseHeartbeatTimer);
        this.sseHeartbeatTimer = null;
      }
      this.connected = false;
      this.transportMode = 'none';
      this.sessionToken = null;
      this.remotePlayers.clear();
      this.party = null;
      this.incomingInvites = [];
      this.callbacks.onStateChanged();
      if (!this.closedManually) {
        this.scheduleReconnect();
      }
    };

    // Keep SSE session active even while idle
    this.sseHeartbeatTimer = window.setInterval(() => {
      if (this.transportMode === 'sse' && this.connected && this.selfId && this.sessionToken) {
        if (performance.now() - this.lastSentAt > 12_000) {
          this.sendJson({ type: 'ping' });
        }
      }
    }, 14_000);
  }

  private scheduleReconnect() {
    if (this.closedManually || this.reconnectTimer !== null) return;
    const delay = this.reconnectDelayMs;
    this.reconnectDelayMs = Math.min(8_000, Math.round(this.reconnectDelayMs * 1.45));
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      if (this.closedManually) return;
      if (this.preferSse) {
        this.openSse();
      } else {
        this.openSocket();
      }
    }, delay);
  }

  private sendJson(payload: Record<string, unknown>) {
    if (this.transportMode === 'ws' && this.ws && this.ws.readyState === WebSocket.OPEN) {
      try {
        this.ws.send(JSON.stringify(payload));
      } catch {
        // ignore transient socket error
      }
      return;
    }

    if (this.transportMode === 'sse' && this.selfId && this.sessionToken) {
      const body = JSON.stringify({
        selfId: this.selfId,
        sessionToken: this.sessionToken,
        payload,
      });
      fetch('/api/mp/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
        keepalive: payload.type !== 'player:state',
      })
        .then((res) => {
          if (res.status === 401 && !this.closedManually && this.transportMode === 'sse') {
            // Session expired on server; reconnect cleanly
            this.closeTransports();
            this.connected = false;
            this.transportMode = 'none';
            this.sessionToken = null;
            this.openSse();
          }
        })
        .catch(() => {
          // transient fetch failure
        });
    }
  }

  private upsertRemotePlayer(raw: Record<string, unknown>) {
    const id = String(raw.id || '');
    if (!id || id === this.selfId) return;
    const prev = this.remotePlayers.get(id);
    const x = Number(raw.x) || 0;
    const y = Number(raw.y) || 0;
    const regionId = (raw.regionId as RegionId) || 'valdris_town';
    const switchedRegion =
      !prev || prev.regionId !== regionId || Math.hypot(x - prev.renderX, y - prev.renderY) > 6;

    this.remotePlayers.set(id, {
      id,
      name: String(raw.name || 'Adventurer'),
      jobId: (raw.jobId as JobId) || 'knight',
      jobTier: raw.jobTier === 3 ? 3 : raw.jobTier === 2 ? 2 : 1,
      level: Number(raw.level) || 1,
      regionId,
      x,
      y,
      renderX: switchedRegion ? x : prev.renderX,
      renderY: switchedRegion ? y : prev.renderY,
      facing: raw.facing === 'left' ? 'left' : 'right',
      hp: Number(raw.hp) || 0,
      maxHp: Math.max(1, Number(raw.maxHp) || 100),
      mp: Number(raw.mp) || 0,
      maxMp: Math.max(1, Number(raw.maxMp) || 50),
      shield: Number(raw.shield) || 0,
      isMoving: Boolean(raw.isMoving),
      partyId: typeof raw.partyId === 'string' ? raw.partyId : null,
      npcCount: Number(raw.npcCount) || 0,
      lastUpdateAt: performance.now(),
    });
  }

  private handleMessage(msg: Record<string, unknown>) {
    switch (msg.type) {
      case 'welcome': {
        this.selfId = typeof msg.selfId === 'string' ? msg.selfId : null;
        this.sessionToken = typeof msg.sessionToken === 'string' ? msg.sessionToken : null;
        if (msg.transport === 'sse') {
          this.transportMode = 'sse';
          this.connected = true;
        } else if (msg.transport === 'ws') {
          this.transportMode = 'ws';
          this.connected = true;
        }
        this.remotePlayers.clear();
        if (Array.isArray(msg.players)) {
          for (const rawP of msg.players) {
            if (rawP && typeof rawP === 'object') {
              this.upsertRemotePlayer(rawP as Record<string, unknown>);
            }
          }
        }
        if (msg.clock && typeof msg.clock === 'object') {
          this.callbacks.onClockSync(msg.clock as ServerClockSync, false);
        }
        if (this.lastProfile) {
          this.sendJson({ type: 'player:hello', ...this.lastProfile });
        }
        if (this.pendingJoinCode) {
          const code = this.pendingJoinCode;
          this.pendingJoinCode = null;
          this.sendJson({ type: 'party:join_code', code });
        }
        this.callbacks.onStateChanged();
        break;
      }

      case 'roster:sync': {
        if (Array.isArray(msg.players)) {
          const activeIds = new Set<string>();
          for (const rawP of msg.players) {
            if (rawP && typeof rawP === 'object') {
              const id = String((rawP as Record<string, unknown>).id || '');
              if (id && id !== this.selfId) {
                activeIds.add(id);
                this.upsertRemotePlayer(rawP as Record<string, unknown>);
              }
            }
          }
          for (const existingId of Array.from(this.remotePlayers.keys())) {
            if (!activeIds.has(existingId)) {
              this.remotePlayers.delete(existingId);
            }
          }
          this.callbacks.onStateChanged();
        }
        break;
      }

      case 'world:clock': {
        if (msg.clock && typeof msg.clock === 'object') {
          this.callbacks.onClockSync(msg.clock as ServerClockSync, Boolean(msg.dayRolled));
        }
        break;
      }

      case 'player:upsert': {
        if (msg.player && typeof msg.player === 'object') {
          this.upsertRemotePlayer(msg.player as Record<string, unknown>);
          this.callbacks.onStateChanged();
        }
        break;
      }

      case 'player:left': {
        const pid = typeof msg.playerId === 'string' ? msg.playerId : '';
        if (pid && this.remotePlayers.delete(pid)) {
          this.callbacks.onStateChanged();
        }
        break;
      }

      case 'player:action': {
        this.callbacks.onRemoteAction({
          playerId: String(msg.playerId || ''),
          playerName: String(msg.playerName || 'Player'),
          kind: String(msg.kind || 'slash'),
          color: String(msg.color || '#f8fafc'),
          x: Number(msg.x) || 0,
          y: Number(msg.y) || 0,
          tx: Number(msg.tx) || 0,
          ty: Number(msg.ty) || 0,
          radius: Number(msg.radius) || 1,
          label: String(msg.label || ''),
        });
        break;
      }

      case 'party:update': {
        this.party = msg.party ? (msg.party as MultiplayerPartyState) : null;
        this.callbacks.onStateChanged();
        break;
      }

      case 'party:invite_received': {
        if (msg.invite && typeof msg.invite === 'object') {
          const inv = msg.invite as MultiplayerInvite;
          if (!this.incomingInvites.some((i) => i.partyId === inv.partyId)) {
            this.incomingInvites = [...this.incomingInvites, inv];
            this.callbacks.onNotice(`${inv.fromName} (Lv.${inv.fromLevel}) invited you to their party!`);
            this.callbacks.onStateChanged();
          }
        }
        break;
      }

      case 'party:notice': {
        if (typeof msg.text === 'string' && msg.text) {
          this.callbacks.onNotice(msg.text);
        }
        break;
      }

      case 'party:assist': {
        this.callbacks.onPartyAssist({
          fromId: String(msg.fromId || ''),
          fromName: String(msg.fromName || 'Teammate'),
          regionId: (msg.regionId as RegionId) || 'valdris_town',
          templateId: String(msg.templateId || ''),
          mobName: String(msg.mobName || 'Monster'),
          x: Number(msg.x) || 0,
          y: Number(msg.y) || 0,
          damage: Number(msg.damage) || 0,
          killed: Boolean(msg.killed),
          baseExp: Number(msg.baseExp) || 0,
          jobExp: Number(msg.jobExp) || 0,
          gold: Number(msg.gold) || 0,
        });
        break;
      }

      case 'party:support': {
        this.callbacks.onPartySupport({
          fromId: String(msg.fromId || ''),
          fromName: String(msg.fromName || 'Teammate'),
          healAmount: Number(msg.healAmount) || 0,
          shieldAmount: Number(msg.shieldAmount) || 0,
          buffType: String(msg.buffType || ''),
          buffPower: Number(msg.buffPower) || 0,
          buffTurns: Number(msg.buffTurns) || 0,
          skillName: String(msg.skillName || 'Support'),
        });
        break;
      }

      case 'chat:message': {
        if (msg.message && typeof msg.message === 'object') {
          const cm = msg.message as MultiplayerChatMessage;
          if (!this.chatMessages.some((m) => m.id === cm.id)) {
            this.chatMessages = [...this.chatMessages.slice(-59), cm];
            this.callbacks.onStateChanged();
          }
        }
        break;
      }

      default:
        break;
    }
  }

  public interpolateRemotePlayers(dt: number) {
    const smooth = Math.min(1, dt * 11);
    const now = Date.now();
    let prunedInvite = false;
    if (this.incomingInvites.length > 0) {
      const kept = this.incomingInvites.filter((inv) => inv.expiresAt > now);
      if (kept.length !== this.incomingInvites.length) {
        this.incomingInvites = kept;
        prunedInvite = true;
      }
    }
    for (const rp of this.remotePlayers.values()) {
      rp.renderX += (rp.x - rp.renderX) * smooth;
      rp.renderY += (rp.y - rp.renderY) * smooth;
      if (Math.hypot(rp.x - rp.renderX, rp.y - rp.renderY) < 0.015) {
        rp.renderX = rp.x;
        rp.renderY = rp.y;
      }
    }
    if (prunedInvite) {
      this.callbacks.onStateChanged();
    }
  }

  public sendLocalState(profile: LocalPlayerBroadcast, force = false) {
    this.lastProfile = profile;
    if (!this.connected) return;
    const now = performance.now();
    const throttleMs = this.transportMode === 'sse' ? 140 : 80;
    if (!force && now - this.lastSentAt < throttleMs) return;
    this.lastSentAt = now;
    this.sendJson({ type: 'player:state', ...profile });
  }

  public sendAction(
    kind: string,
    color: string,
    x: number,
    y: number,
    tx: number,
    ty: number,
    radius = 1.1,
    label = ''
  ) {
    if (!this.connected) return;
    this.sendJson({ type: 'player:action', kind, color, x, y, tx, ty, radius, label });
  }

  public createParty() {
    this.sendJson({ type: 'party:create' });
  }

  public joinPartyByCode(code: string) {
    const cleaned = code.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!cleaned) return;
    this.sendJson({ type: 'party:join_code', code: cleaned });
  }

  public invitePlayer(targetId: string) {
    this.sendJson({ type: 'party:invite', targetId });
  }

  public respondInvite(partyId: string, accept: boolean) {
    this.incomingInvites = this.incomingInvites.filter((i) => i.partyId !== partyId);
    this.sendJson({ type: 'party:respond', partyId, accept });
    this.callbacks.onStateChanged();
  }

  public leaveParty() {
    this.sendJson({ type: 'party:leave' });
  }

  public kickMember(targetId: string) {
    this.sendJson({ type: 'party:kick', targetId });
  }

  public sendPartyAssist(payload: {
    templateId: string;
    mobName: string;
    x: number;
    y: number;
    damage: number;
    killed: boolean;
    baseExp: number;
    jobExp: number;
    gold: number;
  }) {
    if (!this.party) return;
    this.sendJson({ type: 'party:assist', ...payload });
  }

  public sendPartySupport(payload: {
    healAmount?: number;
    shieldAmount?: number;
    buffType?: string;
    buffPower?: number;
    buffTurns?: number;
    skillName: string;
  }) {
    if (!this.party) return;
    this.sendJson({ type: 'party:support', ...payload });
  }

  public sendChat(channel: 'region' | 'party', text: string) {
    const trimmed = text.trim();
    if (!trimmed) return;
    this.sendJson({ type: 'chat:send', channel, text: trimmed });
  }

  public getOnlineCount(): number {
    return (this.connected ? 1 : 0) + this.remotePlayers.size;
  }

  public getPartyPlayerCount(): number {
    return Math.max(1, this.party?.members.length || 1);
  }

  public getRemotePlayersInRegion(regionId: RegionId): RemotePlayerState[] {
    const list: RemotePlayerState[] = [];
    for (const rp of this.remotePlayers.values()) {
      if (rp.regionId === regionId) list.push(rp);
    }
    return list;
  }

  public getAllRemotePlayers(): RemotePlayerState[] {
    return Array.from(this.remotePlayers.values());
  }
}

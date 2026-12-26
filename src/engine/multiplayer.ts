import {
  JobId,
  MultiplayerChatMessage,
  MultiplayerInvite,
  MultiplayerPartyMember,
  MultiplayerPartyState,
  RegionId,
  RemotePlayerState,
  WorldEventId,
} from '../types/game';
import { MqttWsClient } from './mqttWsClient';
import type { HeroSkillMotion, SkillAnimPattern } from './skillAnimations';
import type { ProjectileVisualStyle, RealtimeProjectile } from './realtimeEngine';
import type { VisualEffect } from '../types/game';

export interface ServerClockSync {
  day: number;
  worldSeconds: number;
  hour: number;
  minute: number;
  second: number;
  worldEventId: WorldEventId;
}

export interface SyncedSkillEffectPayload {
  pattern: SkillAnimPattern;
  x: number;
  y: number;
  tx: number;
  ty: number;
  angle: number;
  radiusTiles: number;
  color: string;
  secondaryColor: string;
  variant?: string;
  durationMs: number;
}

export interface SyncedHeroAnimPayload {
  skillId: string;
  skillName: string;
  motion: HeroSkillMotion;
  color: string;
  angle: number;
  durationMs: number;
}

export interface SyncedSlashArcPayload {
  x: number;
  y: number;
  angle: number;
  radius: number;
  color: string;
  durationMs: number;
  fullCircle?: boolean;
  spreadRad?: number;
  lineWidth?: number;
}

export interface SyncedProjectilePayload {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  damageType: RealtimeProjectile['damageType'];
  radius: number;
  aoeRadius?: number;
  maxLife: number;
  visualStyle?: ProjectileVisualStyle;
  pierceLeft?: number;
}

export interface SyncedDashAfterimagePayload {
  x: number;
  y: number;
  facing: 'left' | 'right';
  durationMs: number;
  color: string;
  spriteKey?: string;
  delayMs?: number;
}

export interface SyncedVfxPayload {
  x: number;
  y: number;
  kind: VisualEffect['kind'];
  color: string;
  radius?: number;
}

export interface SyncedVisualActionPayload {
  skillEffects?: SyncedSkillEffectPayload[];
  heroAnim?: SyncedHeroAnimPayload;
  slashArcs?: SyncedSlashArcPayload[];
  projectiles?: SyncedProjectilePayload[];
  dashAfterimages?: SyncedDashAfterimagePayload[];
  vfx?: SyncedVfxPayload[];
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
  visuals?: SyncedVisualActionPayload;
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
  onNameAssigned?: (newName: string, originalName: string) => void;
}

const GLOBAL_MQTT_BROKERS = [
  'wss://broker.emqx.io:8084/mqtt',
  'wss://mqtt-dashboard.com:8884/mqtt',
  'wss://broker.hivemq.com:8884/mqtt',
];
const REALM_TOPIC_PREFIX = 'arthelgard_valdris_v1/realm/public';
const MAX_PARTY_PLAYERS = 3;
const WORLD_TIME_SCALE = 12;
const WORLD_CLOCK_EPOCH_MS = Date.UTC(2025, 0, 1, 0, 0, 0);
const STALE_PLAYER_MS = 16_000;
const INVITE_TTL_MS = 60_000;

const VALID_WORLD_EVENTS: WorldEventId[] = [
  'dense_fog',
  'monster_frenzy',
  'blood_eclipse',
  'fortunes_bounty',
  'astral_surge',
  'gale_winds',
  'iron_tempest',
  'harvest_blessing',
  'cursed_miasma',
  'solar_radiance',
];

function randomId(prefix: string, len = 10): string {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let out = `${prefix}_`;
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const bytes = new Uint8Array(len);
    crypto.getRandomValues(bytes);
    for (let i = 0; i < len; i++) out += chars[bytes[i] % chars.length];
  } else {
    for (let i = 0; i < len; i++) out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

function generatePartyCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const bytes = new Uint8Array(6);
    crypto.getRandomValues(bytes);
    for (let i = 0; i < 6; i++) code += alphabet[bytes[i] % alphabet.length];
  } else {
    for (let i = 0; i < 6; i++) code += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return code;
}

function computeSharedRealmClock(nowMs = Date.now()): ServerClockSync {
  const elapsedGameSec = Math.max(0, Math.floor(((nowMs - WORLD_CLOCK_EPOCH_MS) / 1000) * WORLD_TIME_SCALE));
  const dayIndex = Math.floor(elapsedGameSec / 86400);
  const secInDay = elapsedGameSec % 86400;
  // Deterministic non-repeating daily event hash
  const hash = (dayIndex * 2654435761) >>> 0;
  const worldEventId = VALID_WORLD_EVENTS[hash % VALID_WORLD_EVENTS.length] || 'solar_radiance';
  return {
    day: (dayIndex % 999) + 1,
    worldSeconds: secInDay,
    hour: Math.floor(secInDay / 3600),
    minute: Math.floor((secInDay % 3600) / 60),
    second: secInDay % 60,
    worldEventId,
  };
}

export function normalizePlayerName(raw: string): string {
  return String(raw || '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 18);
}

export function playerNameKey(raw: string): string {
  return normalizePlayerName(raw).toLowerCase();
}

export function isPlayerNameValid(raw: string): { ok: boolean; reason?: string; clean: string } {
  const clean = normalizePlayerName(raw);
  if (clean.length < 2) {
    return { ok: false, reason: 'Name must be at least 2 characters.', clean };
  }
  if (!/^[A-Za-z0-9 _\-'#]+$/.test(clean)) {
    return { ok: false, reason: 'Use only letters, numbers, spaces, - or _.', clean };
  }
  return { ok: true, clean };
}

export function pickUniquePlayerName(desired: string, takenNames: Iterable<string>): string {
  const clean = normalizePlayerName(desired) || 'Adventurer';
  const taken = new Set<string>();
  for (const n of takenNames) {
    const k = playerNameKey(n);
    if (k) taken.add(k);
  }
  if (!taken.has(playerNameKey(clean))) return clean;
  const base = clean.replace(/\s+#\d+$/, '').trim() || 'Adventurer';
  for (let num = 2; num <= 999; num++) {
    const suffix = ` #${num}`;
    const candidate = `${base.slice(0, Math.max(2, 18 - suffix.length)).trim()}${suffix}`;
    if (!taken.has(playerNameKey(candidate))) return candidate;
  }
  return `${base.slice(0, 12)} #${Math.floor(1000 + Math.random() * 8999)}`.slice(0, 18);
}

/**
 * Lightweight live watcher for Character Creation so players immediately see
 * which adventurer names are currently in use online (works on Vercel & local server).
 */
export function watchOnlinePlayerNames(onUpdate: (names: string[]) => void): () => void {
  let stopped = false;
  const byId = new Map<string, { name: string; seenAt: number }>();
  let mqtt: MqttWsClient | null = null;
  let brokerIdx = 0;

  const emit = () => {
    if (stopped) return;
    const now = Date.now();
    const list: string[] = [];
    for (const [id, rec] of Array.from(byId.entries())) {
      if (now - rec.seenAt > 25_000) {
        byId.delete(id);
      } else {
        list.push(rec.name);
      }
    }
    onUpdate(list);
  };

  // Also query local backend status if running locally (silently ignored on Vercel static)
  if (typeof window !== 'undefined') {
    fetch('/api/multiplayer/status', { cache: 'no-store' })
      .then(async (res) => {
        if (!res.ok) return;
        const ct = (res.headers.get('content-type') || '').toLowerCase();
        if (!ct.includes('application/json')) return;
        const data = (await res.json()) as { onlineNames?: unknown };
        if (Array.isArray(data?.onlineNames)) {
          data.onlineNames.forEach((n, idx) => {
            if (typeof n === 'string' && n.trim()) {
              byId.set(`local_${idx}_${playerNameKey(n)}`, { name: n.trim(), seenAt: Date.now() });
            }
          });
          emit();
        }
      })
      .catch(() => {
        // Static host (e.g. Vercel) — rely on Global MQTT WSS below
      });
  }

  const tryBroker = () => {
    if (stopped || brokerIdx >= GLOBAL_MQTT_BROKERS.length) return;
    const url = GLOBAL_MQTT_BROKERS[brokerIdx];
    const client = new MqttWsClient({
      url,
      clientId: `aov_chk_${randomId('c', 8)}`,
      keepAliveSec: 25,
      onConnect: () => {
        if (stopped) {
          client.disconnect();
          return;
        }
        client.subscribe([
          `${REALM_TOPIC_PREFIX}/presence/hello`,
          `${REALM_TOPIC_PREFIX}/presence/state`,
          `${REALM_TOPIC_PREFIX}/presence/left`,
        ]);
        // Ping online players so they share their current names right away
        client.publish(`${REALM_TOPIC_PREFIX}/presence/who`, JSON.stringify({ ts: Date.now() }));
      },
      onMessage: (topic, rawPayload) => {
        if (stopped) return;
        try {
          const msg = JSON.parse(rawPayload) as Record<string, unknown>;
          const pid = String(msg.id || '');
          if (!pid) return;
          if (topic.endsWith('/presence/left')) {
            byId.delete(pid);
            emit();
            return;
          }
          const name = normalizePlayerName(String(msg.name || ''));
          if (name) {
            byId.set(pid, { name, seenAt: Date.now() });
            emit();
          }
        } catch {
          // ignore malformed payload
        }
      },
      onClose: (opened) => {
        if (stopped) return;
        if (!opened) {
          brokerIdx += 1;
          tryBroker();
        }
      },
    });
    mqtt = client;
    client.connect(4000);
  };

  tryBroker();

  return () => {
    stopped = true;
    try {
      mqtt?.disconnect();
    } catch {
      // ignore
    }
    mqtt = null;
  };
}

export class MultiplayerClient {
  private mqtt: MqttWsClient | null = null;
  private ws: WebSocket | null = null;
  private es: EventSource | null = null;
  private wsOpenTimer: number | null = null;
  private heartbeatTimer: number | null = null;
  private clockTimer: number | null = null;
  private reconnectTimer: number | null = null;
  private reconnectDelayMs = 1400;
  private closedManually = false;
  private brokerIndex = 0;
  private globalBrokerFailures = 0;
  private fallbackToLocalServer = false;
  private localBackendAvailable: boolean | null = null;
  private preferSse = false;
  private sessionToken: string | null = null;
  private callbacks: MultiplayerCallbacks;
  private lastProfile: LocalPlayerBroadcast | null = null;
  private lastSentAt = 0;
  private lastSentSignature = '';
  private lastKnownRealmDay = -1;
  private pendingJoinCode: string | null = null;
  private unloadHandlerBound: (() => void) | null = null;
  private joinedAt = Date.now();
  private remoteJoinedAt = new Map<string, number>();

  public connected = false;
  public transportMode: 'global' | 'ws' | 'sse' | 'none' = 'none';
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
      this.unloadHandlerBound = () => this.handlePageUnload();
      window.addEventListener('beforeunload', this.unloadHandlerBound);
    }
  }

  public connect(initialProfile: LocalPlayerBroadcast) {
    this.lastProfile = initialProfile;
    this.closedManually = false;
    if (!this.connected) {
      this.joinedAt = Date.now();
    }
    if (this.connected) {
      this.publishHello(initialProfile);
      return;
    }
    if (this.mqtt || (this.ws && this.ws.readyState === WebSocket.CONNECTING) || (this.es && this.es.readyState !== EventSource.CLOSED)) {
      return;
    }
    if (this.fallbackToLocalServer) {
      if (this.preferSse) this.openLocalSse();
      else this.openLocalSocket();
    } else {
      this.openGlobalRelay();
    }
  }

  public isNameTakenByRemote(candidate: string): boolean {
    const key = playerNameKey(candidate);
    if (!key) return false;
    for (const rp of this.remotePlayers.values()) {
      if (playerNameKey(rp.name) === key) return true;
    }
    return false;
  }

  public disconnect() {
    this.closedManually = true;
    this.clearTimers();
    this.handlePageUnload();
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
    if (this.heartbeatTimer !== null) {
      window.clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    if (this.clockTimer !== null) {
      window.clearInterval(this.clockTimer);
      this.clockTimer = null;
    }
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  private closeTransports() {
    if (this.mqtt) {
      const m = this.mqtt;
      this.mqtt = null;
      m.disconnect();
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

  private handlePageUnload() {
    if (this.transportMode === 'global' && this.mqtt && this.selfId) {
      this.mqtt.publish(`${REALM_TOPIC_PREFIX}/presence/left`, JSON.stringify({ id: this.selfId }));
      return;
    }
    if (this.transportMode === 'sse' && this.selfId && this.sessionToken && typeof navigator !== 'undefined') {
      try {
        const payload = JSON.stringify({ selfId: this.selfId, sessionToken: this.sessionToken });
        if (navigator.sendBeacon) {
          navigator.sendBeacon('/api/mp/leave', new Blob([payload], { type: 'application/json' }));
        }
      } catch {
        // ignore
      }
    }
  }

  // =========================================================================
  // PRIMARY TRANSPORT: Global Serverless Open-World WSS Relay (Vercel-Ready!)
  // =========================================================================
  private openGlobalRelay() {
    if (typeof window === 'undefined') return;
    this.closeTransports();
    this.clearTimers();

    const myId = this.selfId || randomId('p', 10);
    this.selfId = myId;
    const brokerUrl = GLOBAL_MQTT_BROKERS[this.brokerIndex % GLOBAL_MQTT_BROKERS.length];

    const client = new MqttWsClient({
      url: brokerUrl,
      clientId: `valdris_${myId}_${Math.floor(Math.random() * 9999)}`,
      keepAliveSec: 25,
      will: {
        topic: `${REALM_TOPIC_PREFIX}/presence/left`,
        payload: JSON.stringify({ id: myId }),
      },
      onConnect: () => {
        if (this.mqtt !== client || this.closedManually) return;
        this.connected = true;
        this.transportMode = 'global';
        this.reconnectDelayMs = 1400;
        this.globalBrokerFailures = 0;

        client.subscribe([`${REALM_TOPIC_PREFIX}/#`]);

        // Deterministic shared global realm clock so all Vercel players share identical time & daily event
        const clk = computeSharedRealmClock();
        this.lastKnownRealmDay = clk.day;
        this.callbacks.onClockSync(clk, false);

        if (this.lastProfile) {
          this.publishHello(this.lastProfile);
        }

        if (this.pendingJoinCode) {
          const code = this.pendingJoinCode;
          this.pendingJoinCode = null;
          window.setTimeout(() => this.joinPartyByCode(code), 650);
        }

        // Periodic presence heartbeat (every 4.5s) so standing-still players always remain visible
        this.heartbeatTimer = window.setInterval(() => {
          if (this.transportMode !== 'global' || !this.connected || !this.lastProfile) return;
          if (performance.now() - this.lastSentAt >= 3800) {
            this.publishGlobalPresence('state', this.lastProfile);
          }
        }, 4500);

        // Shared realm clock tick check (detect daily world event rollover cleanly)
        this.clockTimer = window.setInterval(() => {
          if (this.transportMode !== 'global' || !this.connected) return;
          const nextClk = computeSharedRealmClock();
          const rolled = this.lastKnownRealmDay > 0 && nextClk.day !== this.lastKnownRealmDay;
          this.lastKnownRealmDay = nextClk.day;
          this.callbacks.onClockSync(nextClk, rolled);
        }, 12_000);

        this.callbacks.onStateChanged();
      },
      onMessage: (topic, rawPayload) => {
        if (this.mqtt !== client || this.closedManually) return;
        this.handleGlobalRelayMessage(topic, rawPayload);
      },
      onClose: (opened) => {
        if (this.mqtt === client) this.mqtt = null;
        this.clearTimers();
        this.connected = false;
        this.transportMode = 'none';
        this.remotePlayers.clear();
        this.callbacks.onStateChanged();
        if (this.closedManually) return;

        if (!opened) {
          this.globalBrokerFailures += 1;
          this.brokerIndex = (this.brokerIndex + 1) % GLOBAL_MQTT_BROKERS.length;
          if (this.globalBrokerFailures >= GLOBAL_MQTT_BROKERS.length) {
            this.globalBrokerFailures = 0;
            // Only fall back to local /ws or /api/mp/stream if a real Node MP backend exists (never on Vercel!)
            this.checkLocalBackendAndFallback();
            return;
          }
          // Try next global broker immediately
          this.openGlobalRelay();
        } else {
          this.scheduleReconnect();
        }
      },
    });

    this.mqtt = client;
    client.connect(4500);
  }

  private buildPresencePayload(profile: LocalPlayerBroadcast) {
    return {
      id: this.selfId,
      name: profile.name.slice(0, 20),
      jobId: profile.jobId,
      jobTier: profile.jobTier,
      level: profile.level,
      regionId: profile.regionId,
      x: Number(profile.x.toFixed(2)),
      y: Number(profile.y.toFixed(2)),
      facing: profile.facing,
      hp: Math.round(profile.hp),
      maxHp: Math.max(1, Math.round(profile.maxHp)),
      mp: Math.round(profile.mp),
      maxMp: Math.max(1, Math.round(profile.maxMp)),
      shield: Math.round(profile.shield),
      isMoving: Boolean(profile.isMoving),
      partyId: this.party?.id || null,
      npcCount: profile.npcCount,
      joinedAt: this.joinedAt,
      ts: Date.now(),
    };
  }

  private resolveLocalNameCollision() {
    if (!this.lastProfile || !this.selfId) return;
    const myKey = playerNameKey(this.lastProfile.name);
    if (!myKey) return;

    let conflictWinner: RemotePlayerState | null = null;
    for (const rp of this.remotePlayers.values()) {
      if (playerNameKey(rp.name) !== myKey) continue;
      const rpJoined = this.remoteJoinedAt.get(rp.id) ?? 0;
      const theyHavePriority =
        rpJoined < this.joinedAt || (rpJoined === this.joinedAt && rp.id < this.selfId);
      if (theyHavePriority) {
        conflictWinner = rp;
        break;
      }
    }

    if (!conflictWinner) return;

    const originalName = this.lastProfile.name;
    const uniqueName = pickUniquePlayerName(
      originalName,
      Array.from(this.remotePlayers.values()).map((r) => r.name)
    );
    if (playerNameKey(uniqueName) === myKey) return;

    this.lastProfile = { ...this.lastProfile, name: uniqueName };
    if (this.party) {
      this.syncPartyMembersFromPresence();
      if (this.transportMode === 'global') {
        this.broadcastGlobalPartySync(this.party);
      }
    }
    this.callbacks.onNameAssigned?.(uniqueName, originalName);
    if (this.transportMode === 'global') {
      this.publishGlobalPresence('state', this.lastProfile);
    }
  }

  private publishGlobalPresence(kind: 'hello' | 'state', profile: LocalPlayerBroadcast) {
    if (!this.mqtt || !this.connected || !this.selfId) return;
    this.lastSentAt = performance.now();
    const payload = this.buildPresencePayload(profile);
    this.mqtt.publish(`${REALM_TOPIC_PREFIX}/presence/${kind}`, JSON.stringify(payload));
  }

  private publishHello(profile: LocalPlayerBroadcast) {
    if (this.transportMode === 'global') {
      this.publishGlobalPresence('hello', profile);
      return;
    }
    this.sendLocalServerJson({ type: 'player:hello', ...profile });
  }

  private buildLocalMemberRecord(isLeader: boolean): MultiplayerPartyMember | null {
    if (!this.selfId || !this.lastProfile) return null;
    const p = this.lastProfile;
    return {
      id: this.selfId,
      name: p.name,
      jobId: p.jobId,
      jobTier: p.jobTier,
      level: p.level,
      regionId: p.regionId,
      hp: Math.round(p.hp),
      maxHp: Math.max(1, Math.round(p.maxHp)),
      mp: Math.round(p.mp),
      maxMp: Math.max(1, Math.round(p.maxMp)),
      shield: Math.round(p.shield),
      x: Number(p.x.toFixed(2)),
      y: Number(p.y.toFixed(2)),
      isLeader,
    };
  }

  private remoteToMemberRecord(rp: RemotePlayerState, isLeader: boolean): MultiplayerPartyMember {
    return {
      id: rp.id,
      name: rp.name,
      jobId: rp.jobId,
      jobTier: rp.jobTier,
      level: rp.level,
      regionId: rp.regionId,
      hp: rp.hp,
      maxHp: rp.maxHp,
      mp: rp.mp,
      maxMp: rp.maxMp,
      shield: rp.shield,
      x: rp.x,
      y: rp.y,
      isLeader,
    };
  }

  private syncPartyMembersFromPresence() {
    if (!this.party || !this.selfId) return;
    const updated: MultiplayerPartyMember[] = [];
    for (const m of this.party.members) {
      if (m.id === this.selfId) {
        const me = this.buildLocalMemberRecord(m.id === this.party.leaderId);
        if (me) updated.push(me);
        else updated.push(m);
      } else {
        const rp = this.remotePlayers.get(m.id);
        if (rp) updated.push(this.remoteToMemberRecord(rp, m.id === this.party.leaderId));
        else updated.push(m);
      }
    }
    this.party = { ...this.party, members: updated };
  }

  private broadcastGlobalPartySync(party: MultiplayerPartyState | null, targetPartyId?: string) {
    if (!this.mqtt || !this.connected) return;
    this.mqtt.publish(
      `${REALM_TOPIC_PREFIX}/party/sync`,
      JSON.stringify({
        partyId: party?.id || targetPartyId || '',
        party,
        fromId: this.selfId,
      })
    );
  }

  private pushSystemChat(channel: 'system' | 'party', text: string) {
    const cm: MultiplayerChatMessage = {
      id: `sys_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      channel,
      senderId: 'system',
      senderName: 'Party',
      text,
      timestamp: Date.now(),
    };
    this.chatMessages = [...this.chatMessages.slice(-59), cm];
  }

  private handleGlobalRelayMessage(topic: string, rawPayload: string) {
    let msg: Record<string, unknown>;
    try {
      const parsed = JSON.parse(rawPayload);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return;
      msg = parsed as Record<string, unknown>;
    } catch {
      return;
    }

    const subTopic = topic.startsWith(`${REALM_TOPIC_PREFIX}/`)
      ? topic.slice(REALM_TOPIC_PREFIX.length + 1)
      : topic;

    switch (subTopic) {
      case 'presence/who': {
        if (this.lastProfile) {
          const jitter = 20 + Math.floor(Math.random() * 120);
          window.setTimeout(() => {
            if (this.transportMode === 'global' && this.connected && this.lastProfile) {
              this.publishGlobalPresence('state', this.lastProfile);
            }
          }, jitter);
        }
        break;
      }

      case 'presence/hello':
      case 'presence/state': {
        const pid = String(msg.id || '');
        if (!pid || pid === this.selfId) return;
        const remoteJoinTs = Number(msg.joinedAt);
        if (Number.isFinite(remoteJoinTs) && remoteJoinTs > 0) {
          const existingJoin = this.remoteJoinedAt.get(pid);
          this.remoteJoinedAt.set(pid, existingJoin ? Math.min(existingJoin, remoteJoinTs) : remoteJoinTs);
        } else if (!this.remoteJoinedAt.has(pid)) {
          this.remoteJoinedAt.set(pid, Date.now());
        }
        this.upsertRemotePlayer(msg);
        this.resolveLocalNameCollision();

        // If a newcomer just said hello, reply shortly with our state so they immediately see us even if we're idle!
        if (subTopic === 'presence/hello' && this.lastProfile) {
          const jitter = 40 + Math.floor(Math.random() * 180);
          window.setTimeout(() => {
            if (this.transportMode === 'global' && this.connected && this.lastProfile) {
              this.publishGlobalPresence('state', this.lastProfile);
            }
          }, jitter);
        }

        if (this.party && this.party.members.some((m) => m.id === pid)) {
          this.syncPartyMembersFromPresence();
        }
        this.callbacks.onStateChanged();
        break;
      }

      case 'presence/left': {
        const pid = String(msg.id || '');
        if (!pid || pid === this.selfId) return;
        this.remoteJoinedAt.delete(pid);
        this.removeRemotePlayer(pid);
        break;
      }

      case 'action': {
        const pid = String(msg.playerId || '');
        if (!pid || pid === this.selfId) return;
        if (this.lastProfile && msg.regionId && msg.regionId !== this.lastProfile.regionId) return;
        this.callbacks.onRemoteAction({
          playerId: pid,
          playerName: String(msg.playerName || 'Player'),
          kind: String(msg.kind || 'slash'),
          color: String(msg.color || '#f8fafc'),
          x: Number(msg.x) || 0,
          y: Number(msg.y) || 0,
          tx: Number(msg.tx) || 0,
          ty: Number(msg.ty) || 0,
          radius: Number(msg.radius) || 1,
          label: String(msg.label || ''),
          visuals:
            msg.visuals && typeof msg.visuals === 'object'
              ? (msg.visuals as SyncedVisualActionPayload)
              : undefined,
        });
        break;
      }

      case 'chat': {
        const cm = msg as unknown as MultiplayerChatMessage;
        if (!cm.id || !cm.text) return;
        if (cm.channel === 'party') {
          if (!this.party || String(msg.partyId || '') !== this.party.id) return;
        }
        if (!this.chatMessages.some((m) => m.id === cm.id)) {
          this.chatMessages = [...this.chatMessages.slice(-59), cm];
          this.callbacks.onStateChanged();
        }
        break;
      }

      case 'party/invite': {
        if (String(msg.targetId || '') !== this.selfId) return;
        if (this.party) {
          this.mqtt?.publish(
            `${REALM_TOPIC_PREFIX}/party/notice`,
            JSON.stringify({
              targetId: msg.fromId,
              text: `${this.lastProfile?.name || 'Player'} is already in a party.`,
            })
          );
          return;
        }
        const inv: MultiplayerInvite = {
          partyId: String(msg.partyId || ''),
          fromId: String(msg.fromId || ''),
          fromName: String(msg.fromName || 'Adventurer'),
          fromJobId: (msg.fromJobId as JobId) || 'knight',
          fromLevel: Number(msg.fromLevel) || 1,
          memberCount: Number(msg.memberCount) || 1,
          expiresAt: Number(msg.expiresAt) || Date.now() + INVITE_TTL_MS,
        };
        if (inv.partyId && !this.incomingInvites.some((i) => i.partyId === inv.partyId)) {
          this.incomingInvites = [...this.incomingInvites, inv];
          this.callbacks.onNotice(`${inv.fromName} (Lv.${inv.fromLevel}) invited you to their party!`);
          this.callbacks.onStateChanged();
        }
        break;
      }

      case 'party/respond': {
        if (!this.party || this.party.leaderId !== this.selfId) return;
        if (String(msg.partyId || '') !== this.party.id) return;
        const fromId = String(msg.fromId || '');
        const fromName = String(msg.fromName || 'Adventurer');
        if (!fromId || fromId === this.selfId) return;

        if (!msg.accept) {
          this.callbacks.onNotice(`${fromName} declined your party invite.`);
          return;
        }
        if (this.party.members.some((m) => m.id === fromId)) {
          this.broadcastGlobalPartySync(this.party);
          return;
        }
        if (this.party.members.length >= MAX_PARTY_PLAYERS) {
          this.mqtt?.publish(
            `${REALM_TOPIC_PREFIX}/party/notice`,
            JSON.stringify({ targetId: fromId, text: `Party is already full (max ${MAX_PARTY_PLAYERS} players).` })
          );
          return;
        }

        const joinMember = this.buildMemberFromPayload(msg.member as Record<string, unknown> | undefined, fromId);
        if (!joinMember) return;
        this.party = {
          ...this.party,
          members: [...this.party.members, joinMember],
        };
        this.syncPartyMembersFromPresence();
        this.broadcastGlobalPartySync(this.party);
        this.pushSystemChat('party', `${joinMember.name} (Lv.${joinMember.level}) joined the party!`);
        this.callbacks.onStateChanged();
        break;
      }

      case 'party/join_req': {
        if (!this.party || this.party.leaderId !== this.selfId) return;
        const reqCode = String(msg.code || '').toUpperCase();
        if (!reqCode || reqCode !== this.party.code) return;
        const fromId = String(msg.fromId || '');
        if (!fromId || fromId === this.selfId) return;

        if (this.party.members.some((m) => m.id === fromId)) {
          this.broadcastGlobalPartySync(this.party);
          return;
        }
        if (this.party.members.length >= MAX_PARTY_PLAYERS) {
          this.mqtt?.publish(
            `${REALM_TOPIC_PREFIX}/party/notice`,
            JSON.stringify({ targetId: fromId, text: `Party ${reqCode} is already full (max ${MAX_PARTY_PLAYERS} players).` })
          );
          return;
        }

        const joinMember = this.buildMemberFromPayload(msg.member as Record<string, unknown> | undefined, fromId);
        if (!joinMember) return;
        this.party = {
          ...this.party,
          members: [...this.party.members, joinMember],
        };
        this.syncPartyMembersFromPresence();
        this.broadcastGlobalPartySync(this.party);
        this.pushSystemChat('party', `${joinMember.name} (Lv.${joinMember.level}) joined via code ${reqCode}!`);
        this.callbacks.onStateChanged();
        break;
      }

      case 'party/sync': {
        const incomingParty = msg.party as MultiplayerPartyState | null;
        const pid = String(msg.partyId || '');
        if (!incomingParty) {
          if (this.party && this.party.id === pid) {
            this.party = null;
            this.callbacks.onStateChanged();
          }
          return;
        }
        const iAmMember = incomingParty.members.some((m) => m.id === this.selfId);
        if (iAmMember) {
          const wasInParty = this.party?.id === incomingParty.id;
          this.party = incomingParty;
          this.syncPartyMembersFromPresence();
          if (!wasInParty) {
            this.callbacks.onNotice(`Joined party (${incomingParty.members.length}/${MAX_PARTY_PLAYERS} players)!`);
            if (this.lastProfile) this.publishGlobalPresence('state', this.lastProfile);
          }
          this.callbacks.onStateChanged();
        } else if (this.party && this.party.id === incomingParty.id) {
          // Removed / kicked from party
          this.party = null;
          this.callbacks.onNotice('You are no longer in the party.');
          this.callbacks.onStateChanged();
        }
        break;
      }

      case 'party/leave': {
        if (!this.party || String(msg.partyId || '') !== this.party.id) return;
        const leftId = String(msg.fromId || '');
        if (!leftId || leftId === this.selfId) return;
        const leftMember = this.party.members.find((m) => m.id === leftId);
        if (!leftMember) return;
        const remaining = this.party.members.filter((m) => m.id !== leftId);
        if (remaining.length <= 1) {
          this.party = null;
          this.pushSystemChat('system', `${leftMember.name} left the party. Party disbanded.`);
        } else {
          const nextLeader = this.party.leaderId === leftId ? remaining[0].id : this.party.leaderId;
          this.party = {
            ...this.party,
            leaderId: nextLeader,
            members: remaining.map((m) => ({ ...m, isLeader: m.id === nextLeader })),
          };
          this.pushSystemChat('party', `${leftMember.name} left the party.`);
          if (nextLeader === this.selfId) {
            this.broadcastGlobalPartySync(this.party);
          }
        }
        this.callbacks.onStateChanged();
        break;
      }

      case 'party/notice': {
        if (String(msg.targetId || '') !== this.selfId) return;
        if (typeof msg.text === 'string' && msg.text) {
          this.callbacks.onNotice(msg.text);
        }
        break;
      }

      case 'party/assist': {
        if (!this.party || String(msg.partyId || '') !== this.party.id) return;
        const fromId = String(msg.fromId || '');
        if (!fromId || fromId === this.selfId) return;
        this.callbacks.onPartyAssist({
          fromId,
          fromName: String(msg.fromName || 'Teammate'),
          regionId: (msg.regionId as RegionId) || 'desa_awal',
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

      case 'party/support': {
        if (!this.party || String(msg.partyId || '') !== this.party.id) return;
        const fromId = String(msg.fromId || '');
        if (!fromId || fromId === this.selfId) return;
        if (this.lastProfile && msg.regionId && msg.regionId !== this.lastProfile.regionId) return;
        if (this.lastProfile && typeof msg.x === 'number' && typeof msg.y === 'number') {
          if (Math.hypot(this.lastProfile.x - msg.x, this.lastProfile.y - msg.y) > 15) return;
        }
        this.callbacks.onPartySupport({
          fromId,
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

      default:
        break;
    }
  }

  private buildMemberFromPayload(raw: Record<string, unknown> | undefined, fallbackId: string): MultiplayerPartyMember | null {
    const rp = this.remotePlayers.get(fallbackId);
    if (rp) return this.remoteToMemberRecord(rp, false);
    if (!raw) return null;
    return {
      id: fallbackId,
      name: String(raw.name || 'Adventurer'),
      jobId: (raw.jobId as JobId) || 'knight',
      jobTier: raw.jobTier === 3 ? 3 : raw.jobTier === 2 ? 2 : 1,
      level: Number(raw.level) || 1,
      regionId: (raw.regionId as RegionId) || 'desa_awal',
      hp: Number(raw.hp) || 100,
      maxHp: Math.max(1, Number(raw.maxHp) || 100),
      mp: Number(raw.mp) || 50,
      maxMp: Math.max(1, Number(raw.maxMp) || 50),
      shield: Number(raw.shield) || 0,
      x: Number(raw.x) || 19,
      y: Number(raw.y) || 15,
      isLeader: false,
    };
  }

  private removeRemotePlayer(pid: string) {
    let changed = this.remotePlayers.delete(pid);
    if (this.party && this.party.members.some((m) => m.id === pid)) {
      const leftMember = this.party.members.find((m) => m.id === pid);
      const remaining = this.party.members.filter((m) => m.id !== pid);
      if (remaining.length <= 1) {
        this.party = null;
        if (leftMember) this.pushSystemChat('system', `${leftMember.name} disconnected. Party disbanded.`);
      } else {
        const nextLeader = this.party.leaderId === pid ? remaining[0].id : this.party.leaderId;
        this.party = {
          ...this.party,
          leaderId: nextLeader,
          members: remaining.map((m) => ({ ...m, isLeader: m.id === nextLeader })),
        };
        if (leftMember) this.pushSystemChat('party', `${leftMember.name} disconnected.`);
      }
      changed = true;
    }
    if (changed) this.callbacks.onStateChanged();
  }

  // =========================================================================
  // FALLBACK TRANSPORT: Local Node.js Server (WS -> SSE) if Global WSS Blocked
  // =========================================================================
  private async checkLocalBackendAndFallback() {
    if (this.closedManually) return;
    if (this.localBackendAvailable === null) {
      try {
        const res = await fetch('/api/multiplayer/status', { cache: 'no-store' });
        const ct = (res.headers.get('content-type') || '').toLowerCase();
        this.localBackendAvailable = res.ok && ct.includes('application/json');
      } catch {
        this.localBackendAvailable = false;
      }
    }
    if (this.closedManually) return;
    if (this.localBackendAvailable) {
      this.fallbackToLocalServer = true;
      this.openLocalSocket();
    } else {
      // Static host (e.g. Vercel): never open /ws or /api/mp/stream; cleanly retry global WSS relay
      this.fallbackToLocalServer = false;
      this.scheduleReconnect();
    }
  }

  private openLocalSocket() {
    if (typeof window === 'undefined') return;
    this.closeTransports();
    this.clearTimers();

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${proto}//${window.location.host}/ws`;

    let ws: WebSocket;
    try {
      ws = new WebSocket(url);
    } catch {
      this.preferSse = true;
      this.openLocalSse();
      return;
    }

    this.ws = ws;
    let opened = false;

    this.wsOpenTimer = window.setTimeout(() => {
      this.wsOpenTimer = null;
      if (!opened && this.ws === ws && !this.closedManually) {
        this.preferSse = true;
        this.closeTransports();
        this.openLocalSse();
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
      this.reconnectDelayMs = 1400;
      if (this.lastProfile) {
        this.sendLocalServerJson({ type: 'player:hello', ...this.lastProfile });
      }
      this.callbacks.onStateChanged();
    };

    ws.onmessage = (evt) => {
      try {
        const msg = JSON.parse(String(evt.data));
        if (!msg || typeof msg !== 'object') return;
        this.handleLocalServerMessage(msg);
      } catch {
        // ignore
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
        this.preferSse = true;
        this.openLocalSse();
      } else {
        this.scheduleReconnect();
      }
    };

    ws.onerror = () => {
      // onclose handles cleanup
    };
  }

  private openLocalSse() {
    if (typeof window === 'undefined' || typeof EventSource === 'undefined') {
      this.fallbackToLocalServer = false;
      this.scheduleReconnect();
      return;
    }
    this.closeTransports();
    this.clearTimers();

    let es: EventSource;
    try {
      es = new EventSource('/api/mp/stream');
    } catch {
      this.fallbackToLocalServer = false;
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
          this.reconnectDelayMs = 1400;
        }
        this.handleLocalServerMessage(msg);
      } catch {
        // ignore
      }
    };

    es.onerror = () => {
      if (this.es !== es) return;
      this.closeTransports();
      this.clearTimers();
      this.connected = false;
      this.transportMode = 'none';
      this.sessionToken = null;
      this.remotePlayers.clear();
      this.party = null;
      this.incomingInvites = [];
      this.callbacks.onStateChanged();
      if (!this.closedManually) {
        // Rotate back to global relay on retry
        this.fallbackToLocalServer = false;
        this.globalBrokerFailures = 0;
        this.scheduleReconnect();
      }
    };

    this.heartbeatTimer = window.setInterval(() => {
      if (this.transportMode === 'sse' && this.connected && this.selfId && this.sessionToken) {
        if (performance.now() - this.lastSentAt > 12_000) {
          this.sendLocalServerJson({ type: 'ping' });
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
      if (this.fallbackToLocalServer) {
        if (this.preferSse) this.openLocalSse();
        else this.openLocalSocket();
      } else {
        this.openGlobalRelay();
      }
    }, delay);
  }

  private sendLocalServerJson(payload: Record<string, unknown>) {
    if (this.transportMode === 'ws' && this.ws && this.ws.readyState === WebSocket.OPEN) {
      try {
        this.ws.send(JSON.stringify(payload));
      } catch {
        // ignore
      }
      return;
    }
    if (this.transportMode === 'sse' && this.selfId && this.sessionToken) {
      fetch('/api/mp/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          selfId: this.selfId,
          sessionToken: this.sessionToken,
          payload,
        }),
        keepalive: payload.type !== 'player:state',
      }).catch(() => {
        // ignore
      });
    }
  }

  private handleLocalServerMessage(msg: Record<string, unknown>) {
    switch (msg.type) {
      case 'welcome': {
        this.selfId = typeof msg.selfId === 'string' ? msg.selfId : null;
        this.sessionToken = typeof msg.sessionToken === 'string' ? msg.sessionToken : null;
        if (msg.transport === 'sse' || msg.transport === 'ws') {
          this.transportMode = msg.transport;
          this.connected = true;
        }
        this.remotePlayers.clear();
        if (Array.isArray(msg.players)) {
          for (const rawP of msg.players) {
            if (rawP && typeof rawP === 'object') this.upsertRemotePlayer(rawP as Record<string, unknown>);
          }
        }
        if (msg.clock && typeof msg.clock === 'object') {
          this.callbacks.onClockSync(msg.clock as ServerClockSync, false);
        }
        if (this.lastProfile) this.sendLocalServerJson({ type: 'player:hello', ...this.lastProfile });
        if (this.pendingJoinCode) {
          const code = this.pendingJoinCode;
          this.pendingJoinCode = null;
          this.sendLocalServerJson({ type: 'party:join_code', code });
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
            if (!activeIds.has(existingId)) this.remotePlayers.delete(existingId);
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
      case 'player:name_assigned': {
        const assigned = normalizePlayerName(String(msg.name || ''));
        const original = normalizePlayerName(String(msg.originalName || this.lastProfile?.name || ''));
        if (assigned && this.lastProfile) {
          this.lastProfile = { ...this.lastProfile, name: assigned };
          this.callbacks.onNameAssigned?.(assigned, original || assigned);
          this.callbacks.onStateChanged();
        }
        break;
      }
      case 'player:left': {
        const pid = typeof msg.playerId === 'string' ? msg.playerId : '';
        this.remoteJoinedAt.delete(pid);
        if (pid && this.remotePlayers.delete(pid)) this.callbacks.onStateChanged();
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
          visuals:
            msg.visuals && typeof msg.visuals === 'object'
              ? (msg.visuals as SyncedVisualActionPayload)
              : undefined,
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
        if (typeof msg.text === 'string' && msg.text) this.callbacks.onNotice(msg.text);
        break;
      }
      case 'party:assist': {
        this.callbacks.onPartyAssist({
          fromId: String(msg.fromId || ''),
          fromName: String(msg.fromName || 'Teammate'),
          regionId: (msg.regionId as RegionId) || 'desa_awal',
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

  private upsertRemotePlayer(raw: Record<string, unknown>) {
    const id = String(raw.id || '');
    if (!id || id === this.selfId) return;
    const prev = this.remotePlayers.get(id);
    const x = Number(raw.x) || 0;
    const y = Number(raw.y) || 0;
    const regionId = (raw.regionId as RegionId) || 'desa_awal';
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

  // =========================================================================
  // PUBLIC GAMEPLAY API (Works identically across Global Relay & Local Server)
  // =========================================================================
  public interpolateRemotePlayers(dt: number) {
    const smooth = Math.min(1, dt * 11);
    const nowWall = Date.now();
    const nowPerf = performance.now();
    let changed = false;

    if (this.incomingInvites.length > 0) {
      const kept = this.incomingInvites.filter((inv) => inv.expiresAt > nowWall);
      if (kept.length !== this.incomingInvites.length) {
        this.incomingInvites = kept;
        changed = true;
      }
    }

    const staleIds: string[] = [];
    for (const [id, rp] of this.remotePlayers.entries()) {
      if (this.transportMode === 'global' && nowPerf - rp.lastUpdateAt > STALE_PLAYER_MS) {
        staleIds.push(id);
        continue;
      }
      rp.renderX += (rp.x - rp.renderX) * smooth;
      rp.renderY += (rp.y - rp.renderY) * smooth;
      if (Math.hypot(rp.x - rp.renderX, rp.y - rp.renderY) < 0.015) {
        rp.renderX = rp.x;
        rp.renderY = rp.y;
      }
    }

    for (const sid of staleIds) {
      this.removeRemotePlayer(sid);
    }

    if (changed) {
      this.callbacks.onStateChanged();
    }
  }

  public sendLocalState(profile: LocalPlayerBroadcast, force = false) {
    this.lastProfile = profile;
    if (!this.connected) return;
    const now = performance.now();
    const throttleMs = this.transportMode === 'global' ? 120 : this.transportMode === 'sse' ? 140 : 80;
    const sig = `${profile.regionId}|${profile.x.toFixed(2)}|${profile.y.toFixed(2)}|${profile.facing}|${Math.round(profile.hp)}|${profile.level}|${profile.jobId}|${profile.isMoving ? 1 : 0}`;
    if (!force && sig === this.lastSentSignature && now - this.lastSentAt < 4000) return;
    if (!force && now - this.lastSentAt < throttleMs) return;
    this.lastSentSignature = sig;
    this.lastSentAt = now;

    if (this.transportMode === 'global') {
      this.publishGlobalPresence('state', profile);
      if (this.party) this.syncPartyMembersFromPresence();
    } else {
      this.sendLocalServerJson({ type: 'player:state', ...profile });
    }
  }

  public sendAction(
    kind: string,
    color: string,
    x: number,
    y: number,
    tx: number,
    ty: number,
    radius = 1.1,
    label = '',
    visuals?: SyncedVisualActionPayload
  ) {
    if (!this.connected) return;
    if (this.transportMode === 'global' && this.mqtt && this.selfId) {
      this.mqtt.publish(
        `${REALM_TOPIC_PREFIX}/action`,
        JSON.stringify({
          playerId: this.selfId,
          playerName: this.lastProfile?.name || 'Adventurer',
          regionId: this.lastProfile?.regionId || 'desa_awal',
          kind,
          color,
          x: Number(x.toFixed(2)),
          y: Number(y.toFixed(2)),
          tx: Number(tx.toFixed(2)),
          ty: Number(ty.toFixed(2)),
          radius,
          label,
          ...(visuals ? { visuals } : {}),
        })
      );
      return;
    }
    this.sendLocalServerJson({
      type: 'player:action',
      kind,
      color,
      x,
      y,
      tx,
      ty,
      radius,
      label,
      ...(visuals ? { visuals } : {}),
    });
  }

  public createParty() {
    if (!this.connected) return;
    if (this.transportMode === 'global') {
      if (this.party) return;
      const me = this.buildLocalMemberRecord(true);
      if (!me || !this.selfId) return;
      const code = generatePartyCode();
      this.party = {
        id: randomId('pty', 8),
        code,
        leaderId: this.selfId,
        members: [me],
      };
      this.callbacks.onNotice(`Party ready! Share code ${code} so friends can join immediately.`);
      if (this.lastProfile) this.publishGlobalPresence('state', this.lastProfile);
      this.callbacks.onStateChanged();
      return;
    }
    this.sendLocalServerJson({ type: 'party:create' });
  }

  public joinPartyByCode(code: string) {
    const cleaned = code.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!cleaned || !this.connected) return;
    if (this.transportMode === 'global' && this.mqtt && this.selfId) {
      if (this.party) {
        this.callbacks.onNotice('Leave your current party before joining another.');
        return;
      }
      const me = this.buildLocalMemberRecord(false);
      this.mqtt.publish(
        `${REALM_TOPIC_PREFIX}/party/join_req`,
        JSON.stringify({
          code: cleaned,
          fromId: this.selfId,
          member: me,
        })
      );
      this.callbacks.onNotice(`Requesting to join party ${cleaned}...`);
      return;
    }
    this.sendLocalServerJson({ type: 'party:join_code', code: cleaned });
  }

  public invitePlayer(targetId: string) {
    if (!this.connected || !targetId || targetId === this.selfId) return;
    if (this.transportMode === 'global' && this.mqtt && this.selfId) {
      const target = this.remotePlayers.get(targetId);
      if (!target) {
        this.callbacks.onNotice('Player is no longer online.');
        return;
      }
      if (target.partyId) {
        this.callbacks.onNotice(`${target.name} is already in a party.`);
        return;
      }
      if (!this.party) {
        const me = this.buildLocalMemberRecord(true);
        if (!me) return;
        this.party = {
          id: randomId('pty', 8),
          code: generatePartyCode(),
          leaderId: this.selfId,
          members: [me],
        };
      }
      if (this.party.members.length >= MAX_PARTY_PLAYERS) {
        this.callbacks.onNotice(`Party is full (max ${MAX_PARTY_PLAYERS} players).`);
        return;
      }
      this.mqtt.publish(
        `${REALM_TOPIC_PREFIX}/party/invite`,
        JSON.stringify({
          partyId: this.party.id,
          targetId,
          fromId: this.selfId,
          fromName: this.lastProfile?.name || 'Adventurer',
          fromJobId: this.lastProfile?.jobId || 'knight',
          fromLevel: this.lastProfile?.level || 1,
          memberCount: this.party.members.length,
          expiresAt: Date.now() + INVITE_TTL_MS,
        })
      );
      this.callbacks.onNotice(`Party invite sent to ${target.name}.`);
      this.callbacks.onStateChanged();
      return;
    }
    this.sendLocalServerJson({ type: 'party:invite', targetId });
  }

  public respondInvite(partyId: string, accept: boolean) {
    this.incomingInvites = this.incomingInvites.filter((i) => i.partyId !== partyId);
    if (this.transportMode === 'global' && this.mqtt && this.selfId) {
      const me = this.buildLocalMemberRecord(false);
      this.mqtt.publish(
        `${REALM_TOPIC_PREFIX}/party/respond`,
        JSON.stringify({
          partyId,
          accept,
          fromId: this.selfId,
          fromName: this.lastProfile?.name || 'Adventurer',
          member: me,
        })
      );
      this.callbacks.onStateChanged();
      return;
    }
    this.sendLocalServerJson({ type: 'party:respond', partyId, accept });
    this.callbacks.onStateChanged();
  }

  public leaveParty() {
    if (!this.party) return;
    if (this.transportMode === 'global' && this.mqtt && this.selfId) {
      const pid = this.party.id;
      this.party = null;
      this.mqtt.publish(
        `${REALM_TOPIC_PREFIX}/party/leave`,
        JSON.stringify({ partyId: pid, fromId: this.selfId })
      );
      if (this.lastProfile) this.publishGlobalPresence('state', this.lastProfile);
      this.callbacks.onStateChanged();
      return;
    }
    this.sendLocalServerJson({ type: 'party:leave' });
  }

  public kickMember(targetId: string) {
    if (!this.party || !targetId || targetId === this.selfId) return;
    if (this.transportMode === 'global' && this.party.leaderId === this.selfId) {
      const remaining = this.party.members.filter((m) => m.id !== targetId);
      const pid = this.party.id;
      if (remaining.length <= 1) {
        this.party = null;
        this.broadcastGlobalPartySync(null, pid);
      } else {
        this.party = { ...this.party, members: remaining };
        this.broadcastGlobalPartySync(this.party);
      }
      this.callbacks.onStateChanged();
      return;
    }
    this.sendLocalServerJson({ type: 'party:kick', targetId });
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
    if (!this.party || !this.connected) return;
    if (this.transportMode === 'global' && this.mqtt && this.selfId) {
      this.mqtt.publish(
        `${REALM_TOPIC_PREFIX}/party/assist`,
        JSON.stringify({
          partyId: this.party.id,
          fromId: this.selfId,
          fromName: this.lastProfile?.name || 'Teammate',
          regionId: this.lastProfile?.regionId || 'desa_awal',
          ...payload,
        })
      );
      return;
    }
    this.sendLocalServerJson({ type: 'party:assist', ...payload });
  }

  public sendPartySupport(payload: {
    healAmount?: number;
    shieldAmount?: number;
    buffType?: string;
    buffPower?: number;
    buffTurns?: number;
    skillName: string;
  }) {
    if (!this.party || !this.connected) return;
    if (this.transportMode === 'global' && this.mqtt && this.selfId) {
      this.mqtt.publish(
        `${REALM_TOPIC_PREFIX}/party/support`,
        JSON.stringify({
          partyId: this.party.id,
          fromId: this.selfId,
          fromName: this.lastProfile?.name || 'Teammate',
          regionId: this.lastProfile?.regionId || 'desa_awal',
          x: this.lastProfile?.x || 0,
          y: this.lastProfile?.y || 0,
          ...payload,
        })
      );
      return;
    }
    this.sendLocalServerJson({ type: 'party:support', ...payload });
  }

  public sendChat(channel: 'region' | 'party', text: string) {
    const trimmed = text.trim().slice(0, 160);
    if (!trimmed || !this.connected) return;
    if (this.transportMode === 'global' && this.mqtt && this.selfId) {
      if (channel === 'party' && !this.party) {
        this.callbacks.onNotice('Join a party to use Party Chat.');
        return;
      }
      const chatMsg: MultiplayerChatMessage & { partyId?: string } = {
        id: randomId('chat', 8),
        channel,
        senderId: this.selfId,
        senderName: this.lastProfile?.name || 'Adventurer',
        senderJobId: this.lastProfile?.jobId || 'knight',
        regionId: this.lastProfile?.regionId || 'desa_awal',
        text: trimmed,
        timestamp: Date.now(),
        ...(channel === 'party' && this.party ? { partyId: this.party.id } : {}),
      };
      this.mqtt.publish(`${REALM_TOPIC_PREFIX}/chat`, JSON.stringify(chatMsg));
      if (!this.chatMessages.some((m) => m.id === chatMsg.id)) {
        this.chatMessages = [...this.chatMessages.slice(-59), chatMsg];
        this.callbacks.onStateChanged();
      }
      return;
    }
    this.sendLocalServerJson({ type: 'chat:send', channel, text: trimmed });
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

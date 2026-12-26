import crypto from 'crypto';
import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocket, WebSocketServer } from 'ws';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

// Must stay aligned with src/data/balanceConfig.ts & src/data/worldEvents.ts
const WORLD_TIME_SCALE = 12;
const MAX_PARTY_PLAYERS = 3;
const INVITE_TTL_MS = 60_000;

const VALID_JOBS = new Set([
  'knight',
  'berserker',
  'ranger',
  'rogue',
  'mage',
  'cleric',
  'alchemist',
  'necromancer',
  'blacksmith',
  'bard',
  'ronin',
]);

const VALID_WORLD_EVENTS = [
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
] as const;

type WorldEventId = (typeof VALID_WORLD_EVENTS)[number];

interface ServerPlayer {
  id: string;
  ws: WebSocket;
  isAlive: boolean;
  name: string;
  jobId: string;
  jobTier: 1 | 2 | 3;
  level: number;
  regionId: string;
  x: number;
  y: number;
  facing: 'left' | 'right';
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  shield: number;
  isMoving: boolean;
  partyId: string | null;
  npcCount: number;
  lastStateAt: number;
  lastActionAt: number;
  lastChatAt: number;
  lastInviteAt: number;
}

interface ServerParty {
  id: string;
  leaderId: string;
  memberIds: string[];
}

interface PendingInvite {
  partyId: string;
  fromId: string;
  targetId: string;
  expiresAt: number;
}

interface RealmClockState {
  day: number;
  worldSeconds: number;
  worldEventId: WorldEventId;
}

const players = new Map<string, ServerPlayer>();
const parties = new Map<string, ServerParty>();
const pendingInvites = new Map<string, PendingInvite[]>(); // keyed by targetId

const realmClock: RealmClockState = {
  day: 1,
  worldSeconds: 8 * 3600,
  worldEventId: VALID_WORLD_EVENTS[Math.floor(Math.random() * VALID_WORLD_EVENTS.length)],
};

function sanitizeText(raw: unknown, maxLen: number, fallback = ''): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
  return cleaned || fallback;
}

function clampNum(raw: unknown, min: number, max: number, fallback: number): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return fallback;
  return Math.max(min, Math.min(max, raw));
}

function sanitizeRegionId(raw: unknown): string {
  if (typeof raw === 'string' && /^[a-z0-9_]{2,40}$/.test(raw)) {
    return raw;
  }
  return 'valdris_town';
}

function sanitizeJobId(raw: unknown): string {
  if (typeof raw === 'string' && VALID_JOBS.has(raw)) {
    return raw;
  }
  return 'knight';
}

function pickNextWorldEvent(prev: WorldEventId): WorldEventId {
  const pool = VALID_WORLD_EVENTS.filter((e) => e !== prev);
  return pool[Math.floor(Math.random() * pool.length)] || 'solar_radiance';
}

function getClockPayload() {
  const secInDay = ((Math.floor(realmClock.worldSeconds) % 86400) + 86400) % 86400;
  return {
    day: realmClock.day,
    worldSeconds: secInDay,
    hour: Math.floor(secInDay / 3600),
    minute: Math.floor((secInDay % 3600) / 60),
    second: secInDay % 60,
    worldEventId: realmClock.worldEventId,
  };
}

function serializePlayer(p: ServerPlayer) {
  return {
    id: p.id,
    name: p.name,
    jobId: p.jobId,
    jobTier: p.jobTier,
    level: p.level,
    regionId: p.regionId,
    x: Number(p.x.toFixed(2)),
    y: Number(p.y.toFixed(2)),
    facing: p.facing,
    hp: p.hp,
    maxHp: p.maxHp,
    mp: p.mp,
    maxMp: p.maxMp,
    shield: p.shield,
    isMoving: p.isMoving,
    partyId: p.partyId,
    npcCount: p.npcCount,
  };
}

function serializeParty(party: ServerParty) {
  const members = party.memberIds
    .map((mid) => players.get(mid))
    .filter((m): m is ServerPlayer => !!m)
    .map((m) => ({
      id: m.id,
      name: m.name,
      jobId: m.jobId,
      jobTier: m.jobTier,
      level: m.level,
      regionId: m.regionId,
      hp: m.hp,
      maxHp: m.maxHp,
      mp: m.mp,
      maxMp: m.maxMp,
      shield: m.shield,
      x: Number(m.x.toFixed(2)),
      y: Number(m.y.toFixed(2)),
      isLeader: m.id === party.leaderId,
    }));
  return {
    id: party.id,
    leaderId: party.leaderId,
    members,
  };
}

function sendJson(ws: WebSocket, payload: Record<string, unknown>) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function broadcastAll(payload: Record<string, unknown>, excludeId?: string) {
  const msg = JSON.stringify(payload);
  for (const p of players.values()) {
    if (p.id === excludeId) continue;
    if (p.ws.readyState === WebSocket.OPEN) {
      p.ws.send(msg);
    }
  }
}

function broadcastRegion(regionId: string, payload: Record<string, unknown>, excludeId?: string) {
  const msg = JSON.stringify(payload);
  for (const p of players.values()) {
    if (p.id === excludeId || p.regionId !== regionId) continue;
    if (p.ws.readyState === WebSocket.OPEN) {
      p.ws.send(msg);
    }
  }
}

function broadcastPartyUpdate(party: ServerParty) {
  const serialized = serializeParty(party);
  for (const mid of party.memberIds) {
    const member = players.get(mid);
    if (member) {
      sendJson(member.ws, { type: 'party:update', party: serialized });
    }
  }
}

function broadcastRosterUpdate(p: ServerPlayer) {
  broadcastAll({ type: 'player:upsert', player: serializePlayer(p) }, p.id);
}

function pruneExpiredInvites(targetId: string) {
  const list = pendingInvites.get(targetId);
  if (!list) return;
  const now = Date.now();
  const kept = list.filter((inv) => inv.expiresAt > now && parties.has(inv.partyId));
  if (kept.length === 0) pendingInvites.delete(targetId);
  else pendingInvites.set(targetId, kept);
}

function removePlayerFromParty(player: ServerPlayer, reason: 'leave' | 'kick' | 'disconnect') {
  if (!player.partyId) return;
  const party = parties.get(player.partyId);
  player.partyId = null;

  if (!party) {
    sendJson(player.ws, { type: 'party:update', party: null });
    return;
  }

  party.memberIds = party.memberIds.filter((id) => id !== player.id);

  if (reason !== 'disconnect') {
    sendJson(player.ws, { type: 'party:update', party: null });
  }
  broadcastRosterUpdate(player);

  // Dissolve party if fewer than 2 players remain
  if (party.memberIds.length <= 1) {
    for (const remainingId of party.memberIds) {
      const rem = players.get(remainingId);
      if (rem) {
        rem.partyId = null;
        sendJson(rem.ws, { type: 'party:update', party: null });
        sendJson(rem.ws, {
          type: 'chat:message',
          message: {
            id: `sys_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            channel: 'system',
            senderId: 'system',
            senderName: 'Party',
            text: `${player.name} left the party. Party disbanded.`,
            timestamp: Date.now(),
          },
        });
        broadcastRosterUpdate(rem);
      }
    }
    parties.delete(party.id);
    return;
  }

  // Promote a new leader if the leader departed
  if (party.leaderId === player.id) {
    party.leaderId = party.memberIds[0];
  }
  broadcastPartyUpdate(party);
  for (const mid of party.memberIds) {
    const rem = players.get(mid);
    if (rem) {
      sendJson(rem.ws, {
        type: 'chat:message',
        message: {
          id: `sys_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          channel: 'party',
          senderId: 'system',
          senderName: 'Party',
          text:
            reason === 'kick'
              ? `${player.name} was removed from the party.`
              : `${player.name} left the party.`,
          timestamp: Date.now(),
        },
      });
    }
  }
}

function handleIncomingMessage(client: ServerPlayer, rawStr: string) {
  let msg: Record<string, unknown>;
  try {
    const parsed = JSON.parse(rawStr);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return;
    msg = parsed as Record<string, unknown>;
  } catch {
    return;
  }

  const now = Date.now();
  const type = typeof msg.type === 'string' ? msg.type : '';

  switch (type) {
    case 'player:hello':
    case 'player:state': {
      if (type === 'player:state' && now - client.lastStateAt < 45) return;
      client.lastStateAt = now;

      const prevRegion = client.regionId;
      const prevHp = client.hp;
      const prevLevel = client.level;
      const prevJob = client.jobId;
      const prevName = client.name;

      client.name = sanitizeText(msg.name, 20, client.name);
      client.jobId = sanitizeJobId(msg.jobId ?? client.jobId);
      const rawTier = Number(msg.jobTier);
      client.jobTier = rawTier === 3 ? 3 : rawTier === 2 ? 2 : 1;
      client.level = Math.round(clampNum(msg.level, 1, 100, client.level));
      client.regionId = sanitizeRegionId(msg.regionId ?? client.regionId);
      client.x = clampNum(msg.x, -5, 220, client.x);
      client.y = clampNum(msg.y, -5, 220, client.y);
      client.facing = msg.facing === 'left' ? 'left' : 'right';
      client.maxHp = Math.round(clampNum(msg.maxHp, 1, 500_000, client.maxHp));
      client.hp = Math.round(clampNum(msg.hp, 0, client.maxHp, client.hp));
      client.maxMp = Math.round(clampNum(msg.maxMp, 1, 500_000, client.maxMp));
      client.mp = Math.round(clampNum(msg.mp, 0, client.maxMp, client.mp));
      client.shield = Math.round(clampNum(msg.shield, 0, 500_000, client.shield));
      client.isMoving = Boolean(msg.isMoving);
      client.npcCount = Math.round(clampNum(msg.npcCount, 0, 4, client.npcCount));

      broadcastRosterUpdate(client);

      if (
        client.partyId &&
        (prevRegion !== client.regionId ||
          prevHp !== client.hp ||
          prevLevel !== client.level ||
          prevJob !== client.jobId ||
          prevName !== client.name)
      ) {
        const party = parties.get(client.partyId);
        if (party) broadcastPartyUpdate(party);
      }
      break;
    }

    case 'player:action': {
      if (now - client.lastActionAt < 75) return;
      client.lastActionAt = now;

      const kind = sanitizeText(msg.kind, 24, 'slash');
      const color = sanitizeText(msg.color, 24, '#f8fafc');
      const x = clampNum(msg.x, -5, 220, client.x);
      const y = clampNum(msg.y, -5, 220, client.y);
      const tx = clampNum(msg.tx, -5, 220, x);
      const ty = clampNum(msg.ty, -5, 220, y);
      const radius = clampNum(msg.radius, 0.3, 6, 1.1);
      const label = sanitizeText(msg.label, 32, '');

      broadcastRegion(
        client.regionId,
        {
          type: 'player:action',
          playerId: client.id,
          playerName: client.name,
          kind,
          color,
          x,
          y,
          tx,
          ty,
          radius,
          label,
        },
        client.id
      );
      break;
    }

    case 'party:invite': {
      if (now - client.lastInviteAt < 900) return;
      client.lastInviteAt = now;

      const targetId = sanitizeText(msg.targetId, 48, '');
      if (!targetId || targetId === client.id) return;
      const target = players.get(targetId);
      if (!target) {
        sendJson(client.ws, { type: 'party:notice', text: 'Player is no longer online.' });
        return;
      }
      if (target.partyId) {
        sendJson(client.ws, { type: 'party:notice', text: `${target.name} is already in a party.` });
        return;
      }

      let party: ServerParty | undefined;
      if (client.partyId) {
        party = parties.get(client.partyId);
        if (!party) {
          client.partyId = null;
        } else if (party.memberIds.length >= MAX_PARTY_PLAYERS) {
          sendJson(client.ws, {
            type: 'party:notice',
            text: `Party is full (max ${MAX_PARTY_PLAYERS} players).`,
          });
          return;
        }
      }

      if (!party) {
        const newPartyId = `pty_${crypto.randomUUID().slice(0, 10)}`;
        party = {
          id: newPartyId,
          leaderId: client.id,
          memberIds: [client.id],
        };
        parties.set(newPartyId, party);
        client.partyId = newPartyId;
        broadcastPartyUpdate(party);
        broadcastRosterUpdate(client);
      }

      pruneExpiredInvites(target.id);
      const targetInvites = pendingInvites.get(target.id) || [];
      if (targetInvites.some((inv) => inv.partyId === party!.id)) {
        sendJson(client.ws, { type: 'party:notice', text: `Invite already sent to ${target.name}.` });
        return;
      }

      const invite: PendingInvite = {
        partyId: party.id,
        fromId: client.id,
        targetId: target.id,
        expiresAt: now + INVITE_TTL_MS,
      };
      targetInvites.push(invite);
      pendingInvites.set(target.id, targetInvites);

      sendJson(target.ws, {
        type: 'party:invite_received',
        invite: {
          partyId: party.id,
          fromId: client.id,
          fromName: client.name,
          fromJobId: client.jobId,
          fromLevel: client.level,
          memberCount: party.memberIds.length,
          expiresAt: invite.expiresAt,
        },
      });
      sendJson(client.ws, { type: 'party:notice', text: `Party invite sent to ${target.name}.` });
      break;
    }

    case 'party:respond': {
      const partyId = sanitizeText(msg.partyId, 48, '');
      const accept = Boolean(msg.accept);
      pruneExpiredInvites(client.id);
      const list = pendingInvites.get(client.id) || [];
      const inv = list.find((i) => i.partyId === partyId);
      pendingInvites.set(
        client.id,
        list.filter((i) => i.partyId !== partyId)
      );
      if (!inv) {
        sendJson(client.ws, { type: 'party:notice', text: 'Party invite has expired.' });
        return;
      }

      const inviter = players.get(inv.fromId);
      const party = parties.get(partyId);
      if (!accept) {
        if (inviter) {
          sendJson(inviter.ws, { type: 'party:notice', text: `${client.name} declined your party invite.` });
        }
        // Clean up solo staging party if inviter has no other members
        if (party && party.memberIds.length <= 1) {
          const solo = players.get(party.memberIds[0]);
          if (solo) {
            solo.partyId = null;
            sendJson(solo.ws, { type: 'party:update', party: null });
            broadcastRosterUpdate(solo);
          }
          parties.delete(party.id);
        }
        return;
      }

      if (!party) {
        sendJson(client.ws, { type: 'party:notice', text: 'That party no longer exists.' });
        return;
      }
      if (client.partyId) {
        sendJson(client.ws, { type: 'party:notice', text: 'Leave your current party first.' });
        return;
      }
      if (party.memberIds.length >= MAX_PARTY_PLAYERS) {
        sendJson(client.ws, { type: 'party:notice', text: `Party is already full (max ${MAX_PARTY_PLAYERS} players).` });
        return;
      }

      if (!party.memberIds.includes(client.id)) {
        party.memberIds.push(client.id);
      }
      client.partyId = party.id;
      broadcastPartyUpdate(party);
      broadcastRosterUpdate(client);

      for (const mid of party.memberIds) {
        const m = players.get(mid);
        if (m) {
          sendJson(m.ws, {
            type: 'chat:message',
            message: {
              id: `sys_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              channel: 'party',
              senderId: 'system',
              senderName: 'Party',
              text: `${client.name} (Lv.${client.level}) joined the party!`,
              timestamp: now,
            },
          });
        }
      }
      break;
    }

    case 'party:leave': {
      removePlayerFromParty(client, 'leave');
      break;
    }

    case 'party:kick': {
      if (!client.partyId) return;
      const party = parties.get(client.partyId);
      if (!party || party.leaderId !== client.id) return;
      const targetId = sanitizeText(msg.targetId, 48, '');
      if (!targetId || targetId === client.id || !party.memberIds.includes(targetId)) return;
      const target = players.get(targetId);
      if (target) {
        removePlayerFromParty(target, 'kick');
        sendJson(target.ws, { type: 'party:notice', text: 'You were removed from the party.' });
      }
      break;
    }

    case 'party:assist': {
      if (!client.partyId) return;
      const party = parties.get(client.partyId);
      if (!party) return;

      const templateId = sanitizeText(msg.templateId, 48, '');
      const mobName = sanitizeText(msg.mobName, 40, 'Monster');
      const x = clampNum(msg.x, -5, 220, client.x);
      const y = clampNum(msg.y, -5, 220, client.y);
      const damage = Math.round(clampNum(msg.damage, 0, 50_000, 0));
      const killed = Boolean(msg.killed);
      const baseExp = Math.round(clampNum(msg.baseExp, 0, 50_000, 0));
      const jobExp = Math.round(clampNum(msg.jobExp, 0, 50_000, 0));
      const gold = Math.round(clampNum(msg.gold, 0, 50_000, 0));

      for (const mid of party.memberIds) {
        if (mid === client.id) continue;
        const mate = players.get(mid);
        if (!mate || mate.regionId !== client.regionId) continue;
        sendJson(mate.ws, {
          type: 'party:assist',
          fromId: client.id,
          fromName: client.name,
          regionId: client.regionId,
          templateId,
          mobName,
          x,
          y,
          damage,
          killed,
          baseExp,
          jobExp,
          gold,
        });
      }
      break;
    }

    case 'party:support': {
      if (!client.partyId) return;
      const party = parties.get(client.partyId);
      if (!party) return;

      const healAmount = Math.round(clampNum(msg.healAmount, 0, 50_000, 0));
      const shieldAmount = Math.round(clampNum(msg.shieldAmount, 0, 50_000, 0));
      const buffType = sanitizeText(msg.buffType, 24, '');
      const buffPower = Math.round(clampNum(msg.buffPower, 0, 100, 0));
      const buffTurns = clampNum(msg.buffTurns, 0, 30, 0);
      const skillName = sanitizeText(msg.skillName, 36, 'Support');

      for (const mid of party.memberIds) {
        if (mid === client.id) continue;
        const mate = players.get(mid);
        if (!mate || mate.regionId !== client.regionId) continue;
        const dist = Math.hypot(mate.x - client.x, mate.y - client.y);
        if (dist > 14) continue;
        sendJson(mate.ws, {
          type: 'party:support',
          fromId: client.id,
          fromName: client.name,
          healAmount,
          shieldAmount,
          buffType,
          buffPower,
          buffTurns,
          skillName,
        });
      }
      break;
    }

    case 'chat:send': {
      if (now - client.lastChatAt < 350) return;
      client.lastChatAt = now;

      const channel = msg.channel === 'party' ? 'party' : 'region';
      const text = sanitizeText(msg.text, 160, '');
      if (!text) return;

      const chatMsg = {
        id: `chat_${now}_${crypto.randomUUID().slice(0, 6)}`,
        channel,
        senderId: client.id,
        senderName: client.name,
        senderJobId: client.jobId,
        regionId: client.regionId,
        text,
        timestamp: now,
      };

      if (channel === 'party') {
        if (!client.partyId) {
          sendJson(client.ws, { type: 'party:notice', text: 'Join a party to use Party Chat.' });
          return;
        }
        const party = parties.get(client.partyId);
        if (!party) return;
        for (const mid of party.memberIds) {
          const m = players.get(mid);
          if (m) sendJson(m.ws, { type: 'chat:message', message: chatMsg });
        }
      } else {
        broadcastRegion(client.regionId, { type: 'chat:message', message: chatMsg });
      }
      break;
    }

    default:
      break;
  }
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '16kb' }));

  app.get('/api/multiplayer/status', (_req, res) => {
    res.json({
      onlineCount: players.size,
      ...getClockPayload(),
    });
  });

  if (IS_PROD) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const httpServer = http.createServer(app);
  const wss = new WebSocketServer({
    server: httpServer,
    path: '/ws',
    maxPayload: 16 * 1024,
  });

  wss.on('connection', (ws) => {
    const id = `p_${crypto.randomUUID().slice(0, 12)}`;
    const client: ServerPlayer = {
      id,
      ws,
      isAlive: true,
      name: 'Adventurer',
      jobId: 'knight',
      jobTier: 1,
      level: 1,
      regionId: 'valdris_town',
      x: 19,
      y: 15,
      facing: 'right',
      hp: 100,
      maxHp: 100,
      mp: 50,
      maxMp: 50,
      shield: 0,
      isMoving: false,
      partyId: null,
      npcCount: 0,
      lastStateAt: 0,
      lastActionAt: 0,
      lastChatAt: 0,
      lastInviteAt: 0,
    };

    players.set(id, client);

    sendJson(ws, {
      type: 'welcome',
      selfId: id,
      clock: getClockPayload(),
      players: Array.from(players.values())
        .filter((p) => p.id !== id)
        .map(serializePlayer),
    });

    ws.on('pong', () => {
      client.isAlive = true;
    });

    ws.on('message', (data) => {
      const raw = typeof data === 'string' ? data : data.toString('utf8');
      handleIncomingMessage(client, raw);
    });

    ws.on('close', () => {
      removePlayerFromParty(client, 'disconnect');
      pendingInvites.delete(client.id);
      players.delete(client.id);
      broadcastAll({ type: 'player:left', playerId: client.id });
    });

    ws.on('error', () => {
      // Closed cleanly by ws close handler
    });
  });

  // Authoritative Shared Realm Clock & Daily World Event Ticker (1s real = 12s in-game)
  let clockBroadcastCounter = 0;
  setInterval(() => {
    realmClock.worldSeconds += WORLD_TIME_SCALE;
    let rolledDay = false;
    if (realmClock.worldSeconds >= 86400) {
      realmClock.worldSeconds -= 86400;
      realmClock.day += 1;
      realmClock.worldEventId = pickNextWorldEvent(realmClock.worldEventId);
      rolledDay = true;
    }
    clockBroadcastCounter += 1;
    if (rolledDay || clockBroadcastCounter >= 15) {
      clockBroadcastCounter = 0;
      broadcastAll({
        type: 'world:clock',
        clock: getClockPayload(),
        dayRolled: rolledDay,
      });
    }
  }, 1000);

  // Heartbeat prune for dead connections
  setInterval(() => {
    for (const p of players.values()) {
      if (!p.isAlive) {
        p.ws.terminate();
        continue;
      }
      p.isAlive = false;
      try {
        p.ws.ping();
      } catch {
        p.ws.terminate();
      }
    }
  }, 25_000);

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Arthelgard of Valdris live multiplayer server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

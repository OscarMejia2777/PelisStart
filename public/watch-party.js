// PelisStart Watch Party: salas temporales sobre Supabase Realtime.
// - Broadcast channel por código de sala (sin tablas, efímero).
// - Presence para saber quién está dentro.
// - Eventos: 'media' (qué ver), 'state' (play/pause/seek), 'chat'.

import { getDeviceId, getSupabaseClient } from './device-sync.js';

const CHANNEL_PREFIX = 'ps-party-';
const BROADCAST_EVENT = 'wp';
const NAME_KEY = 'pelisstart_party_name_v1';
const HEARTBEAT_MS = 8000;

let channel = null;
let roomCode = null;
let isHost = false;
let heartbeatTimer = null;
let handlers = { event: null, presence: null, status: null };

export function getPartyName() {
  try {
    return localStorage.getItem(NAME_KEY) || '';
  } catch {
    return '';
  }
}

export function setPartyName(name) {
  try {
    const trimmed = String(name || '').trim().slice(0, 24);
    if (trimmed) localStorage.setItem(NAME_KEY, trimmed);
  } catch {
    // ignore
  }
}

export function setPartyHandlers(h = {}) {
  handlers = { ...handlers, ...h };
}

export function getRoomCode() {
  return roomCode;
}

export function getIsHost() {
  return isHost;
}

export function inviteUrl(code = roomCode) {
  return `${location.origin}${location.pathname}?sala=${encodeURIComponent(code || '')}`;
}

function normalizeRoomCode(raw) {
  return String(raw || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
}

function genRoomCode() {
  const chars = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  let s = '';
  for (let i = 0; i < 6; i++) s += chars[Math.floor(Math.random() * chars.length)];
  return s;
}

function emitStatus(status, detail) {
  try {
    handlers.status?.(status, detail);
  } catch {
    // ignore handler errors
  }
}

function emitEvent(payload) {
  try {
    handlers.event?.(payload);
  } catch {
    // ignore handler errors
  }
}

function emitPresence() {
  try {
    if (channel) handlers.presence?.(channel.presenceState());
  } catch {
    // ignore
  }
}

async function joinChannel(code, host) {
  const sb = await getSupabaseClient();
  if (!sb) return { ok: false, reason: 'supabase' };

  const name = getPartyName() || 'Invitado';
  const topic = `${CHANNEL_PREFIX}${code}`;

  channel = sb.channel(topic, {
    config: {
      broadcast: { self: false },
      presence: { key: getDeviceId() },
    },
  });

  channel
    .on('broadcast', { event: BROADCAST_EVENT }, ({ payload }) => {
      if (payload && typeof payload === 'object') emitEvent(payload);
    })
    .on('presence', { event: 'sync' }, emitPresence)
    .subscribe(async (status, err) => {
      if (status === 'SUBSCRIBED') {
        try {
          await channel.track({ name, id: getDeviceId() });
        } catch {
          // presence is best-effort
        }
        emitStatus('joined');
        emitPresence();
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
        emitStatus('error', err?.message || status);
      }
    });

  roomCode = code;
  isHost = Boolean(host);
  return { ok: true };
}

export async function createRoom() {
  await leaveRoom();
  return joinChannel(genRoomCode(), true);
}

export async function joinRoom(rawCode) {
  const code = normalizeRoomCode(rawCode);
  if (!code) return { ok: false, reason: 'empty' };
  await leaveRoom();
  return joinChannel(code, false);
}

export async function leaveRoom() {
  stopMediaHeartbeat();
  const ch = channel;
  channel = null;
  roomCode = null;
  isHost = false;
  try {
    if (ch) {
      await ch.untrack();
      await ch.unsubscribe();
    }
  } catch {
    // ignore
  }
}

export function broadcast(type, payload = {}) {
  if (!channel) return false;
  try {
    channel.send({
      type: 'broadcast',
      event: BROADCAST_EVENT,
      payload: { t: type, ts: Date.now(), ...payload },
    });
    return true;
  } catch {
    return false;
  }
}

// Re-broadcast del estado de reproducción del host cada N ms.
// Los miembros que entren tarde reciben la película en <= HEARTBEAT_MS.
export function startMediaHeartbeat(getPayload, ms = HEARTBEAT_MS) {
  stopMediaHeartbeat();
  heartbeatTimer = setInterval(() => {
    if (!channel || !isHost) return;
    try {
      const payload = typeof getPayload === 'function' ? getPayload() : null;
      if (payload) broadcast('media', payload);
    } catch {
      // ignore
    }
  }, ms);
}

export function stopMediaHeartbeat() {
  if (heartbeatTimer) {
    clearInterval(heartbeatTimer);
    heartbeatTimer = null;
  }
}

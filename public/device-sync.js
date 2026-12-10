// PelisStart device sync: persists favorites/history/progress/watched episodes
// to Supabase. Each browser keeps a stable device UUID; optionally it can link
// to another device's sync code (device_links) and then shares that device's
// device_store row. localStorage remains the offline cache; remote sync is
// last-write-wins by timestamp.

const SUPABASE_ESM_URL = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
const DEVICE_ID_KEY = 'pelisstart_device_id_v1';
const LINK_KEY = 'pelisstart_link_v1'; // JSON { ownerId, code }

let supabase = null;
let initPromise = null;
let ownId = null;   // stable per-browser identity (never changes)
let syncId = null;  // effective sync target (own id, or linked owner id)
let pushTimer = null;

function uuid() {
  try {
    if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  } catch {
    // fall through to manual v4
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

// Stable per-browser identity. Never changes once set (links live separately).
export function getDeviceId() {
  if (ownId) return ownId;
  try {
    ownId = localStorage.getItem(DEVICE_ID_KEY);
    if (!ownId) {
      ownId = uuid();
      localStorage.setItem(DEVICE_ID_KEY, ownId);
    }
  } catch {
    ownId = ownId || uuid();
  }
  return ownId;
}

function readLink() {
  try {
    const raw = localStorage.getItem(LINK_KEY);
    const link = raw ? JSON.parse(raw) : null;
    return link?.ownerId ? link : null;
  } catch {
    return null;
  }
}

function writeLink(link) {
  try {
    if (link) localStorage.setItem(LINK_KEY, JSON.stringify(link));
    else localStorage.removeItem(LINK_KEY);
  } catch {
    // ignore
  }
}

export function getLocalLink() {
  return readLink();
}

// Effective id used for all device_get/device_save/device_code calls.
function effectiveId() {
  const link = readLink();
  return link?.ownerId || getDeviceId();
}

async function ensureClient() {
  if (supabase) return supabase;
  if (!initPromise) {
    initPromise = (async () => {
      try {
        const res = await fetch('/api/supabase-config');
        const cfg = await res.json();
        if (!cfg?.enabled || !cfg?.url || !cfg?.publishableKey) return null;
        const mod = await import(SUPABASE_ESM_URL);
        const createClient = mod.createClient || mod.default?.createClient;
        if (typeof createClient !== 'function') return null;
        supabase = createClient(cfg.url, cfg.publishableKey, {
          auth: { persistSession: false, autoRefreshToken: false },
        });
      } catch {
        supabase = null;
      }
      return supabase;
    })();
  }
  return initPromise;
}

export async function getSupabaseClient() {
  return ensureClient();
}

function normalizeCode(raw) {
  let s = String(raw || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (s.startsWith('PS') && s.length === 10) {
    s = `PS-${s.slice(2, 6)}-${s.slice(6)}`;
  }
  return s;
}

// Links this device to another device's sync code. Returns
// { ownerId, code } on success, null when the code is invalid/already ours.
export async function claimDeviceCode(rawCode) {
  const sb = await ensureClient();
  if (!sb) return null;
  const code = normalizeCode(rawCode);
  if (!code) return null;
  try {
    const { data, error } = await sb.rpc('device_claim', {
      p_member_id: getDeviceId(),
      p_code: code,
    });
    if (error || !data) return null;
    const ownerId = String(data);
    writeLink({ ownerId, code });
    syncId = ownerId;
    return { ownerId, code };
  } catch {
    return null;
  }
}

// Removes the local link (member unlinks itself). Keeps local data; next push
// writes it to this device's own row.
export function unlinkDevice() {
  const link = readLink();
  writeLink(null);
  syncId = getDeviceId();
  return link;
}

// Lists devices linked to the effective owner (empty for regular members use
// the owner perspective only — callers decide when to show it).
export async function getLinkedMembers() {
  const sb = await ensureClient();
  if (!sb) return [];
  try {
    const { data, error } = await sb.rpc('device_list_members', {
      p_owner_id: effectiveId(),
    });
    if (error || !Array.isArray(data)) return [];
    return data;
  } catch {
    return [];
  }
}

// Owner revokes a member (or a member unlinks itself remotely).
export async function unlinkMember(memberId) {
  const sb = await ensureClient();
  if (!sb || !memberId) return false;
  try {
    const { error } = await sb.rpc('device_unlink', {
      p_owner_id: effectiveId(),
      p_member_id: memberId,
    });
    return !error;
  } catch {
    return false;
  }
}

// Verifies a stored link is still valid server-side; clears it when revoked.
async function verifyLink(sb) {
  const link = readLink();
  if (!link?.ownerId) return;
  try {
    const { data, error } = await sb.rpc('device_linked_owner', {
      p_member_id: getDeviceId(),
    });
    if (error || String(data || '') !== link.ownerId) {
      writeLink(null);
      syncId = getDeviceId();
    }
  } catch {
    // Network failure: keep the link and try again next load.
  }
}

// Pulls remote data once on startup. Adopts remote only when it is newer than
// the last local write (last-write-wins). Returns sync status for the caller.
export async function initDeviceSync({ getLocalTs, onRemoteData } = {}) {
  const sb = await ensureClient();
  if (!sb) return { enabled: false };

  await verifyLink(sb);
  syncId = effectiveId();

  try {
    const { data, error } = await sb.rpc('device_get', { p_device_id: syncId });
    if (error || !data) return { enabled: true, hasRemote: false, linked: Boolean(readLink()) };

    const remoteMs = Date.parse(data.updated_at || '') || 0;
    const localMs = Number(typeof getLocalTs === 'function' ? getLocalTs() : 0) || 0;

    if (remoteMs > localMs) {
      if (typeof onRemoteData === 'function') onRemoteData(data, remoteMs);
      return { enabled: true, hasRemote: true, adopted: true, remoteMs, linked: Boolean(readLink()) };
    }
    return { enabled: true, hasRemote: true, adopted: false, remoteMs, linked: Boolean(readLink()) };
  } catch {
    return { enabled: true, hasRemote: false, linked: Boolean(readLink()) };
  }
}

// Returns this device's shareable sync code (PS-XXXX-XXXX), creating it if needed.
export async function getDeviceCode() {
  syncId = effectiveId();
  const sb = await ensureClient();
  if (!sb) return null;
  try {
    const { data, error } = await sb.rpc('device_ensure_code', { p_device_id: syncId });
    if (error || !data) return null;
    return String(data);
  } catch {
    return null;
  }
}

// Debounced push of the current local payload to Supabase.
export function scheduleDeviceSync(getPayload) {
  syncId = effectiveId();
  if (!syncId) return;
  clearTimeout(pushTimer);
  pushTimer = setTimeout(async () => {
    try {
      const sb = await ensureClient();
      if (!sb) return;
      const payload = typeof getPayload === 'function' ? getPayload() : getPayload;
      if (!payload) return;
      const { error } = await sb.rpc('device_save', {
        p_device_id: syncId,
        p_favorites: payload.favorites ?? [],
        p_history: payload.history ?? [],
        p_progress: payload.progress ?? {},
        p_watched_episodes: payload.watchedEpisodes ?? {},
      });
      if (error) return;
    } catch {
      // Offline or Supabase unavailable: localStorage already has the data.
    }
  }, 1500);
}

// PelisStart device sync: persists favorites/history/progress/watched episodes
// to Supabase keyed by a random per-browser device UUID (no user accounts).
// localStorage remains the offline cache; remote is last-write-wins by timestamp.

const SUPABASE_ESM_URL = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
const DEVICE_ID_KEY = 'pelisstart_device_id_v1';

let supabase = null;
let initPromise = null;
let deviceId = null;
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

export function getDeviceId() {
  if (deviceId) return deviceId;
  try {
    deviceId = localStorage.getItem(DEVICE_ID_KEY);
    if (!deviceId) {
      deviceId = uuid();
      localStorage.setItem(DEVICE_ID_KEY, deviceId);
    }
  } catch {
    deviceId = deviceId || uuid();
  }
  return deviceId;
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

// Pulls remote data once on startup. Adopts remote only when it is newer than
// the last local write (last-write-wins). Returns sync status for the caller.
export async function initDeviceSync({ getLocalTs, onRemoteData } = {}) {
  deviceId = getDeviceId();
  const sb = await ensureClient();
  if (!sb) return { enabled: false };

  try {
    const { data, error } = await sb.rpc('device_get', { p_device_id: deviceId });
    if (error || !data) return { enabled: true, hasRemote: false };

    const remoteMs = Date.parse(data.updated_at || '') || 0;
    const localMs = Number(typeof getLocalTs === 'function' ? getLocalTs() : 0) || 0;

    if (remoteMs > localMs) {
      if (typeof onRemoteData === 'function') onRemoteData(data, remoteMs);
      return { enabled: true, hasRemote: true, adopted: true, remoteMs };
    }
    return { enabled: true, hasRemote: true, adopted: false, remoteMs };
  } catch {
    return { enabled: true, hasRemote: false };
  }
}

export function setDeviceId(id) {
  if (!id) return;
  deviceId = id;
  try {
    localStorage.setItem(DEVICE_ID_KEY, id);
  } catch {
    // ignore
  }
}

// Returns this device's shareable sync code (PS-XXXX-XXXX), creating it if needed.
export async function getDeviceCode() {
  deviceId = getDeviceId();
  const sb = await ensureClient();
  if (!sb) return null;
  try {
    const { data, error } = await sb.rpc('device_ensure_code', { p_device_id: deviceId });
    if (error || !data) return null;
    return String(data);
  } catch {
    return null;
  }
}

// Resolves another device's share code to its device_id (null if invalid).
export async function resolveDeviceCode(code) {
  const sb = await ensureClient();
  if (!sb) return null;
  try {
    let normalized = String(code || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (normalized.startsWith('PS') && normalized.length === 10) {
      normalized = `PS-${normalized.slice(2, 6)}-${normalized.slice(6)}`;
    }
    if (!normalized) return null;
    const { data, error } = await sb.rpc('device_resolve_code', { p_code: normalized });
    if (error || !data) return null;
    return String(data);
  } catch {
    return null;
  }
}

// Debounced push of the current local payload to Supabase.
export function scheduleDeviceSync(getPayload) {
  if (!deviceId) return;
  clearTimeout(pushTimer);
  pushTimer = setTimeout(async () => {
    try {
      const sb = await ensureClient();
      if (!sb) return;
      const payload = typeof getPayload === 'function' ? getPayload() : getPayload;
      if (!payload) return;
      const { error } = await sb.rpc('device_save', {
        p_device_id: deviceId,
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

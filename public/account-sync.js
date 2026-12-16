// PelisStart account sync: persists favorites/history/progress/watched episodes
// to the logged-in user's Supabase tables (RLS enforced by auth.uid()).
// Supports per-profile data via profile_id (Netflix-style profiles).
// Guests keep using device sync; this module is only active with a session.

import { getAuthClient } from './auth.js';

function clean(val, max = 240) {
  return String(val ?? '').trim().slice(0, max);
}

function normType(type) {
  return String(type || '').toLowerCase() === 'serial' ? 'serial' : 'movie';
}

function itemSnapshot(item) {
  return {
    id: clean(item?.id, 64),
    title: clean(item?.title || item?.id || '', 240),
    type: normType(item?.type),
    year: clean(item?.year || '', 16),
    rating: clean(item?.rating || '', 16),
    duration: clean(item?.duration || '', 32),
    poster: clean(item?.poster || '', 500),
    backdrop: clean(item?.backdrop || '', 500),
    categories: Array.isArray(item?.categories) ? item.categories.slice(0, 8) : [],
    synopsis: clean(item?.synopsis || '', 600),
    imdbId: clean(item?.imdbId || '', 32),
    tmdbId: clean(item?.tmdbId || '', 32),
    trailerYt: clean(item?.trailerYt || '', 32),
    source: clean(item?.source || '', 64),
    sources: item?.sources || null,
    isDirect: Boolean(item?.isDirect),
  };
}

function mediaMeta(item) {
  const snap = itemSnapshot(item);
  return {
    categories: snap.categories,
    synopsis: snap.synopsis,
    imdbId: snap.imdbId,
    tmdbId: snap.tmdbId,
    trailerYt: snap.trailerYt,
    source: snap.source,
    sources: snap.sources,
    isDirect: snap.isDirect,
  };
}

async function getUserId() {
  const sb = await getAuthClient();
  if (!sb) return null;
  try {
    const { data } = await sb.auth.getSession();
    return data?.session?.user?.id || null;
  } catch {
    return null;
  }
}

function baseRow(userId, item, profileId = null) {
  const snap = itemSnapshot(item);
  return {
    user_id: userId,
    profile_id: profileId || null,
    media_id: snap.id,
    media_type: snap.type,
    title: snap.title,
    poster: snap.poster,
    backdrop: snap.backdrop,
    year: snap.year,
    rating: snap.rating,
    duration: snap.duration,
  };
}

export async function accountSyncFavorite(item, isFavorite, profileId = null) {
  const userId = await getUserId();
  if (!userId || !item?.id) return false;
  const sb = await getAuthClient();
  try {
    if (isFavorite) {
      const row = { ...baseRow(userId, item, profileId), metadata: mediaMeta(item) };
      const { error } = await sb.from('user_favorites').upsert(row, { onConflict: 'user_id,media_id' });
      return !error;
    }
    const { error } = await sb
      .from('user_favorites')
      .delete()
      .eq('user_id', userId)
      .eq('media_id', clean(item.id, 64));
    return !error;
  } catch {
    return false;
  }
}

export async function accountSyncHistory(item, entry = {}, profileId = null) {
  const userId = await getUserId();
  if (!userId || !item?.id) return false;
  const sb = await getAuthClient();
  try {
    const row = {
      ...baseRow(userId, item, profileId),
      last_season: Math.max(1, Number(entry.lastSeason) || Number(entry.season) || 1),
      last_episode: Math.max(1, Number(entry.lastEpisode) || Number(entry.episode) || 1),
      watched_episodes: Array.isArray(entry.watchedEpisodes) ? entry.watchedEpisodes.slice(0, 400) : [],
      media_data: { ...mediaMeta(item), ts: Number(entry.ts) || Date.now() },
      last_watched_at: new Date(Number(entry.ts) || Date.now()).toISOString(),
    };
    const { error } = await sb.from('user_watch_history').upsert(row, { onConflict: 'user_id,media_id' });
    return !error;
  } catch {
    return false;
  }
}

export async function accountSyncProgress(id, prog = {}, item = null, profileId = null) {
  const userId = await getUserId();
  if (!userId || !id) return false;
  const mediaId = clean(id, 64);
  const sb = await getAuthClient();
  const resolved = item || { id: mediaId, type: 'movie', title: mediaId };
  try {
    const row = {
      ...baseRow(userId, resolved, profileId),
      media_id: mediaId,
      media_data: mediaMeta(resolved),
      last_season: Math.max(1, Number(prog.season) || 1),
      last_episode: Math.max(1, Number(prog.episode) || 1),
      progress_seconds: Math.max(0, Math.floor(Number(prog.time) || 0)),
      duration_seconds: Math.max(0, Math.floor(Number(prog.duration) || 0)),
      last_watched_at: new Date().toISOString(),
    };
    const { error } = await sb.from('user_watch_history').upsert(row, { onConflict: 'user_id,media_id' });
    return !error;
  } catch {
    return false;
  }
}

export async function accountRemoveHistory(mediaId, profileId = null) {
  const userId = await getUserId();
  if (!userId || !mediaId) return false;
  const sb = await getAuthClient();
  try {
    let q = sb
      .from('user_watch_history')
      .delete()
      .eq('user_id', userId)
      .eq('media_id', clean(mediaId, 64));
    if (profileId) q = q.eq('profile_id', profileId);
    const { error } = await q;
    return !error;
  } catch {
    return false;
  }
}

export async function accountSyncWatchedEpisodes(mediaId, keys = [], item = null, profileId = null) {
  const userId = await getUserId();
  if (!userId || !mediaId) return false;
  const id = clean(mediaId, 64);
  const sb = await getAuthClient();
  const resolved = item || { id, type: 'serial', title: id };
  try {
    const row = {
      ...baseRow(userId, resolved, profileId),
      media_id: id,
      media_data: mediaMeta(resolved),
      watched_episodes: Array.isArray(keys) ? keys.slice(0, 400) : [],
      last_watched_at: new Date().toISOString(),
    };
    const { error } = await sb.from('user_watch_history').upsert(row, { onConflict: 'user_id,media_id' });
    return !error;
  } catch {
    return false;
  }
}

// ---------- Profiles (Netflix-style) ----------

export async function fetchUserProfiles() {
  const userId = await getUserId();
  if (!userId) return [];
  const sb = await getAuthClient();
  try {
    const { data, error } = await sb
      .from('user_profiles')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: true });
    return error ? [] : (data || []);
  } catch {
    return [];
  }
}

export async function createUserProfile({ name, avatar = '🍿', isKids = false, pinHash = '' }) {
  const userId = await getUserId();
  if (!userId) return null;
  const sb = await getAuthClient();
  try {
    const { data, error } = await sb
      .from('user_profiles')
      .insert({
        user_id: userId,
        name: clean(name, 40),
        avatar: clean(avatar, 16) || '🍿',
        is_kids: Boolean(isKids),
        pin_hash: clean(pinHash, 128),
      })
      .select()
      .single();
    return error ? null : data;
  } catch {
    return null;
  }
}

export async function updateUserProfile(id, fields = {}) {
  const userId = await getUserId();
  if (!userId || !id) return false;
  const sb = await getAuthClient();
  const payload = {};
  if (fields.name != null) payload.name = clean(fields.name, 40);
  if (fields.avatar != null) payload.avatar = clean(fields.avatar, 16) || '🍿';
  if (fields.isKids != null) payload.is_kids = Boolean(fields.isKids);
  if (fields.pinHash != null) payload.pin_hash = clean(fields.pinHash, 128);
  try {
    const { error } = await sb
      .from('user_profiles')
      .update(payload)
      .eq('id', id)
      .eq('user_id', userId);
    return !error;
  } catch {
    return false;
  }
}

export async function deleteUserProfile(id) {
  const userId = await getUserId();
  if (!userId || !id) return false;
  const sb = await getAuthClient();
  try {
    const { error } = await sb
      .from('user_profiles')
      .delete()
      .eq('id', id)
      .eq('user_id', userId);
    return !error;
  } catch {
    return false;
  }
}

export async function accountTrackWatchEvent(event = {}) {
  const userId = await getUserId();
  if (!userId) return false;
  const sb = await getAuthClient();
  try {
    const { error } = await sb.from('user_watch_events').insert({
      user_id: userId,
      profile_id: event.profileId || null,
      media_id: clean(event.mediaId, 64),
      media_type: clean(event.mediaType || 'movie', 16),
      season: Number.isFinite(Number(event.season)) ? Math.floor(Number(event.season)) : null,
      episode: Number.isFinite(Number(event.episode)) ? Math.floor(Number(event.episode)) : null,
      event_type: clean(event.eventType || 'progress', 32),
      progress_seconds: Math.max(0, Math.floor(Number(event.progressSeconds) || 0)),
      duration_seconds: Math.max(0, Math.floor(Number(event.durationSeconds) || 0)),
    });
    return !error;
  } catch {
    return false;
  }
}

export async function registerUserDevice({ deviceId, label = '', trusted = false }) {
  const userId = await getUserId();
  const id = clean(deviceId, 64);
  if (!userId || !id) return false;
  const sb = await getAuthClient();
  try {
    const { error } = await sb.from('user_devices').upsert({
      user_id: userId,
      device_id: id,
      label: clean(label, 120),
      trusted: Boolean(trusted),
      last_seen_at: new Date().toISOString(),
    }, { onConflict: 'user_id,device_id' });
    return !error;
  } catch {
    return false;
  }
}

export async function listUserDevices() {
  const userId = await getUserId();
  if (!userId) return [];
  const sb = await getAuthClient();
  try {
    const { data, error } = await sb
      .from('user_devices')
      .select('*')
      .eq('user_id', userId)
      .order('last_seen_at', { ascending: false });
    return error ? [] : (data || []);
  } catch {
    return [];
  }
}

export async function revokeUserDevice(id) {
  const userId = await getUserId();
  if (!userId || !id) return false;
  const sb = await getAuthClient();
  try {
    const { error } = await sb
      .from('user_devices')
      .delete()
      .eq('id', id)
      .eq('user_id', userId);
    return !error;
  } catch {
    return false;
  }
}

export async function pruneWatchEvents(days = 180) {
  const userId = await getUserId();
  if (!userId) return false;
  const sb = await getAuthClient();
  const cutoff = new Date(Date.now() - Math.max(30, days) * 86400000).toISOString();
  try {
    const { error } = await sb
      .from('user_watch_events')
      .delete()
      .eq('user_id', userId)
      .lt('created_at', cutoff);
    return !error;
  } catch {
    return false;
  }
}

// Loads the account snapshot used to hydrate local state after login.
// Returns account profile + all profiles + favorites/history rows (app filters by profile).
export async function loadAccountData() {
  const userId = await getUserId();
  if (!userId) return null;
  const sb = await getAuthClient();
  try {
    const [profileRes, profilesRes, favRes, histRes] = await Promise.all([
      sb.from('profiles').select('*').eq('user_id', userId).maybeSingle(),
      sb.from('user_profiles').select('*').eq('user_id', userId).order('created_at', { ascending: true }),
      sb.from('user_favorites').select('*').eq('user_id', userId).order('created_at', { ascending: false }),
      sb.from('user_watch_history').select('*').eq('user_id', userId).order('last_watched_at', { ascending: false }),
    ]);
    return {
      profile: profileRes.data || null,
      profiles: Array.isArray(profilesRes.data) ? profilesRes.data : [],
      favorites: Array.isArray(favRes.data) ? favRes.data : [],
      history: Array.isArray(histRes.data) ? histRes.data : [],
    };
  } catch {
    return null;
  }
}

// PelisStart account sync: persists favorites/history/progress/watched episodes
// to the logged-in user's Supabase tables (RLS enforced by auth.uid()).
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

function baseRow(userId, item) {
  const snap = itemSnapshot(item);
  return {
    user_id: userId,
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

export async function accountSyncFavorite(item, isFavorite) {
  const userId = await getUserId();
  if (!userId || !item?.id) return false;
  const sb = await getAuthClient();
  try {
    if (isFavorite) {
      const row = { ...baseRow(userId, item), metadata: mediaMeta(item) };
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

export async function accountSyncHistory(item, entry = {}) {
  const userId = await getUserId();
  if (!userId || !item?.id) return false;
  const sb = await getAuthClient();
  try {
    const row = {
      ...baseRow(userId, item),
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

export async function accountSyncProgress(id, prog = {}, item = null) {
  const userId = await getUserId();
  if (!userId || !id) return false;
  const mediaId = clean(id, 64);
  const sb = await getAuthClient();
  const resolved = item || { id: mediaId, type: 'movie', title: mediaId };
  try {
    const row = {
      ...baseRow(userId, resolved),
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

export async function accountSyncWatchedEpisodes(mediaId, keys = [], item = null) {
  const userId = await getUserId();
  if (!userId || !mediaId) return false;
  const id = clean(mediaId, 64);
  const sb = await getAuthClient();
  const resolved = item || { id, type: 'serial', title: id };
  try {
    const row = {
      ...baseRow(userId, resolved),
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

// Loads the account snapshot used to hydrate local state after login.
export async function loadAccountData() {
  const userId = await getUserId();
  if (!userId) return null;
  const sb = await getAuthClient();
  try {
    const [profileRes, favRes, histRes] = await Promise.all([
      sb.from('profiles').select('*').eq('user_id', userId).maybeSingle(),
      sb.from('user_favorites').select('*').eq('user_id', userId).order('created_at', { ascending: false }),
      sb.from('user_watch_history').select('*').eq('user_id', userId).order('last_watched_at', { ascending: false }),
    ]);
    return {
      profile: profileRes.data || null,
      favorites: Array.isArray(favRes.data) ? favRes.data : [],
      history: Array.isArray(histRes.data) ? histRes.data : [],
    };
  } catch {
    return null;
  }
}

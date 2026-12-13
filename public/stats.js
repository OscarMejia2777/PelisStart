import { getAuthSession } from './auth.js';

// PelisStart usage stats: page views, searches, media views, provider picks and plays.
// Writes directly to Supabase PostgREST. Guests use the publishable key + session_id;
// logged-in users send their access token so events are attributed via user_id.

const SESSION_KEY = 'pelisstart_stats_sid_v1';
const GEO_KEY = 'pelisstart_geo_v1';
const GEO_TTL_MS = 30 * 86400000;
const DEDUPE_MS = 60 * 1000;

let supaConfig = null; // { url, publishableKey }
let initPromise = null;
let sessionId = '';
const lastSentAt = new Map();
let lastPlayLoggedKey = '';
let lastPlayLoggedAt = 0;

function sanitizeText(val, maxLen = 240) {
  return String(val ?? '').trim().slice(0, maxLen);
}

function getSessionId() {
  if (sessionId) return sessionId;
  try {
    sessionId = localStorage.getItem(SESSION_KEY) || '';
    if (!sessionId) {
      sessionId = (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`).slice(0, 64);
      localStorage.setItem(SESSION_KEY, sessionId);
    }
  } catch {
    sessionId = `anon-${Date.now()}`;
  }
  return sessionId;
}

async function ensureConfig() {
  if (supaConfig) return supaConfig;
  if (!initPromise) {
    initPromise = (async () => {
      try {
        const res = await fetch('/api/supabase-config');
        const cfg = await res.json();
        if (cfg?.enabled && cfg?.url && cfg?.publishableKey) {
          supaConfig = { url: cfg.url.replace(/\/+$/, ''), publishableKey: cfg.publishableKey };
        }
      } catch {
        supaConfig = null;
      }
      return supaConfig;
    })();
  }
  return initPromise;
}

async function restInsert(table, row, session = null) {
  const cfg = await ensureConfig();
  if (!cfg) return false;
  const token = session?.access_token || cfg.publishableKey;
  try {
    const res = await fetch(`${cfg.url}/rest/v1/${table}`, {
      method: 'POST',
      headers: {
        apikey: cfg.publishableKey,
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
      },
      body: JSON.stringify(row),
      keepalive: true,
    });
    return res.ok;
  } catch {
    return false;
  }
}

function normalizeMediaType(type) {
  return String(type || '').toLowerCase() === 'serial' ? 'serial' : 'movie';
}

// Anonymous device fingerprint: no login, just what the browser reports.
let deviceInfo = null;
function getDeviceInfo() {
  if (deviceInfo) return deviceInfo;
  try {
    const ua = navigator.userAgent || '';
    let browser = 'Otro';
    let os = 'Otro';
    if (/Edg\//.test(ua)) browser = 'Edge';
    else if (/OPR\/|Opera/.test(ua)) browser = 'Opera';
    else if (/Chrome\//.test(ua) && !/Chromium|Edg/.test(ua)) browser = 'Chrome';
    else if (/Firefox\//.test(ua)) browser = 'Firefox';
    else if (/Safari\//.test(ua)) browser = 'Safari';

    if (/Windows/.test(ua)) os = 'Windows';
    else if (/Android/.test(ua)) os = 'Android';
    else if (/iPhone|iPad|iPod/.test(ua)) os = 'iOS';
    else if (/Mac OS X|Macintosh/.test(ua)) os = 'macOS';
    else if (/Linux/.test(ua)) os = 'Linux';

    const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
    const w = Math.max(screen.width || 0, screen.height || 0);
    const h = Math.min(screen.width || 0, screen.height || 0);
    const deviceType = coarse ? (h < 600 ? 'movil' : 'tablet') : 'desktop';

    deviceInfo = {
      device_type: deviceType,
      browser: sanitizeText(browser, 32),
      os: sanitizeText(os, 32),
      screen: `${w}x${h}`.slice(0, 24),
      lang: sanitizeText(navigator.language || '', 16),
      tz: sanitizeText((Intl.DateTimeFormat().resolvedOptions().timeZone || ''), 48),
    };
  } catch {
    deviceInfo = { device_type: '', browser: '', os: '', screen: '', lang: '', tz: '' };
  }
  return deviceInfo;
}

// Anonymous geo-IP lookup (ipwho.is, free, no key). Cached 30 days per browser.
let geoPromise = null;
function getGeoInfo() {
  if (!geoPromise) {
    geoPromise = (async () => {
      const empty = { country_code: '', country: '', region: '', city: '' };
      try {
        const cached = JSON.parse(localStorage.getItem(GEO_KEY) || 'null');
        if (cached?.ts && Date.now() - cached.ts < GEO_TTL_MS && cached.country_code) {
          return {
            country_code: cached.country_code,
            country: cached.country || '',
            region: cached.region || '',
            city: cached.city || '',
          };
        }
      } catch { /* ignore */ }

      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 4000);
      try {
        const res = await fetch('https://ipwho.is/', { signal: ctrl.signal });
        const data = await res.json();
        if (data?.success && data.country_code) {
          const geo = {
            country_code: sanitizeText(data.country_code, 4).toUpperCase(),
            country: sanitizeText(data.country || '', 80),
            region: sanitizeText(data.region || data.state || '', 80),
            city: sanitizeText(data.city || '', 80),
          };
          try {
            localStorage.setItem(GEO_KEY, JSON.stringify({ ...geo, ts: Date.now() }));
          } catch { /* ignore */ }
          return geo;
        }
      } catch { /* offline or blocked */ }
      finally {
        clearTimeout(timer);
      }
      return empty;
    })();
  }
  return geoPromise;
}

function mediaFields(item) {
  return {
    media_id: sanitizeText(item?.id, 64),
    media_type: normalizeMediaType(item?.type),
    title: sanitizeText(item?.title || item?.id || '', 240),
    provider: sanitizeText(item?._provider || '', 64),
  };
}

export function isStatsEnabled() {
  return Boolean(supaConfig);
}

// Fire-and-forget event tracking with light dedupe (same type+key once per minute).
// Pass a custom dedupeKey for periodic events (e.g. heartbeats) that must repeat.
export function trackEvent(eventType, fields = {}, dedupeKey = null) {
  const key = dedupeKey || `${eventType}:${fields.query || fields.media_id || fields.provider || fields.section || ''}`;
  const now = Date.now();
  if (lastSentAt.get(key) && now - lastSentAt.get(key) < DEDUPE_MS) return;
  lastSentAt.set(key, now);
  if (lastSentAt.size > 300) lastSentAt.clear();

  (async () => {
    const geo = await getGeoInfo();
    const session = await getAuthSession().catch(() => null);
    restInsert('web_events', {
      session_id: getSessionId(),
      user_id: session?.user?.id || null,
      event_type: eventType,
      ...getDeviceInfo(),
      ...geo,
      media_id: sanitizeText(fields.media_id, 64),
      media_type: sanitizeText(fields.media_type, 16),
      title: sanitizeText(fields.title, 240),
      query: sanitizeText(fields.query, 120),
      provider: sanitizeText(fields.provider, 64),
      section: sanitizeText(fields.section, 32),
      referrer: sanitizeText(fields.referrer, 120),
      meta: fields.meta && typeof fields.meta === 'object' ? fields.meta : {},
    }, session);
  })();
}

function referrerDomain() {
  try {
    if (!document.referrer) return '';
    const host = new URL(document.referrer).hostname.replace(/^www\./, '');
    return host === location.hostname ? '' : sanitizeText(host, 120);
  } catch {
    return '';
  }
}

export function trackPageView() {
  trackEvent('page_view', {
    referrer: referrerDomain(),
    meta: { referrer: sanitizeText(document.referrer, 300), path: sanitizeText(location.pathname, 120) },
  });
}

export function trackSectionView(section) {
  trackEvent('section_view', { section: sanitizeText(section, 32) });
}

export function trackSearch(query) {
  const q = sanitizeText(query, 120);
  if (q.length < 2) return;
  trackEvent('search', { query: q });
}

export function trackMediaView(item) {
  if (!item?.id) return;
  trackEvent('media_view', mediaFields(item));
}

export function trackProviderSelect(provider, item = null) {
  const p = sanitizeText(provider, 64);
  if (!p) return;
  trackEvent('provider_select', { ...mediaFields(item || {}), provider: p });
}

// Records a play both in media_play_events (powers the public "Top" ranking)
// and in web_events (provider usage stats). Returns true when the play was logged.
export async function recordPlayEvent(item, episodeKey = '', provider = '') {
  if (!item?.id || !item?.title) return false;
  const dedupeKey = `${item.id}:${episodeKey}`;
  const now = Date.now();
  if (dedupeKey === lastPlayLoggedKey && now - lastPlayLoggedAt < 90 * 1000) {
    return false;
  }
  lastPlayLoggedKey = dedupeKey;
  lastPlayLoggedAt = now;

  const cfg = await ensureConfig();
  if (!cfg) return false;
  const session = await getAuthSession().catch(() => null);

  const providerClean = sanitizeText(provider, 64);
  const ok = await restInsert('media_play_events', {
    user_id: session?.user?.id || null,
    media_id: sanitizeText(item.id, 64),
    media_type: normalizeMediaType(item.type),
    title: sanitizeText(item.title, 240),
    poster: sanitizeText(item.poster || '', 500),
    backdrop: sanitizeText(item.backdrop || '', 500),
    year: sanitizeText(item.year || '', 16),
    rating: sanitizeText(item.rating || '', 16),
    duration: sanitizeText(item.duration || '', 32),
    provider: providerClean,
    metadata: {
      categories: Array.isArray(item.categories) ? item.categories.slice(0, 8) : [],
      synopsis: sanitizeText(item.synopsis || '', 600),
      tmdbId: sanitizeText(item.tmdbId || '', 32),
      trailerYt: sanitizeText(item.trailerYt || '', 32),
      source: sanitizeText(item.source || '', 64),
      sources: item.sources || null,
      episode: sanitizeText(episodeKey, 32),
    },
  }, session);

  if (ok) {
    trackEvent('play', { ...mediaFields({ ...item, _provider: providerClean }), meta: { episode: sanitizeText(episodeKey, 32) } });
  }
  return ok;
}

export async function fetchTopPlayed(limit = 18) {
  try {
    const res = await fetch(`/api/top-played?limit=${limit}`);
    const data = await res.json();
    if (res.ok && Array.isArray(data?.items)) {
      return data.items;
    }
  } catch {
    // ignore
  }

  // Fallback: read the public aggregate table directly.
  const cfg = await ensureConfig();
  if (!cfg) return [];
  try {
    const url =
      `${cfg.url}/rest/v1/media_play_stats` +
      `?select=media_id,media_type,title,poster,backdrop,year,rating,duration,metadata,total_plays,last_played_at` +
      `&order=total_plays.desc,last_played_at.desc&limit=${limit}`;
    const res = await fetch(url, {
      headers: { apikey: cfg.publishableKey, Authorization: `Bearer ${cfg.publishableKey}` },
    });
    const rows = await res.json();
    if (!Array.isArray(rows)) return [];
    return rows.map((row) => ({
      id: row.media_id,
      type: row.media_type === 'serial' ? 'serial' : 'movie',
      title: row.title,
      poster: row.poster || '',
      backdrop: row.backdrop || '',
      year: row.year || '',
      rating: row.rating || '',
      duration: row.duration || '',
      totalPlays: Number(row.total_plays) || 1,
      lastPlayedAt: row.last_played_at || '',
      categories: Array.isArray(row.metadata?.categories) ? row.metadata.categories : [],
      synopsis: row.metadata?.synopsis || '',
      tmdbId: row.metadata?.tmdbId || '',
      source: row.metadata?.source || 'PelisStart Top',
      sources: row.metadata?.sources || null,
    }));
  } catch {
    return [];
  }
}

export async function initStats() {
  await ensureConfig();
  trackPageView();
}

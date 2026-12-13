// PelisStart Superadmin: Supabase Auth (email+password) + stats dashboard queries.
// Access is gated by public.admin_users via RLS (private.is_admin()).

const SUPABASE_ESM_URL = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

let supabase = null;
let supaConfig = null;
let initPromise = null;
let currentUser = null;
let isAdminFlag = false;

async function ensureClient() {
  if (supabase) return supabase;
  if (!initPromise) {
    initPromise = (async () => {
      try {
        const res = await fetch('/api/supabase-config');
        const cfg = await res.json();
        if (!cfg?.enabled || !cfg?.url || !cfg?.publishableKey) return null;
        supaConfig = { url: cfg.url, publishableKey: cfg.publishableKey };
        const mod = await import(SUPABASE_ESM_URL);
        const createClient = mod.createClient || mod.default?.createClient;
        if (typeof createClient !== 'function') return null;
        supabase = createClient(cfg.url, cfg.publishableKey, {
          auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
        });
      } catch {
        supabase = null;
      }
      return supabase;
    })();
  }
  return initPromise;
}

export async function initAdminAuth(onChange) {
  const client = await ensureClient();
  if (!client) return { enabled: false, admin: false, user: null };

  const { data } = await client.auth.getSession();
  currentUser = data?.session?.user || null;

  client.auth.onAuthStateChange(async (_event, session) => {
    currentUser = session?.user || null;
    isAdminFlag = currentUser ? await checkIsAdmin() : false;
    if (typeof onChange === 'function') onChange({ user: currentUser, admin: isAdminFlag });
  });

  isAdminFlag = currentUser ? await checkIsAdmin() : false;
  return { enabled: true, admin: isAdminFlag, user: currentUser };
}

async function checkIsAdmin() {
  if (!supabase || !currentUser) return false;
  try {
    const { data, error } = await supabase
      .from('admin_users')
      .select('user_id')
      .eq('user_id', currentUser.id)
      .maybeSingle();
    return !error && Boolean(data);
  } catch {
    return false;
  }
}

export function getAdminState() {
  return { user: currentUser, admin: isAdminFlag };
}

export async function adminSignIn(email, password) {
  const client = await ensureClient();
  if (!client) throw new Error('Supabase no está configurado.');
  const { data, error } = await client.auth.signInWithPassword({
    email: String(email || '').trim().toLowerCase(),
    password: String(password || ''),
  });
  if (error) throw error;
  currentUser = data?.user || null;
  isAdminFlag = await checkIsAdmin();
  if (!isAdminFlag) {
    await client.auth.signOut();
    currentUser = null;
    throw new Error('Esta cuenta no tiene acceso de administrador.');
  }
  return { user: currentUser };
}

export async function adminSignOut() {
  if (!supabase) return;
  await supabase.auth.signOut();
  currentUser = null;
  isAdminFlag = false;
}

/* ==================== Dashboard queries (all RLS-gated) ==================== */

async function requireAdmin() {
  const client = await ensureClient();
  if (!client || !isAdminFlag) throw new Error('Sesión de administrador requerida.');
  return client;
}

export async function adminGetOverview() {
  const sb = await requireAdmin();
  const today = new Date().toISOString().slice(0, 10);
  const [eventsCount, stats, audienceStats, plays] = await Promise.all([
    sb.from('web_events').select('*', { count: 'exact', head: true }),
    sb.from('web_stats').select('stat_key,event_type,label,count,last_seen_at').order('count', { ascending: false }).limit(500),
    sb.from('web_stats')
      .select('stat_key,event_type,label,count,last_seen_at')
      .or('stat_key.like.device:*,stat_key.like.browser:*,stat_key.like.os:*,stat_key.like.lang:*,stat_key.like.country:*,stat_key.like.city:*,stat_key.like.hour:*,stat_key.like.referrer:*,stat_key.like.watch:*,stat_key.like.search_empty:*,stat_key.like.card_click:*,stat_key.like.provider_error:*,stat_key.like.provider_use:*')
      .order('count', { ascending: false })
      .limit(200),
    sb.from('media_play_stats').select('media_id,title,total_plays,last_played_at').order('total_plays', { ascending: false }).limit(10),
  ]);
  const statRows = [
    ...(Array.isArray(stats.data) ? stats.data : []),
    ...(Array.isArray(audienceStats.data) ? audienceStats.data : []),
  ];
  const todayRow = statRows.find((s) => s.stat_key === `page_view:${today}`);
  return {
    totalEvents: eventsCount.count ?? 0,
    stats: statRows,
    todayVisits: Number(todayRow?.count) || 0,
    topPlays: Array.isArray(plays.data) ? plays.data : [],
  };
}

export async function adminListEvents({ eventType = '', limit = 100, days = 0 } = {}) {
  const sb = await requireAdmin();
  let q = sb
    .from('web_events')
    .select('id,session_id,event_type,media_id,media_type,title,query,provider,section,device_type,browser,os,screen,lang,tz,country_code,country,region,city,referrer,meta,created_at')
    .order('created_at', { ascending: false })
    .limit(Math.min(500, Math.max(1, limit)));
  if (eventType) q = q.eq('event_type', eventType);
  if (days > 0) {
    const since = new Date(Date.now() - days * 86400000).toISOString();
    q = q.gte('created_at', since);
  }
  const { data, error } = await q;
  if (error) throw error;
  return Array.isArray(data) ? data : [];
}

export async function adminPurgeEvents({ days = 0, all = false } = {}) {
  const sb = await requireAdmin();
  let q = sb.from('web_events').delete();
  if (!all && days > 0) {
    const since = new Date(Date.now() - days * 86400000).toISOString();
    q = q.lt('created_at', since);
  }
  const { error } = await q;
  if (error) throw error;
  return true;
}

function dayKey(iso) {
  return new Date(iso).toISOString().slice(0, 10);
}

// Real usage signal: events + DISTINCT anonymous sessions since local midnight.
export async function adminGetTodayActivity() {
  const sb = await requireAdmin();
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const { data, error } = await sb
    .from('web_events')
    .select('session_id,event_type')
    .gte('created_at', start.toISOString())
    .limit(1000);
  if (error) throw error;
  const rows = Array.isArray(data) ? data : [];
  const sessions = new Set();
  let plays = 0;
  let views = 0;
  let searches = 0;
  for (const r of rows) {
    if (r.session_id) sessions.add(r.session_id);
    if (r.event_type === 'play') plays += 1;
    else if (r.event_type === 'media_view') views += 1;
    else if (r.event_type === 'search') searches += 1;
  }
  return { events: rows.length, sessions: sessions.size, plays, views, searches };
}

// Distinct anonymous sessions (approx. unique visitors) over the last N days.
export async function adminGetUniqueSessions(days = 7) {
  const sb = await requireAdmin();
  const since = new Date(Date.now() - days * 86400000);
  since.setHours(0, 0, 0, 0);
  const { data, error } = await sb
    .from('web_events')
    .select('session_id')
    .gte('created_at', since.toISOString())
    .limit(2000);
  if (error) throw error;
  const sessions = new Set();
  for (const r of Array.isArray(data) ? data : []) {
    if (r.session_id) sessions.add(r.session_id);
  }
  return sessions.size;
}

// Per-day breakdown for the last N days: visits, plays and unique sessions.
export async function adminGetWeeklyActivity(days = 7) {
  const sb = await requireAdmin();
  const since = new Date(Date.now() - days * 86400000);
  since.setHours(0, 0, 0, 0);
  const { data, error } = await sb
    .from('web_events')
    .select('session_id,event_type,created_at')
    .gte('created_at', since.toISOString())
    .order('created_at', { ascending: true })
    .limit(2000);
  if (error) throw error;

  const byDay = new Map();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86400000);
    byDay.set(d.toISOString().slice(0, 10), { date: d.toISOString().slice(0, 10), visits: 0, plays: 0, sessions: new Set() });
  }
  for (const r of Array.isArray(data) ? data : []) {
    const key = dayKey(r.created_at);
    const bucket = byDay.get(key);
    if (!bucket) continue;
    if (r.session_id) bucket.sessions.add(r.session_id);
    if (r.event_type === 'page_view') bucket.visits += 1;
    else if (r.event_type === 'play') bucket.plays += 1;
  }
  return Array.from(byDay.values()).map((b) => ({
    date: b.date,
    visits: b.visits,
    plays: b.plays,
    sessions: b.sessions.size,
  }));
}

// Deep stats for one title: plays, views, unique sessions, first/last seen, per-day plays.
export async function adminGetTitleStats(mediaId) {
  const sb = await requireAdmin();
  const cleanId = String(mediaId || '').trim().slice(0, 64);
  if (!cleanId) throw new Error('media_id requerido');

  const [eventsRes, statRes] = await Promise.all([
    sb
      .from('web_events')
      .select('session_id,event_type,created_at')
      .eq('media_id', cleanId)
      .in('event_type', ['media_view', 'play', 'play_heartbeat', 'card_click'])
      .order('created_at', { ascending: false })
      .limit(1000),
    sb.from('media_play_stats').select('*').eq('media_id', cleanId).maybeSingle(),
  ]);
  if (eventsRes.error) throw eventsRes.error;

  const events = Array.isArray(eventsRes.data) ? eventsRes.data : [];
  const sessions = new Set();
  const playsByDay = new Map();
  let views = 0;
  let plays = 0;
  let heartbeats = 0;
  let clicks = 0;
  let firstSeen = null;
  let lastSeen = null;
  for (const ev of events) {
    if (ev.session_id) sessions.add(ev.session_id);
    if (ev.event_type === 'media_view') views += 1;
    if (ev.event_type === 'card_click') clicks += 1;
    if (ev.event_type === 'play_heartbeat') heartbeats += 1;
    if (ev.event_type === 'play') {
      plays += 1;
      const k = dayKey(ev.created_at);
      playsByDay.set(k, (playsByDay.get(k) || 0) + 1);
    }
    const t = ev.created_at;
    if (t && (!firstSeen || t < firstSeen)) firstSeen = t;
    if (t && (!lastSeen || t > lastSeen)) lastSeen = t;
  }

  return {
    mediaId: cleanId,
    title: statRes.data?.title || '',
    poster: statRes.data?.poster || '',
    year: statRes.data?.year || '',
    rating: statRes.data?.rating || '',
    totalPlaysStat: Number(statRes.data?.total_plays) || 0,
    lastPlayedAt: statRes.data?.last_played_at || lastSeen || '',
    views,
    plays,
    clicks,
    heartbeats,
    watchMinutes: Math.round((heartbeats * 30) / 60),
    uniqueSessions: sessions.size,
    firstSeen: firstSeen || '',
    playsByDay: Array.from(playsByDay.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([date, count]) => ({ date, count })),
  };
}

// Session depth & bounce rate over the last N days.
export async function adminGetSessionInsights(days = 7) {
  const sb = await requireAdmin();
  const since = new Date(Date.now() - days * 86400000);
  since.setHours(0, 0, 0, 0);
  const { data, error } = await sb
    .from('web_events')
    .select('session_id,event_type')
    .gte('created_at', since.toISOString())
    .limit(2000);
  if (error) throw error;

  const perSession = new Map();
  for (const r of Array.isArray(data) ? data : []) {
    if (!r.session_id) continue;
    const s = perSession.get(r.session_id) || { events: 0, pageViews: 0 };
    s.events += 1;
    if (r.event_type === 'page_view') s.pageViews += 1;
    perSession.set(r.session_id, s);
  }
  const sessions = perSession.size;
  if (!sessions) return { sessions: 0, bounceRate: 0, avgEvents: 0, avgPageViews: 0 };
  let bounced = 0;
  let totalEvents = 0;
  let totalPageViews = 0;
  for (const s of perSession.values()) {
    totalEvents += s.events;
    totalPageViews += s.pageViews;
    if (s.events <= 1) bounced += 1;
  }
  return {
    sessions,
    bounceRate: Math.round((bounced / sessions) * 100),
    avgEvents: Math.round((totalEvents / sessions) * 10) / 10,
    avgPageViews: Math.round((totalPageViews / sessions) * 10) / 10,
  };
}

// Last 7 days vs previous 7 days comparison.
export async function adminGetPeriodComparison() {
  const sb = await requireAdmin();
  const now = Date.now();
  const d7 = new Date(now - 7 * 86400000).toISOString();
  const d14 = new Date(now - 14 * 86400000).toISOString();
  const [cur, prev] = await Promise.all([
    sb.from('web_events').select('session_id', { count: 'exact', head: true }).gte('created_at', d7),
    sb.from('web_events').select('session_id', { count: 'exact', head: true }).gte('created_at', d14).lt('created_at', d7),
  ]);
  const curCount = cur.count ?? 0;
  const prevCount = prev.count ?? 0;
  const delta = prevCount > 0 ? Math.round(((curCount - prevCount) / prevCount) * 100) : null;
  return { current: curCount, previous: prevCount, deltaPct: delta };
}

export async function adminPurgeStats() {
  const sb = await requireAdmin();
  const results = await Promise.all([
    sb.from('web_stats').delete().neq('stat_key', ''),
    sb.from('media_play_stats').delete().neq('media_id', ''),
  ]);
  for (const r of results) {
    if (r.error) throw r.error;
  }
}

/* ==================== Account approval requests ==================== */

export async function adminListPendingUsers() {
  const sb = await requireAdmin();
  const { data, error } = await sb.rpc('admin_list_pending_users');
  if (error) throw error;
  return Array.isArray(data) ? data : [];
}

export async function adminSetUserApproved(userId, approved) {
  const sb = await requireAdmin();
  const { error } = await sb.rpc('admin_set_user_approved', {
    p_user_id: userId,
    p_approved: Boolean(approved),
  });
  if (error) throw error;
  return true;
}

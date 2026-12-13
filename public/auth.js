// PelisStart user auth: Supabase Auth (email + password) for regular accounts.
// Separate from admin.js (which gates the stats panel). Guests keep browsing
// anonymously; a session enables account sync for favorites/history/progress.

const SUPABASE_ESM_URL = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

let supabase = null;
let initPromise = null;
let authState = { user: null, session: null, ready: false };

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
          auth: {
            persistSession: true,
            autoRefreshToken: true,
            detectSessionInUrl: true,
          },
        });
      } catch {
        supabase = null;
      }
      return supabase;
    })();
  }
  return initPromise;
}

export async function getAuthClient() {
  return ensureClient();
}

export async function getAuthSession() {
  const sb = await ensureClient();
  if (!sb) return null;
  try {
    const { data } = await sb.auth.getSession();
    return data?.session || null;
  } catch {
    return null;
  }
}

export async function getAuthUser() {
  const session = await getAuthSession();
  return session?.user || null;
}

export function getAuthState() {
  return authState;
}

// Initializes auth, restores any persisted session and wires onAuthStateChange.
// The callback receives { event, user, session }.
export async function initAuth(onAuthChange) {
  const sb = await ensureClient();
  if (!sb) {
    authState = { user: null, session: null, ready: true };
    return { enabled: false, user: null, session: null };
  }

  try {
    const { data } = await sb.auth.getSession();
    authState = {
      user: data?.session?.user || null,
      session: data?.session || null,
      ready: true,
    };
  } catch {
    authState = { user: null, session: null, ready: true };
  }

  sb.auth.onAuthStateChange((event, session) => {
    authState = {
      user: session?.user || null,
      session: session || null,
      ready: true,
    };
    if (typeof onAuthChange === 'function') {
      try {
        onAuthChange({ event, user: authState.user, session: authState.session });
      } catch {
        // Listener errors must not break auth state updates.
      }
    }
  });

  // Emit the restored session once so callers can hydrate UI immediately.
  if (typeof onAuthChange === 'function') {
    try {
      onAuthChange({ event: 'INITIAL_SESSION', user: authState.user, session: authState.session });
    } catch {
      // ignore
    }
  }

  return { enabled: true, user: authState.user, session: authState.session };
}

export async function signUp({ email, password, displayName = '', username = '' }) {
  const sb = await ensureClient();
  if (!sb) throw new Error('Supabase no está configurado.');
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (!cleanEmail || !password) throw new Error('Correo y contraseña son obligatorios.');
  const { data, error } = await sb.auth.signUp({
    email: cleanEmail,
    password: String(password),
    options: {
      data: {
        display_name: String(displayName || '').trim().slice(0, 80),
        username: String(username || '').trim().slice(0, 32),
      },
      emailRedirectTo: window.location.origin,
    },
  });
  if (error) throw error;
  const needsConfirmation = !data?.session;
  return { user: data?.user || null, session: data?.session || null, needsConfirmation };
}

export async function signIn({ email, password }) {
  const sb = await ensureClient();
  if (!sb) throw new Error('Supabase no está configurado.');
  const { data, error } = await sb.auth.signInWithPassword({
    email: String(email || '').trim().toLowerCase(),
    password: String(password || ''),
  });
  if (error) throw error;
  return { user: data?.user || null, session: data?.session || null };
}

export async function signOut() {
  const sb = await ensureClient();
  try {
    if (sb) await sb.auth.signOut();
  } finally {
    authState = { user: null, session: null, ready: true };
  }
}

import AsyncStorage from '@react-native-async-storage/async-storage';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { api } from '../api/client';
import { ADVENT_CALENDAR, CATALOG } from '../data/catalog';
import type {
  AdventEntry,
  ApiIntegrations,
  DiscoverKind,
  HistoryEntry,
  MediaItem,
  ModalState,
  ProgressEntry,
  Provider,
  Section,
  SortMode,
} from '../types';
import { isCatalogItem, normalizeText, parseDirectIdInput } from '../utils';

const STORAGE_KEYS = {
  favorites: 'pelisstart_favorites_v1',
  history: 'pelisstart_history_v1',
  progress: 'pelisstart_progress_v1',
  watchedEps: 'pelisstart_watched_eps_v1',
  lang: 'pelisstart_lang_v1',
  source: 'pelisstart_source_v1',
  provider: 'pelisstart_provider_v1',
  advent: 'pelisstart_advent_v1',
};

async function loadJson<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function saveJson(key: string, value: unknown) {
  AsyncStorage.setItem(key, JSON.stringify(value)).catch(() => {});
}

export function buildEmbedUrl(modal: ModalState): string {
  const { item, mode, embedApi, lang, season, episode, episodeSelected, provider, tmdbId, trailerYt } = modal;
  if (!item) return '';

  if (mode === 'trailer' && trailerYt) {
    return `https://www.youtube.com/embed/${encodeURIComponent(trailerYt)}?autoplay=1&rel=0`;
  }

  const isSeries = item.type === 'serial';
  const s = Math.max(1, Number(season) || 1);
  const e = Math.max(1, Number(episode) || 1);
  const imdbOrId = item.imdbId || item.id;

  if (mode === 'download' && !isSeries && embedApi === 'playlatinsrc') {
    return `https://playlatinsrc.co/embed/download/${item.id}`;
  }

  if (embedApi === 'embed69') {
    const epPad = String(e).padStart(2, '0');
    return isSeries
      ? `https://embed69.org/f/${encodeURIComponent(imdbOrId)}-${s}x${epPad}`
      : `https://embed69.org/f/${encodeURIComponent(imdbOrId)}`;
  }

  if (embedApi === 'bingeapi') {
    return isSeries
      ? `https://bingeapi.st/embed/tv/${encodeURIComponent(imdbOrId)}/${s}/${e}?color=e50914`
      : `https://bingeapi.st/embed/movie/${encodeURIComponent(imdbOrId)}?color=e50914`;
  }

  if (embedApi === 'embedmaster') {
    return isSeries
      ? `https://embedmaster.link/tv/${encodeURIComponent(imdbOrId)}/${s}/${e}?autoplay=on`
      : `https://embedmaster.link/movie/${encodeURIComponent(imdbOrId)}?autoplay=on`;
  }

  if (embedApi === 'vidsrc') {
    return isSeries
      ? `https://vidsrc.sh/embed/tv/${encodeURIComponent(imdbOrId)}/${s}/${e}`
      : `https://vidsrc.sh/embed/movie/${encodeURIComponent(imdbOrId)}`;
  }

  if (embedApi === 'vidfast') {
    return isSeries
      ? `https://player.vidfast.vc/tv/${encodeURIComponent(imdbOrId)}/${s}/${e}?autoPlay=true`
      : `https://player.vidfast.vc/movie/${encodeURIComponent(imdbOrId)}?autoPlay=true`;
  }

  if (embedApi === 'vidcore') {
    return isSeries
      ? `https://vidcore.io/tv/${encodeURIComponent(imdbOrId)}/${s}/${e}`
      : `https://vidcore.io/movie/${encodeURIComponent(imdbOrId)}`;
  }

  if (embedApi === 'vidlink') {
    const vidTmdb = tmdbId || item.tmdbId || '';
    if (!vidTmdb) return '';
    return isSeries
      ? `https://vidlink.pro/tv/${encodeURIComponent(vidTmdb)}/${s}/${e}`
      : `https://vidlink.pro/movie/${encodeURIComponent(vidTmdb)}`;
  }

  if (embedApi === '2embed') {
    return isSeries
      ? `https://www.2embed.cc/embedtv/${encodeURIComponent(imdbOrId)}&s=${s}&e=${e}`
      : `https://www.2embed.cc/embed/${encodeURIComponent(imdbOrId)}`;
  }

  const params = new URLSearchParams();
  if (lang) params.set('lang', lang);

  if (provider || (isSeries && episodeSelected)) {
    params.set('color', '#e50914');
    if (provider) params.set('lastserver', provider);
    const base = isSeries
      ? `https://playlatinsrc.co/custom/serial/${item.id}/${s}/${e}`
      : `https://playlatinsrc.co/custom/movie/${item.id}`;
    const qs = params.toString();
    return qs ? `${base}?${qs}` : base;
  }

  const base = isSeries
    ? `https://playlatinsrc.co/serial/${item.id}`
    : `https://playlatinsrc.co/movie/${item.id}`;
  const qs = params.toString();
  return qs ? `${base}?${qs}` : base;
}

export interface Toast {
  id: number;
  message: string;
}

export interface AppState {
  hydrated: boolean;
  section: Section;
  category: string;
  sort: SortMode;
  discoverKind: DiscoverKind;
  searchQuery: string;
  defaultLang: string;
  sourceFilter: string;
  defaultProvider: string;
  favorites: Set<string>;
  history: HistoryEntry[];
  progress: Record<string, ProgressEntry>;
  watchedEpisodes: Record<string, string[]>;
  openedAdventDays: Set<number>;
  topPlayedItems: MediaItem[];
  customItemsById: Map<string, MediaItem>;
  discoverItems: MediaItem[];
  discoverSources: string[];
  discoverSearchOnly: boolean;
  isLoadingDiscover: boolean;
  page: number;
  totalPages: number;
  remoteResults: MediaItem[];
  remoteSources: string[];
  isSearchingRemote: boolean;
  providers: Provider[];
  apiStatus: ApiIntegrations | null;
  heroIndex: number;
  modal: ModalState;
  menuOpen: boolean;
  adventOpen: boolean;
  apiModalOpen: boolean;
  finale: { visible: boolean; entry: AdventEntry | null; allCompleted: boolean };
  toast: Toast | null;
}

const initialModal: ModalState = {
  item: null,
  mode: 'standard',
  embedApi: 'playlatinsrc',
  lang: 'latino',
  season: 1,
  episode: 1,
  episodeSelected: false,
  provider: '',
  tmdbId: '',
  trailerYt: '',
  episodesData: null,
  activeSeason: 1,
  meta: null,
};

const initialState: AppState = {
  hydrated: false,
  section: 'all',
  category: 'Todas',
  sort: 'featured',
  discoverKind: 'trending',
  searchQuery: '',
  defaultLang: 'latino',
  sourceFilter: 'all',
  defaultProvider: '',
  favorites: new Set(),
  history: [],
  progress: {},
  watchedEpisodes: {},
  openedAdventDays: new Set(),
  topPlayedItems: [],
  customItemsById: new Map(),
  discoverItems: [],
  discoverSources: [],
  discoverSearchOnly: false,
  isLoadingDiscover: false,
  page: 1,
  totalPages: 1,
  remoteResults: [],
  remoteSources: [],
  isSearchingRemote: false,
  providers: [],
  apiStatus: null,
  heroIndex: 0,
  modal: initialModal,
  menuOpen: false,
  adventOpen: false,
  apiModalOpen: false,
  finale: { visible: false, entry: null, allCompleted: false },
  toast: null,
};

interface StoreContextValue {
  state: AppState;
  set: (patch: Partial<AppState>) => void;
  findItemById: (id: string) => MediaItem | null;
  sortItems: (items: MediaItem[]) => MediaItem[];
  toggleFavorite: (id: string, itemObj?: MediaItem | null) => void;
  markEpisodeWatched: (mediaId: string, season: number, episode: number) => string[];
  recordHistory: (item: MediaItem, opts?: { season?: number; episode?: number; incrementPlay?: boolean }) => void;
  savePlaybackProgress: (id: string, currentTime: number, duration: number) => void;
  loadDiscoverFeed: (showSpinner?: boolean) => Promise<void>;
  triggerRemoteSearch: (query: string) => Promise<void>;
  loadProviders: () => Promise<void>;
  loadApiConfig: () => Promise<void>;
  loadTopPlayedFeed: (shouldRender?: boolean) => Promise<void>;
  openPlayer: (item: MediaItem | null | undefined) => void;
  closePlayer: () => void;
  patchModal: (patch: Partial<ModalState>) => void;
  openAdvent: () => void;
  closeAdvent: () => void;
  openApiModal: () => void;
  closeApiModal: () => void;
  showToast: (message: string) => void;
  resetAdvent: () => void;
  openAdventDay: (day: number) => void;
  setDefaultProvider: (provider: string) => void;
  heroItems: MediaItem[];
  isPlayerOpen: boolean;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function useApp(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AppState>(initialState);
  const stateRef = useRef(state);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);
  const searchReqCounter = useRef(0);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const set = useCallback((patch: Partial<AppState>) => {
    setState((prev) => ({ ...prev, ...patch }));
  }, []);

  /* ---------- Persistencia ---------- */
  useEffect(() => {
    (async () => {
      const [favorites, history, progress, watchedEps, lang, source, provider, advent] =
        await Promise.all([
          loadJson<string[]>(STORAGE_KEYS.favorites, []),
          loadJson<HistoryEntry[]>(STORAGE_KEYS.history, []),
          loadJson<Record<string, ProgressEntry>>(STORAGE_KEYS.progress, {}),
          loadJson<Record<string, string[]>>(STORAGE_KEYS.watchedEps, {}),
          AsyncStorage.getItem(STORAGE_KEYS.lang),
          AsyncStorage.getItem(STORAGE_KEYS.source),
          AsyncStorage.getItem(STORAGE_KEYS.provider),
          loadJson<number[]>(STORAGE_KEYS.advent, []),
        ]);
      setState((prev) => ({
        ...prev,
        hydrated: true,
        favorites: new Set(favorites),
        history,
        progress,
        watchedEpisodes: watchedEps,
        defaultLang: lang ?? 'latino',
        sourceFilter: source || 'all',
        defaultProvider: provider || '',
        openedAdventDays: new Set(advent),
        modal: { ...prev.modal, lang: lang ?? 'latino', provider: provider || '' },
      }));
    })();
  }, []);

  const showToast = useCallback((message: string) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setState((prev) => ({ ...prev, toast: { id: Date.now(), message } }));
    toastTimer.current = setTimeout(() => {
      setState((prev) => ({ ...prev, toast: null }));
    }, 2600);
  }, []);

  /* ---------- Helpers de items ---------- */
  const findItemById = useCallback((id: string): MediaItem | null => {
    const s = stateRef.current;
    return (
      CATALOG.find((item) => item.id === id) ||
      ADVENT_CALENDAR.find((item) => item.id === id) ||
      s.customItemsById.get(id) ||
      s.topPlayedItems.find((item) => item.id === id) ||
      s.discoverItems.find((item) => item.id === id) ||
      s.history.find((h) => h.id === id) ||
      s.remoteResults.find((r) => r.id === id) ||
      null
    );
  }, []);

  const sortItems = useCallback((items: MediaItem[]): MediaItem[] => {
    const arr = [...items];
    const sort = stateRef.current.sort;
    if (sort === 'year_desc') {
      arr.sort((a, b) => (Number(b.year) || 0) - (Number(a.year) || 0));
    } else if (sort === 'rating_desc') {
      arr.sort((a, b) => (parseFloat(String(b.rating)) || 0) - (parseFloat(String(a.rating)) || 0));
    } else if (sort === 'title_asc') {
      arr.sort((a, b) => String(a.title).localeCompare(String(b.title), 'es'));
    }
    return arr;
  }, []);

  /* ---------- Favoritos / historial / progreso ---------- */
  const toggleFavorite = useCallback(
    (id: string, itemObj?: MediaItem | null) => {
      const resolved = itemObj || findItemById(id);
      setState((prev) => {
        const favorites = new Set(prev.favorites);
        const customItemsById = new Map(prev.customItemsById);
        if (resolved && !isCatalogItem(id)) customItemsById.set(id, resolved);
        const added = !favorites.has(id);
        if (added) favorites.add(id);
        else favorites.delete(id);
        saveJson(STORAGE_KEYS.favorites, Array.from(favorites));
        return { ...prev, favorites, customItemsById };
      });
    },
    [findItemById]
  );

  const markEpisodeWatched = useCallback((mediaId: string, season: number, episode: number) => {
    const key = `${Number(season) || 1}x${Number(episode) || 1}`;
    setState((prev) => {
      const list = Array.isArray(prev.watchedEpisodes[mediaId]) ? [...prev.watchedEpisodes[mediaId]] : [];
      if (!list.includes(key)) {
        list.push(key);
        const watchedEpisodes = { ...prev.watchedEpisodes, [mediaId]: list.slice(-400) };
        saveJson(STORAGE_KEYS.watchedEps, watchedEpisodes);
        return { ...prev, watchedEpisodes };
      }
      return prev;
    });
    return stateRef.current.watchedEpisodes[mediaId] || [];
  }, []);

  const recordHistory = useCallback(
    (item: MediaItem, opts: { season?: number; episode?: number; incrementPlay?: boolean } = {}) => {
      if (!item?.id) return;
      const s = stateRef.current;
      const existing = s.history.find((entry) => entry.id === item.id);
      const season = Number(opts.season) || existing?.lastSeason || 1;
      const episode = Number(opts.episode) || existing?.lastEpisode || 1;
      const watchedEps =
        item.type === 'serial'
          ? [...(s.watchedEpisodes[item.id] || []), `${season}x${episode}`].filter(
              (v, i, a) => a.indexOf(v) === i
            )
          : existing?.watchedEpisodes || [];

      const entry: HistoryEntry = {
        ...item,
        categories: item.categories || [],
        synopsis: item.synopsis || '',
        tmdbId: item.tmdbId || existing?.tmdbId || '',
        trailerYt: item.trailerYt || existing?.trailerYt || '',
        source: item.source || '',
        sources: item.sources || null,
        lastSeason: season,
        lastEpisode: episode,
        watchedEpisodes: watchedEps,
        ts: Date.now(),
      };

      setState((prev) => {
        const customItemsById = new Map(prev.customItemsById);
        if (!isCatalogItem(item.id)) customItemsById.set(item.id, item);
        const filtered = prev.history.filter((e) => e.id !== item.id);
        const history = [entry, ...filtered].slice(0, 24);
        saveJson(STORAGE_KEYS.history, history);
        return { ...prev, history, customItemsById };
      });
      if (item.type === 'serial') markEpisodeWatched(item.id, season, episode);
    },
    [markEpisodeWatched]
  );

  const savePlaybackProgress = useCallback((id: string, currentTime: number, duration: number) => {
    if (!id || !Number.isFinite(currentTime) || currentTime < 5) return;
    const floorTime = Math.floor(currentTime);
    const floorDur = Number.isFinite(duration) ? Math.floor(duration) : 0;
    setState((prev) => {
      const progress = {
        ...prev.progress,
        [id]: { time: floorTime, duration: floorDur, updatedAt: Date.now() },
      };
      saveJson(STORAGE_KEYS.progress, progress);
      return { ...prev, progress };
    });
  }, []);

  /* ---------- Discover / búsqueda remota ---------- */
  const loadDiscoverFeed = useCallback(async (showSpinner = false) => {
    const s = stateRef.current;
    if (s.sourceFilter === 'local') {
      set({ discoverItems: [], discoverSources: [], discoverSearchOnly: false, isLoadingDiscover: false });
      return;
    }
    if (showSpinner) set({ isLoadingDiscover: true });
    const data = await api.discover({
      kind: s.discoverKind,
      type: s.section === 'movie' || s.section === 'serial' ? s.section : 'all',
      genre: s.category,
      source: s.sourceFilter,
      page: String(s.page),
    });
    setState((prev) => {
      const customItemsById = new Map(prev.customItemsById);
      const discoverItems = Array.isArray(data?.results) ? data.results : [];
      discoverItems.forEach((item) => customItemsById.set(item.id, item));
      return {
        ...prev,
        discoverSearchOnly: Boolean(data?.searchOnly),
        discoverItems,
        discoverSources: Array.isArray(data?.sources) ? data.sources : [],
        totalPages: Math.max(1, Number(data?.totalPages) || 1),
        page: Math.max(1, Number(data?.page) || prev.page),
        isLoadingDiscover: false,
        customItemsById,
      };
    });
  }, [set]);

  const triggerRemoteSearch = useCallback(
    async (query: string) => {
      const s = stateRef.current;
      const trimmed = query.trim();
      if (trimmed.length < 2 || parseDirectIdInput(trimmed) || s.sourceFilter === 'local') {
        set({ remoteResults: [], remoteSources: [], isSearchingRemote: false });
        return;
      }
      const reqId = ++searchReqCounter.current;
      set({ isSearchingRemote: true });
      const data = await api.search(trimmed, s.sourceFilter);
      if (reqId !== searchReqCounter.current) return;
      setState((prev) => {
        const customItemsById = new Map(prev.customItemsById);
        const remoteResults = Array.isArray(data?.results) ? data.results : [];
        remoteResults.forEach((r) => customItemsById.set(r.id, r));
        return {
          ...prev,
          remoteResults,
          remoteSources: Array.isArray(data?.sources) ? data.sources : [],
          isSearchingRemote: false,
          customItemsById,
        };
      });
    },
    [set]
  );

  /* ---------- Providers / APIs / Top ---------- */
  const loadProviders = useCallback(async () => {
    const data = await api.providers();
    if (data?.providers) {
      set({ providers: data.providers });
    }
  }, [set]);

  const loadApiConfig = useCallback(async () => {
    const data = await api.config();
    if (data?.integrations) set({ apiStatus: data.integrations });
  }, [set]);

  const loadTopPlayedFeed = useCallback(async () => {
    const data = await api.topPlayed(18);
    const items = Array.isArray(data?.items) ? data.items : [];
    setState((prev) => {
      const customItemsById = new Map(prev.customItemsById);
      items.forEach((item) => {
        if (!isCatalogItem(item.id)) customItemsById.set(item.id, item);
      });
      return { ...prev, topPlayedItems: items, customItemsById };
    });
  }, []);

  /* ---------- Player ---------- */
  const openPlayer = useCallback(
    (item: MediaItem | null | undefined) => {
      if (!item) return;
      const s = stateRef.current;
      const isSeries = item.type === 'serial';
      const histEntry = s.history.find((h) => h.id === item.id);
      const savedSeason = isSeries && histEntry?.lastSeason ? Number(histEntry.lastSeason) : 1;
      const savedEp = isSeries && histEntry?.lastEpisode ? Number(histEntry.lastEpisode) : 1;
      const hasSavedEpisode =
        isSeries && Boolean(histEntry && ((histEntry.lastSeason || 1) > 1 || (histEntry.lastEpisode || 1) > 1));

      setState((prev) => ({
        ...prev,
        menuOpen: false,
        modal: {
          item,
          mode: 'standard',
          embedApi: 'playlatinsrc',
          lang: prev.defaultLang,
          season: savedSeason,
          episode: savedEp,
          episodeSelected: hasSavedEpisode,
          provider: prev.defaultProvider,
          tmdbId: item.tmdbId || '',
          trailerYt: item.trailerYt || '',
          episodesData: null,
          activeSeason: savedSeason,
        },
      }));
      recordHistory(item, { season: savedSeason, episode: savedEp });

      // Carga metadata y episodios de forma progresiva
      (async () => {
        const metaRes = await api.meta(item.type, item.id);
        const meta = metaRes?.meta;
        setState((prev) => {
          if (!prev.modal.item || prev.modal.item.id !== item.id || !meta) return prev;
          return {
            ...prev,
            modal: {
              ...prev.modal,
              tmdbId: meta.tmdbId || prev.modal.tmdbId,
              trailerYt: meta.trailerYt || prev.modal.trailerYt,
              meta,
            },
          };
        });
      })();

      if (isSeries) {
        (async () => {
          const data = await api.episodes(item.id);
          if (!data?.seasons?.length) return;
          setState((prev) => {
            if (!prev.modal.item || prev.modal.item.id !== item.id) return prev;
            return {
              ...prev,
              modal: {
                ...prev.modal,
                episodesData: {
                  seasons: data.seasons,
                  episodesBySeason: data.episodesBySeason || {},
                  sources: data.sources,
                },
                activeSeason: data.seasons[0],
              },
            };
          });
        })();
      }
    },
    [recordHistory]
  );

  const closePlayer = useCallback(() => {
    setState((prev) => ({
      ...prev,
      modal: { ...initialModal, lang: prev.defaultLang, provider: prev.defaultProvider },
    }));
  }, []);

  const patchModal = useCallback((patch: Partial<ModalState>) => {
    setState((prev) => ({ ...prev, modal: { ...prev.modal, ...patch } }));
  }, []);

  /* ---------- Advent ---------- */
  const openAdvent = useCallback(() => {
    setState((prev) => ({ ...prev, menuOpen: false, adventOpen: true }));
  }, []);
  const closeAdvent = useCallback(() => {
    setState((prev) => ({ ...prev, adventOpen: false }));
  }, []);
  const openApiModal = useCallback(() => set({ apiModalOpen: true, menuOpen: false }), [set]);
  const closeApiModal = useCallback(() => set({ apiModalOpen: false }), [set]);

  const resetAdvent = useCallback(() => {
    setState((prev) => {
      saveJson(STORAGE_KEYS.advent, []);
      return { ...prev, openedAdventDays: new Set() };
    });
    showToast('Casillas envueltas de nuevo');
  }, [showToast]);

  const openAdventDay = useCallback(
    (day: number) => {
      const s = stateRef.current;
      const entry = ADVENT_CALENDAR.find((item) => item.day === day);
      if (!entry) return;
      const { unlockedUpTo } = getAdventStatus();
      if (day > unlockedUpTo) {
        showToast(`🔒 El Día ${day} se desbloquea el ${day} de diciembre`);
        return;
      }
      if (!s.openedAdventDays.has(day)) {
        setState((prev) => {
          const openedAdventDays = new Set(prev.openedAdventDays);
          openedAdventDays.add(day);
          saveJson(STORAGE_KEYS.advent, Array.from(openedAdventDays));
          return { ...prev, openedAdventDays };
        });
        const alreadyWatched = Boolean(s.progress[entry.id]?.time > 15 || s.history.some((h) => h.id === entry.id));
        void alreadyWatched;
        showToast(`Día ${day}: ${entry.title}`);
        const allOpened = s.openedAdventDays.size + 1 === ADVENT_CALENDAR.length;
        if (day === 24 || allOpened) {
          setTimeout(() => {
            setState((prev) => ({
              ...prev,
              finale: { visible: true, entry, allCompleted: allOpened },
            }));
          }, 350);
        }
        return;
      }
      set({ adventOpen: false });
      openPlayer(entry);
    },
    [openPlayer, set, showToast]
  );

  const setDefaultProvider = useCallback((provider: string) => {
    setState((prev) => ({ ...prev, defaultProvider: provider }));
    saveJson(STORAGE_KEYS.provider, provider);
  }, []);

  /* ---------- Hero ---------- */
  const heroItems = useMemo(() => {
    const s = state;
    if (s.sourceFilter !== 'all' && s.sourceFilter !== 'local' && s.discoverItems.length > 0) {
      const candidates = s.discoverItems.filter((i) => i.backdrop || i.poster).slice(0, 6);
      if (candidates.length > 0) return candidates;
    }
    return CATALOG.filter((item) => item.featured);
  }, [state]);

  const isPlayerOpen = state.modal.item !== null;

  const value: StoreContextValue = {
    state,
    set,
    findItemById,
    sortItems,
    toggleFavorite,
    markEpisodeWatched,
    recordHistory,
    savePlaybackProgress,
    loadDiscoverFeed,
    triggerRemoteSearch,
    loadProviders,
    loadApiConfig,
    loadTopPlayedFeed,
    openPlayer,
    closePlayer,
    patchModal,
    openAdvent,
    closeAdvent,
    openApiModal,
    closeApiModal,
    showToast,
    resetAdvent,
    openAdventDay,
    setDefaultProvider,
    heroItems,
    isPlayerOpen,
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

function getAdventStatus() {
  const now = new Date();
  const month = now.getMonth();
  const date = now.getDate();
  if (month === 11) {
    return { isDecember: true, todayDate: date, unlockedUpTo: Math.min(24, date), daysUntilDec1: 0 };
  }
  const targetYear = month < 11 ? now.getFullYear() : now.getFullYear() + 1;
  const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const dec1 = new Date(targetYear, 11, 1);
  const daysUntilDec1 = Math.max(1, Math.round((dec1.getTime() - todayMidnight.getTime()) / 86400000));
  return { isDecember: false, todayDate: 0, unlockedUpTo: 0, daysUntilDec1 };
}

export { getAdventStatus, normalizeText };

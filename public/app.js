import { CATALOG, CATEGORIES, ADVENT_CALENDAR } from './catalog.js';
import {
  initStats,
  trackEvent,
  trackSectionView,
  trackSearch,
  trackMediaView,
  trackProviderSelect,
  recordPlayEvent,
  fetchTopPlayed,
} from './stats.js';
import {
  initAdminAuth,
  getAdminState,
  adminSignIn,
  adminSignOut,
  adminGetOverview,
  adminGetTodayActivity,
  adminGetWeeklyActivity,
  adminGetUniqueSessions,
  adminGetSessionInsights,
  adminGetPeriodComparison,
  adminGetTitleStats,
  adminListEvents,
  adminListPendingUsers,
  adminSetUserApproved,
} from './admin.js';
import {
  initDeviceSync,
  scheduleDeviceSync,
  getDeviceId,
} from './device-sync.js';
import {
  initAuth,
  signUp,
  signIn,
  signOut,
} from './auth.js';
import {
  accountSyncFavorite,
  accountSyncHistory,
  accountSyncProgress,
  accountRemoveHistory,
  accountSyncWatchedEpisodes,
  accountTrackWatchEvent,
  loadAccountData,
  fetchUserProfiles,
  createUserProfile,
  updateUserProfile,
  deleteUserProfile,
  registerUserDevice,
  listUserDevices,
  revokeUserDevice,
  pruneWatchEvents,
} from './account-sync.js';
import {
  getPartyName,
  setPartyName,
  getRoomCode,
  getIsHost,
  inviteUrl,
  createRoom,
  joinRoom,
  leaveRoom,
  broadcast as partyBroadcast,
  startMediaHeartbeat,
  stopMediaHeartbeat,
  setPartyHandlers,
} from './watch-party.js';

(() => {
  'use strict';

  const STORAGE_KEYS = {
    favorites: 'pelisstart_favorites_v1',
    history: 'pelisstart_history_v1',
    progress: 'pelisstart_progress_v1',
    watchedEps: 'pelisstart_watched_eps_v1',
    lastPlayback: 'pelisstart_last_playback_v1',
    lang: 'pelisstart_lang_v1',
    source: 'pelisstart_source_v1',
    provider: 'pelisstart_provider_v1',
    advent: 'pelisstart_advent_v1',
    profile: 'pelisstart_profile_v1',
    adminModal: 'pelisstart_admin_modal_v1',
    welcomeSeen: 'pelisstart_welcome_seen_v1',
    legalLang: 'pelisstart_legal_lang_v1',
    ageConfirmed: 'pelisstart_age_confirmed_v1',
    termsAccepted: 'pelisstart_terms_accepted_v1',
    braveTipDismissed: 'pelisstart_brave_tip_v1',
    appVersion: 'pelisstart_app_version_v1',
  };

  const DEVICE_DATA_TS_KEY = 'pelisstart_data_ts_v1';
  const PLAYBACK_ACTIVE_KEY = 'pelisstart_playback_active_v1';
  const EMBED_APIS = new Set([
    'playlatinsrc',
    'embed69',
    'moviemaster',
    'facilitoplay',
    'unlimplay',
    'superembed',
    'bingeapi',
    'embedmaster',
    'vidsrc',
    'vidfast',
    'vidcore',
    'vidlink',
    '2embed',
  ]);
  const validEmbedApi = (v) => (EMBED_APIS.has(v) ? v : 'moviemaster');
  const SYNC_STORAGE_KEYS = new Set([
    STORAGE_KEYS.favorites,
    STORAGE_KEYS.history,
    STORAGE_KEYS.progress,
    STORAGE_KEYS.watchedEps,
  ]);

  const state = {
    section: 'all', // 'all' | 'movie' | 'serial' | 'discover' | 'favorites'
    category: 'Todas',
    sort: 'featured',
    discoverKind: 'trending', // 'trending' | 'top'
    searchQuery: '',
    defaultLang: localStorage.getItem(STORAGE_KEYS.lang) ?? 'latino',
    sourceFilter: 'all',
    defaultProvider: localStorage.getItem(STORAGE_KEYS.provider) || '',
    favorites: new Set(loadJson(STORAGE_KEYS.favorites, [])),
    history: loadJson(STORAGE_KEYS.history, []),
    progress: loadJson(STORAGE_KEYS.progress, {}),
    watchedEpisodes: loadJson(STORAGE_KEYS.watchedEps, {}),
    watchEventsSent: new Set(),
    openedAdventDays: new Set(loadJson(STORAGE_KEYS.advent, [])),
    topPlayedItems: [],
    adminRequestsCache: [],
    adminRequestsPage: 1,
    adminTab: 'stats',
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
    heroItems: CATALOG.filter((item) => item.featured),
    lastPlaybackTick: 0,
    lastPlaybackTime: 0,
    lastMmDuration: 0,
    lastPlaybackPlaying: true,
    heroIndex: 0,
    heroTimer: null,
    lastPlaybackSession: null,
    lastPlaybackSessionSavedAt: 0,
    pendingAutoSeek: null,
    playbackSessionRestored: false,
    auth: { user: null, ready: false },
    activeProfile: loadJson(STORAGE_KEYS.profile, null),
    subscriptionStatus: 'free',
    profilesCache: [],
    profilesManageMode: false,
    profilesPendingSelect: null,
    modal: {
      item: null,
      mode: 'standard', // 'standard' | 'download' | 'trailer'
      embedApi: 'moviemaster', // ver EMBED_APIS
      lang: 'latino',
      season: 1,
      episode: 1,
      episodeSelected: false,
      provider: '',
      tmdbId: '',
      trailerYt: '',
      episodesData: null,
      activeSeason: 1,
    },
  };

  const dom = {
    navbar: document.getElementById('navbar'),
    brandHomeBtn: document.getElementById('brandHomeBtn'),
    navLinks: Array.from(document.querySelectorAll('.nav-link')),
    favCountBadge: document.getElementById('favCountBadge'),
    searchInput: document.getElementById('searchInput'),
    clearSearchBtn: document.getElementById('clearSearchBtn'),
    mobileMenuBtn: document.getElementById('mobileMenuBtn'),
    mobileMenu: document.getElementById('mobileMenu'),
    mobileSearchInput: document.getElementById('mobileSearchInput'),
    hamburgerCategories: document.getElementById('hamburgerCategories'),
    globalSourceSelect: document.getElementById('globalSourceSelect'),
    globalLangSelect: document.getElementById('globalLangSelect'),
    apiSettingsBtn: document.getElementById('apiSettingsBtn'),
    apiStatusDot: document.getElementById('apiStatusDot'),
    toastContainer: document.getElementById('toastContainer'),

    heroSection: document.getElementById('heroSection'),
    heroBackdrop: document.getElementById('heroBackdrop'),
    heroTypeBadge: document.getElementById('heroTypeBadge'),
    heroTitle: document.getElementById('heroTitle'),
    heroRating: document.getElementById('heroRating'),
    heroYear: document.getElementById('heroYear'),
    heroDuration: document.getElementById('heroDuration'),
    heroCategories: document.getElementById('heroCategories'),
    heroSynopsis: document.getElementById('heroSynopsis'),
    heroPlayBtn: document.getElementById('heroPlayBtn'),
    heroFavBtn: document.getElementById('heroFavBtn'),
    heroDots: document.getElementById('heroDots'),

    categoryRail: document.getElementById('categoryRail'),
    categorySelect: document.getElementById('categorySelect'),
    discoverKindWrap: document.getElementById('discoverKindWrap'),
    sortSelect: document.getElementById('sortSelect'),
    catalogContainer: document.getElementById('catalogContainer'),

    playerModal: document.getElementById('playerModal'),
    modalBackdrop: document.getElementById('modalBackdrop'),
    closeModalBtn: document.getElementById('closeModalBtn'),
    modalTypeBadge: document.getElementById('modalTypeBadge'),
    modalTitle: document.getElementById('modalTitle'),
    resumeBtn: document.getElementById('resumeBtn'),
    trailerToggleBtn: document.getElementById('trailerToggleBtn'),
    modalFavBtn: document.getElementById('modalFavBtn'),
    embedApiSelect: document.getElementById('embedApiSelect'),
    modalLangGroup: document.getElementById('modalLangGroup'),
    modalLangTabs: document.getElementById('modalLangTabs'),
    modalModeGroup: document.getElementById('modalModeGroup'),
    modalModeTabs: document.getElementById('modalModeTabs'),
    downloadModeBtn: document.getElementById('downloadModeBtn'),
    customOptionsBar: document.getElementById('customOptionsBar'),
    episodePicker: document.getElementById('episodePicker'),
    seasonInput: document.getElementById('seasonInput'),
    episodeInput: document.getElementById('episodeInput'),
    providerWrap: document.getElementById('providerWrap'),
    providerSelect: document.getElementById('providerSelect'),
    applyCustomBtn: document.getElementById('applyCustomBtn'),
    embedIframe: document.getElementById('embedIframe'),
    braveTip: document.getElementById('braveTip'),
    braveTipClose: document.getElementById('braveTipClose'),

    partyBtn: document.getElementById('partyBtn'),
    partyModal: document.getElementById('partyModal'),
    partyModalBackdrop: document.getElementById('partyModalBackdrop'),
    closePartyBtn: document.getElementById('closePartyBtn'),
    partySetupView: document.getElementById('partySetupView'),
    partyRoomView: document.getElementById('partyRoomView'),
    partyNameInput: document.getElementById('partyNameInput'),
    partyCreateBtn: document.getElementById('partyCreateBtn'),
    partyJoinToggleBtn: document.getElementById('partyJoinToggleBtn'),
    partyJoinRow: document.getElementById('partyJoinRow'),
    partyJoinInput: document.getElementById('partyJoinInput'),
    partyJoinBtn: document.getElementById('partyJoinBtn'),
    partyStatusText: document.getElementById('partyStatusText'),
    partyInviteBanner: document.getElementById('partyInviteBanner'),
    partyInviteCode: document.getElementById('partyInviteCode'),
    partyCodeText: document.getElementById('partyCodeText'),
    partyCopyBtn: document.getElementById('partyCopyBtn'),
    partyLeaveBtn: document.getElementById('partyLeaveBtn'),
    partyMembers: document.getElementById('partyMembers'),
    partyChatLog: document.getElementById('partyChatLog'),
    partyChatForm: document.getElementById('partyChatForm'),
    partyChatInput: document.getElementById('partyChatInput'),
    partyLiveBar: document.getElementById('partyLiveBar'),
    partyLiveCode: document.getElementById('partyLiveCode'),
    partyLiveCount: document.getElementById('partyLiveCount'),
    partyLiveChatBtn: document.getElementById('partyLiveChatBtn'),
    partyChatInline: document.getElementById('partyChatInline'),
    seriesEpisodesPanel: document.getElementById('seriesEpisodesPanel'),
    seriesQuickNav: document.getElementById('seriesQuickNav'),
    prevEpBtn: document.getElementById('prevEpBtn'),
    nextEpBtn: document.getElementById('nextEpBtn'),
    currentEpLabel: document.getElementById('currentEpLabel'),
    episodesSourceBadge: document.getElementById('episodesSourceBadge'),
    seasonTabs: document.getElementById('seasonTabs'),
    episodesGrid: document.getElementById('episodesGrid'),
    modalPoster: document.getElementById('modalPoster'),
    modalMetaRow: document.getElementById('modalMetaRow'),
    modalRatingsRow: document.getElementById('modalRatingsRow'),
    modalSynopsis: document.getElementById('modalSynopsis'),
    modalCredits: document.getElementById('modalCredits'),

    apiModal: document.getElementById('apiModal'),
    apiModalBackdrop: document.getElementById('apiModalBackdrop'),
    closeApiModalBtn: document.getElementById('closeApiModalBtn'),
    apiConfigForm: document.getElementById('apiConfigForm'),
    tmdbKeyInput: document.getElementById('tmdbKeyInput'),
    omdbKeyInput: document.getElementById('omdbKeyInput'),
    rapidApiKeyInput: document.getElementById('rapidApiKeyInput'),
    rapidApiHostInput: document.getElementById('rapidApiHostInput'),
    tmdbStatusBadge: document.getElementById('tmdbStatusBadge'),
    omdbStatusBadge: document.getElementById('omdbStatusBadge'),
    rapidStatusBadge: document.getElementById('rapidStatusBadge'),
    apiTestOutput: document.getElementById('apiTestOutput'),
    clearApisBtn: document.getElementById('clearApisBtn'),
    testApisBtn: document.getElementById('testApisBtn'),

    authBtn: document.getElementById('authBtn'),
    authBtnLabel: document.getElementById('authBtnLabel'),
    authModal: document.getElementById('authModal'),
    authModalBackdrop: document.getElementById('authModalBackdrop'),
    closeAuthModalBtn: document.getElementById('closeAuthModalBtn'),
    authFormsView: document.getElementById('authFormsView'),
    authAccountView: document.getElementById('authAccountView'),
    authTabLogin: document.getElementById('authTabLogin'),
    authTabRegister: document.getElementById('authTabRegister'),
    authLoginForm: document.getElementById('authLoginForm'),
    authRegisterForm: document.getElementById('authRegisterForm'),
    authLoginEmail: document.getElementById('authLoginEmail'),
    authLoginPassword: document.getElementById('authLoginPassword'),
    authLoginBtn: document.getElementById('authLoginBtn'),
    authLoginFeedback: document.getElementById('authLoginFeedback'),
    authRegisterEmail: document.getElementById('authRegisterEmail'),
    authRegisterPassword: document.getElementById('authRegisterPassword'),
    authRegisterName: document.getElementById('authRegisterName'),
    authRegisterBtn: document.getElementById('authRegisterBtn'),
    authRegisterFeedback: document.getElementById('authRegisterFeedback'),
    authAvatar: document.getElementById('authAvatar'),
    authAccountName: document.getElementById('authAccountName'),
    authAccountEmail: document.getElementById('authAccountEmail'),
    authLogoutBtn: document.getElementById('authLogoutBtn'),
    mobileAuthBtn: document.getElementById('mobileAuthBtn'),
    mobileAuthBtnLabel: document.getElementById('mobileAuthBtnLabel'),
    mobileAdminBtn: document.getElementById('mobileAdminBtn'),
    authManageProfilesBtn: document.getElementById('authManageProfilesBtn'),
    authRememberDevice: document.getElementById('authRememberDevice'),
    authDevicesWrap: document.getElementById('authDevicesWrap'),
    authDevicesList: document.getElementById('authDevicesList'),
    profilesModal: document.getElementById('profilesModal'),
    profilesModalBackdrop: document.getElementById('profilesModalBackdrop'),
    closeProfilesModalBtn: document.getElementById('closeProfilesModalBtn'),
    profilesGrid: document.getElementById('profilesGrid'),
    profilesAddBtn: document.getElementById('profilesAddBtn'),
    profileForm: document.getElementById('profileForm'),
    pfName: document.getElementById('pfName'),
    pfAvatarPicker: document.getElementById('pfAvatarPicker'),
    pfAvatarInput: document.getElementById('pfAvatarInput'),
    pfKids: document.getElementById('pfKids'),
    pfPin: document.getElementById('pfPin'),
    pfEditId: document.getElementById('pfEditId'),
    pfSaveBtn: document.getElementById('pfSaveBtn'),
    pfCancelBtn: document.getElementById('pfCancelBtn'),
    pfFeedback: document.getElementById('pfFeedback'),
    profilesPinBox: document.getElementById('profilesPinBox'),
    profilesPinInput: document.getElementById('profilesPinInput'),
    profilesPinBtn: document.getElementById('profilesPinBtn'),
    profilesPinFeedback: document.getElementById('profilesPinFeedback'),

    adventBtn: document.getElementById('adventBtn'),
    welcomeModal: document.getElementById('welcomeModal'),
    welcomeModalBackdrop: document.getElementById('welcomeModalBackdrop'),
    closeWelcomeModalBtn: document.getElementById('closeWelcomeModalBtn'),
    welcomeOpenAdventBtn: document.getElementById('welcomeOpenAdventBtn'),
    welcomeDismissBtn: document.getElementById('welcomeDismissBtn'),
    legalModal: document.getElementById('legalModal'),
    legalModalBackdrop: document.getElementById('legalModalBackdrop'),
    closeLegalModalBtn: document.getElementById('closeLegalModalBtn'),
    ageGateModal: document.getElementById('ageGateModal'),
    ageGateConfirmBtn: document.getElementById('ageGateConfirmBtn'),
    ageGateExitBtn: document.getElementById('ageGateExitBtn'),
    authAcceptTerms: document.getElementById('authAcceptTerms'),
    adventModal: document.getElementById('adventModal'),
    adventModalBackdrop: document.getElementById('adventModalBackdrop'),
    closeAdventModalBtn: document.getElementById('closeAdventModalBtn'),
    adventGrid: document.getElementById('adventGrid'),
    adventProgressBadge: document.getElementById('adventProgressBadge'),
    adventRevealAllBtn: document.getElementById('adventRevealAllBtn'),
    adventResetBtn: document.getElementById('adventResetBtn'),

    adminBtn: document.getElementById('adminBtn'),
    adminModal: document.getElementById('adminModal'),
    adminModalBackdrop: document.getElementById('adminModalBackdrop'),
    closeAdminModalBtn: document.getElementById('closeAdminModalBtn'),
    adminLoginView: document.getElementById('adminLoginView'),
    adminDashboardView: document.getElementById('adminDashboardView'),
    adminLoginForm: document.getElementById('adminLoginForm'),
    adminEmailInput: document.getElementById('adminEmailInput'),
    adminPasswordInput: document.getElementById('adminPasswordInput'),
    adminLoginBtn: document.getElementById('adminLoginBtn'),
    adminLoginFeedback: document.getElementById('adminLoginFeedback'),
    adminKpiEvents: document.getElementById('adminKpiEvents'),
    adminKpiSessions: document.getElementById('adminKpiSessions'),
    adminKpiPlays: document.getElementById('adminKpiPlays'),
    adminKpiSearches: document.getElementById('adminKpiSearches'),
    adminKpiTopSearch: document.getElementById('adminKpiTopSearch'),
    adminKpiTopMedia: document.getElementById('adminKpiTopMedia'),
    adminKpiUsers7d: document.getElementById('adminKpiUsers7d'),
    adminTopDevices: document.getElementById('adminTopDevices'),
    adminTopBrowsers: document.getElementById('adminTopBrowsers'),
    adminTopOs: document.getElementById('adminTopOs'),
    adminTopLangs: document.getElementById('adminTopLangs'),
    adminTopCountries: document.getElementById('adminTopCountries'),
    adminTopCities: document.getElementById('adminTopCities'),
    adminKpiBounce: document.getElementById('adminKpiBounce'),
    adminKpiDepth: document.getElementById('adminKpiDepth'),
    adminComparisonNote: document.getElementById('adminComparisonNote'),
    adminEmptySearches: document.getElementById('adminEmptySearches'),
    adminTopWatch: document.getElementById('adminTopWatch'),
    adminTopClicks: document.getElementById('adminTopClicks'),
    adminPeakHours: document.getElementById('adminPeakHours'),
    adminReferrers: document.getElementById('adminReferrers'),
    adminProviderErrors: document.getElementById('adminProviderErrors'),
    adminProviderUses: document.getElementById('adminProviderUses'),
    adminWeeklyChart: document.getElementById('adminWeeklyChart'),
    adminTitleDetailPanel: document.getElementById('adminTitleDetailPanel'),
    adminTitleDetailName: document.getElementById('adminTitleDetailName'),
    adminTitleDetailBody: document.getElementById('adminTitleDetailBody'),
    adminTitleDetailClose: document.getElementById('adminTitleDetailClose'),
    adminTopSearches: document.getElementById('adminTopSearches'),
    adminTopMedia: document.getElementById('adminTopMedia'),
    adminTopProviders: document.getElementById('adminTopProviders'),
    adminDailyVisits: document.getElementById('adminDailyVisits'),
    adminEventTypeFilter: document.getElementById('adminEventTypeFilter'),
    adminRefreshBtn: document.getElementById('adminRefreshBtn'),
    adminExportCsvBtn: document.getElementById('adminExportCsvBtn'),
    adminEventsBody: document.getElementById('adminEventsBody'),
    adminTabStatsBtn: document.getElementById('adminTabStatsBtn'),
    adminTabRequestsBtn: document.getElementById('adminTabRequestsBtn'),
    adminRequestsBadge: document.getElementById('adminRequestsBadge'),
    adminTabStats: document.getElementById('adminTabStats'),
    adminTabRequests: document.getElementById('adminTabRequests'),
    adminRequestsRefreshBtn: document.getElementById('adminRequestsRefreshBtn'),
    adminRequestsBody: document.getElementById('adminRequestsBody'),
    adminRequestsPrev: document.getElementById('adminRequestsPrev'),
    adminRequestsNext: document.getElementById('adminRequestsNext'),
    adminRequestsPageInfo: document.getElementById('adminRequestsPageInfo'),
    adminUserEmail: document.getElementById('adminUserEmail'),
    adminLogoutBtn: document.getElementById('adminLogoutBtn'),

  };

  function loadJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function saveJson(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      if (SYNC_STORAGE_KEYS.has(key)) {
        localStorage.setItem(DEVICE_DATA_TS_KEY, String(Date.now()));
        if (!state.auth?.user) {
          scheduleDeviceSync(buildDeviceSyncPayload);
        }
      }
    } catch {
      // Ignore storage quota issues
    }
  }

  function buildDeviceSyncPayload() {
    return {
      favorites: Array.from(state.favorites),
      history: state.history,
      progress: state.progress,
      watchedEpisodes: state.watchedEpisodes,
    };
  }

  function getLocalDataTs() {
    return Number(localStorage.getItem(DEVICE_DATA_TS_KEY) || 0) || 0;
  }

  function applyRemoteDeviceData(data, remoteMs) {
    try {
      if (Array.isArray(data?.favorites)) {
        state.favorites = new Set(data.favorites.filter((id) => typeof id === 'string'));
        saveJson(STORAGE_KEYS.favorites, Array.from(state.favorites));
      }
      if (Array.isArray(data?.history)) {
        state.history = data.history;
        saveJson(STORAGE_KEYS.history, state.history);
      }
      if (data?.progress && typeof data.progress === 'object') {
        state.progress = data.progress;
        saveJson(STORAGE_KEYS.progress, state.progress);
      }
      if (data?.watched_episodes && typeof data.watched_episodes === 'object') {
        state.watchedEpisodes = data.watched_episodes;
        saveJson(STORAGE_KEYS.watchedEps, state.watchedEpisodes);
      }
      localStorage.setItem(DEVICE_DATA_TS_KEY, String(remoteMs || Date.now()));
      updateFavBadge();
      renderCatalog();
      if (state.modal?.item) syncModalFavBtn();
    } catch {
      // Remote sync is best-effort; local data stays intact on failure.
    }
  }

  function findItemById(id) {
    return (
      CATALOG.find((item) => item.id === id) ||
      ADVENT_CALENDAR.find((item) => item.id === id) ||
      state.customItemsById.get(id) ||
      state.topPlayedItems.find((item) => item.id === id) ||
      state.discoverItems.find((item) => item.id === id) ||
      null
    );
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function normalizeText(str) {
    return String(str || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
  }

  function formatSeconds(sec) {
    const s = Math.max(0, Math.floor(Number(sec) || 0));
    const hrs = Math.floor(s / 3600);
    const mins = Math.floor((s % 3600) / 60);
    const rem = s % 60;
    const pad = (n) => String(n).padStart(2, '0');
    return hrs > 0 ? `${hrs}:${pad(mins)}:${pad(rem)}` : `${mins}:${pad(rem)}`;
  }

  /* ==================== Favorites & History ==================== */
  function updateFavBadge() {
    if (!dom.favCountBadge) return;
    const count = state.favorites.size;
    dom.favCountBadge.textContent = String(count);
    dom.favCountBadge.classList.toggle('hidden', count === 0);
  }

  function toggleFavorite(id, itemObj = null) {
    const resolved = itemObj || findItemById(id);
    if (resolved && !CATALOG.some((c) => c.id === id)) {
      state.customItemsById.set(id, resolved);
    }
    let added = false;
    if (state.favorites.has(id)) {
      state.favorites.delete(id);
    } else {
      state.favorites.add(id);
      added = true;
    }
    saveJson(STORAGE_KEYS.favorites, Array.from(state.favorites));
    updateFavBadge();
    renderHero();
    if (state.modal.item && state.modal.item.id === id) {
      syncModalFavBtn();
    }
    renderCatalog();
    if (state.auth?.user) {
      const favItem = resolved || findItemById(id) || { id, title: id, type: 'movie' };
      accountSyncFavorite(favItem, added, state.activeProfile?.id || null).catch(() => {});
    }
  }

  function markEpisodeWatchedLocal(mediaId, season, episode) {
    if (!mediaId) return [];
    const key = `${Number(season) || 1}x${Number(episode) || 1}`;
    const list = Array.isArray(state.watchedEpisodes[mediaId]) ? state.watchedEpisodes[mediaId] : [];
    if (!list.includes(key)) {
      list.push(key);
      state.watchedEpisodes[mediaId] = list.slice(-400);
      saveJson(STORAGE_KEYS.watchedEps, state.watchedEpisodes);
      if (state.auth?.user) {
        const item = findItemById(mediaId) || { id: mediaId, type: 'serial', title: mediaId };
        accountSyncWatchedEpisodes(mediaId, state.watchedEpisodes[mediaId], item, state.activeProfile?.id || null).catch(() => {});
        accountTrackWatchEvent({
          mediaId,
          mediaType: 'serial',
          season: Number(season) || 1,
          episode: Number(episode) || 1,
          eventType: 'watched',
          progressSeconds: 0,
          durationSeconds: 0,
          profileId: state.activeProfile?.id || null,
        }).catch(() => {});
      }
    }
    return state.watchedEpisodes[mediaId];
  }

  function recordHistory(item, opts = {}) {
    if (!item || !item.id) return;
    if (!CATALOG.some((c) => c.id === item.id)) {
      state.customItemsById.set(item.id, item);
    }
    const existing = state.history.find((entry) => entry.id === item.id);
    const season = Number(opts.season) || existing?.lastSeason || 1;
    const episode = Number(opts.episode) || existing?.lastEpisode || 1;
    const watchedEps =
      item.type === 'serial'
        ? markEpisodeWatchedLocal(item.id, season, episode)
        : Array.isArray(existing?.watchedEpisodes)
          ? existing.watchedEpisodes
          : [];

    const filtered = state.history.filter((entry) => entry.id !== item.id);
    filtered.unshift({
      id: item.id,
      title: item.title,
      type: item.type,
      year: item.year,
      rating: item.rating,
      duration: item.duration,
      poster: item.poster,
      backdrop: item.backdrop,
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
    });
    state.history = filtered.slice(0, 24);
    saveJson(STORAGE_KEYS.history, state.history);
    if (state.auth?.user) {
      const saved = state.history.find((entry) => entry.id === item.id);
      if (saved) accountSyncHistory(item, saved, state.activeProfile?.id || null).catch(() => {});
    }

    const epTag = item.type === 'serial' ? `S${season}E${episode}` : 'movie';
    const provider = state.modal?.provider || state.defaultProvider || '';
    recordPlayEvent(item, epTag, provider).then((logged) => {
      if (logged) setTimeout(() => loadTopPlayedFeed(false), 700);
    });
  }

  function removeFromContinueWatching(id) {
    if (!id) return;
    state.history = state.history.filter((h) => h && h.id !== id);
    delete state.progress[id];
    saveJson(STORAGE_KEYS.history, state.history);
    saveJson(STORAGE_KEYS.progress, state.progress);
    if (state.auth?.user) {
      accountRemoveHistory(id, state.activeProfile?.id || null).catch(() => {});
    }
    renderCatalog();
    showToast('Eliminado de Seguir viendo');
  }

  function progressMatchesEpisode(prog, season, episode, isSeries) {
    if (!prog) return false;
    if (!isSeries) return true;
    const progSeason = prog.season == null ? season : Number(prog.season) || 1;
    const progEpisode = prog.episode == null ? episode : Number(prog.episode) || 1;
    return progSeason === season && progEpisode === episode;
  }

  function savePlaybackProgress(id, currentTime, duration) {
    if (!id || !Number.isFinite(currentTime) || currentTime < 5) return;
    const floorTime = Math.floor(currentTime);
    const floorDur = Number.isFinite(duration) ? Math.floor(duration) : 0;
    const prev = state.progress[id] || {};
    const isCurrent = state.modal?.item?.id === id;
    state.progress[id] = {
      time: floorTime,
      duration: floorDur,
      season: isCurrent ? Math.max(1, Number(state.modal.season) || 1) : Number(prev.season) || 1,
      episode: isCurrent ? Math.max(1, Number(state.modal.episode) || 1) : Number(prev.episode) || 1,
      updatedAt: Date.now(),
    };
    saveJson(STORAGE_KEYS.progress, state.progress);
    if (state.auth?.user) {
      const item = state.modal?.item?.id === id ? state.modal.item : findItemById(id);
      accountSyncProgress(id, state.progress[id], item || { id, title: id, type: 'movie' }, state.activeProfile?.id || null).catch(() => {});
      const evSeason = state.progress[id].season;
      const evEpisode = state.progress[id].episode;
      const evType = normType(item?.type || state.history.find(h => h.id === id)?.type || 'movie');
      const baseKey = `${id}:${evSeason}:${evEpisode}`;
      if (!state.watchEventsSent.has(`play:${baseKey}`)) {
        state.watchEventsSent.add(`play:${baseKey}`);
        accountTrackWatchEvent({
          mediaId: id, mediaType: evType, season: evSeason, episode: evEpisode,
          eventType: 'play', progressSeconds: floorTime, durationSeconds: floorDur,
          profileId: state.activeProfile?.id || null,
        }).catch(() => {});
      }
      if (floorDur > 0 && floorTime / floorDur >= 0.9 && !state.watchEventsSent.has(`done:${baseKey}`)) {
        state.watchEventsSent.add(`done:${baseKey}`);
        accountTrackWatchEvent({
          mediaId: id, mediaType: evType, season: evSeason, episode: evEpisode,
          eventType: 'complete', progressSeconds: floorTime, durationSeconds: floorDur,
          profileId: state.activeProfile?.id || null,
        }).catch(() => {});
        markEpisodeWatchedLocal(id, evSeason, evEpisode);
      }
    }
  }

  function buildPlaybackItemSnapshot(item) {
    return {
      id: item.id,
      title: item.title || '',
      type: item.type || 'movie',
      year: item.year || '',
      rating: item.rating || '',
      duration: item.duration || '',
      poster: item.poster || '',
      backdrop: item.backdrop || '',
      categories: Array.isArray(item.categories) ? item.categories : [],
      synopsis: item.synopsis || '',
      imdbId: item.imdbId || '',
      tmdbId: item.tmdbId || '',
      trailerYt: item.trailerYt || '',
      source: item.source || '',
      sources: item.sources || null,
      isDirect: Boolean(item.isDirect),
    };
  }

  function markPlaybackSessionActive(active = true) {
    try {
      if (active) sessionStorage.setItem(PLAYBACK_ACTIVE_KEY, '1');
      else sessionStorage.removeItem(PLAYBACK_ACTIVE_KEY);
    } catch {
      // sessionStorage may be unavailable; localStorage still keeps the session.
    }
  }

  function isPlaybackSessionActive() {
    try {
      return sessionStorage.getItem(PLAYBACK_ACTIVE_KEY) === '1';
    } catch {
      return false;
    }
  }

  function savePlaybackSession(overrides = {}) {
    const item = state.modal?.item;
    if (!item?.id || state.modal.mode !== 'standard') return;
    const prevProgress = state.progress[item.id] || {};
    const season = Math.max(1, Number(overrides.season ?? state.modal.season) || 1);
    const episode = Math.max(1, Number(overrides.episode ?? state.modal.episode) || 1);
    const isSeries = item.type === 'serial';
    const progMatches = progressMatchesEpisode(prevProgress, season, episode, isSeries);
    const fallbackTime = Number.isFinite(state.lastPlaybackTime) && state.lastPlaybackTime > 0
      ? state.lastPlaybackTime
      : progMatches
        ? Number(prevProgress.time) || 0
        : 0;
    const fallbackDuration = progMatches ? Number(prevProgress.duration) || 0 : 0;
    const time = Number.isFinite(overrides.time) ? overrides.time : fallbackTime;
    const duration = Number.isFinite(overrides.duration) ? overrides.duration : fallbackDuration;
    const session = {
      item: buildPlaybackItemSnapshot(item),
      embedApi: validEmbedApi(state.modal.embedApi),
      lang: state.modal.lang || state.defaultLang || '',
      provider: state.modal.provider ?? state.defaultProvider ?? '',
      season,
      episode,
      episodeSelected: Boolean(overrides.episodeSelected ?? state.modal.episodeSelected),
      time: Math.max(0, Math.floor(Number(time) || 0)),
      duration: Math.max(0, Math.floor(Number(duration) || 0)),
      updatedAt: Date.now(),
    };
    state.lastPlaybackSession = session;
    state.lastPlaybackSessionSavedAt = Date.now();
    try {
      localStorage.setItem(STORAGE_KEYS.lastPlayback, JSON.stringify(session));
    } catch {
      // Ignore storage quota/errors; playback continues normally.
    }
  }

  function clearPlaybackSession() {
    state.lastPlaybackSession = null;
    state.lastPlaybackSessionSavedAt = 0;
    state.pendingAutoSeek = null;
    markPlaybackSessionActive(false);
    try {
      localStorage.removeItem(STORAGE_KEYS.lastPlayback);
    } catch {
      // Ignore storage errors.
    }
  }

  function getPlaybackSession() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.lastPlayback);
      const session = raw ? JSON.parse(raw) : null;
      return session?.item?.id ? session : null;
    } catch {
      return null;
    }
  }

  function restorePlaybackSession() {
    if (state.playbackSessionRestored) return;
    state.playbackSessionRestored = true;
    if (!isPlaybackSessionActive()) return;
    const session = getPlaybackSession();
    if (!session) {
      clearPlaybackSession();
      return;
    }
    const found = findItemById(session.item.id) || state.history.find((h) => h.id === session.item.id);
    const item = found ? { ...session.item, ...found } : session.item;
    state.customItemsById.set(item.id, item);
    openPlayer(item, { session, isRestore: true });
  }

  /* ==================== Hero Spotlight ==================== */
  function syncHeroItems() {
    if (state.sourceFilter !== 'all' && state.sourceFilter !== 'local' && state.discoverItems.length > 0) {
      const candidates = state.discoverItems.filter((item) => item.backdrop || item.poster).slice(0, 6);
      if (candidates.length > 0) {
        state.heroItems = candidates;
        state.heroIndex = 0;
        renderHero();
        return;
      }
    }
    state.heroItems = CATALOG.filter((item) => item.featured);
    state.heroIndex = 0;
    renderHero();
  }

  function renderHero() {
    const items = state.heroItems;
    if (!items.length) return;
    const item = items[state.heroIndex % items.length];

    const bg = item.backdrop || item.poster;
    dom.heroBackdrop.style.backgroundImage = bg ? `url("${bg}")` : 'none';
    dom.heroTypeBadge.textContent = item.type === 'serial' ? 'Serie' : 'Película';
    dom.heroTitle.textContent = item.title;
    dom.heroRating.textContent = item.rating ? `★ ${item.rating}` : '★ Destacado';
    dom.heroYear.textContent = item.year || '';
    dom.heroDuration.textContent = item.duration || '';
    dom.heroCategories.textContent = (item.categories || []).filter((c) => c !== 'Tendencias').join(' · ');
    dom.heroSynopsis.textContent = item.synopsis || '';

    const isFav = state.favorites.has(item.id);
    dom.heroFavBtn.classList.toggle('is-saved', isFav);
    dom.heroFavBtn.querySelector('span').textContent = isFav ? 'En Mi Lista' : 'Mi Lista';

    dom.heroDots.innerHTML = items
      .map(
        (_, idx) =>
          `<button type="button" class="hero-dot ${idx === state.heroIndex ? 'active' : ''}" data-hero-dot="${idx}" aria-label="Destacado ${idx + 1}"></button>`
      )
      .join('');
  }

  function startHeroRotation() {
    stopHeroRotation();
    state.heroTimer = setInterval(() => {
      if (!dom.playerModal.classList.contains('hidden')) return;
      state.heroIndex = (state.heroIndex + 1) % state.heroItems.length;
      renderHero();
    }, 7500);
  }

  function stopHeroRotation() {
    if (state.heroTimer) {
      clearInterval(state.heroTimer);
      state.heroTimer = null;
    }
  }

  /* ==================== Category Rail, Select & Hamburger List ==================== */
  function renderCategoryRail() {
    const snowSvg = `
      <svg class="cat-snow-cap" preserveAspectRatio="none" viewBox="0 0 100 14" fill="none" aria-hidden="true">
        <path d="M2 11C12 2 32 1 52 5C72 9 86 2 98 11C84 13 64 10 46 12C28 14 12 12 2 11Z" fill="#f8fafc"/>
      </svg>`;

    const pillsHtml = CATEGORIES.map((cat) => {
      const active = cat.id === state.category;
      const prefix = cat.id === 'Navidad' ? '🎄 ' : '';
      return `<button type="button" role="tab" aria-selected="${active}" class="cat-pill ${active ? 'active' : ''}" data-category="${escapeHtml(cat.id)}">${active ? snowSvg : ''}${prefix}${escapeHtml(cat.label)}</button>`;
    }).join('');

    if (dom.categoryRail) {
      dom.categoryRail.innerHTML = pillsHtml;
    }

    if (dom.hamburgerCategories) {
      dom.hamburgerCategories.innerHTML = CATEGORIES.map((cat) => {
        const active = cat.id === state.category;
        const prefix = cat.id === 'Navidad' ? '🎄 ' : '';
        return `<button type="button" class="cat-pill ${active ? 'active' : ''}" data-category="${escapeHtml(cat.id)}">${prefix}${escapeHtml(cat.label)}</button>`;
      }).join('');
    }

    if (dom.categorySelect) {
      dom.categorySelect.innerHTML = CATEGORIES.map((cat) => {
        const prefix = cat.id === 'Navidad' ? '🎄 ' : '';
        return `<option value="${escapeHtml(cat.id)}">${prefix}${escapeHtml(cat.label)}</option>`;
      }).join('');
      dom.categorySelect.value = state.category;
    }
  }

  /* ==================== Card & Section Builders ==================== */
  function getItemSourcesLabel(item) {
    if (Array.isArray(item.sources) && item.sources.length) return item.sources.join(' · ');
    if (item.source) return item.source;
    return 'Catálogo';
  }

  function createCardHtml(item, rankIdx = null, showRemove = false) {
    const isFav = state.favorites.has(item.id);
    const isSeries = item.type === 'serial';
    const savedProg = state.progress[item.id];
    const sourceLabel = getItemSourcesLabel(item);
    const sourceClass = sourceLabel.includes('TMDB')
      ? 'is-tmdb'
      : sourceLabel === 'Catálogo'
        ? 'is-local'
        : '';
    const metaRight =
      savedProg && savedProg.time > 15
        ? `⏱ ${formatSeconds(savedProg.time)}`
        : item.duration || (isSeries ? 'Serie' : 'Película');
    const playsCount = Number(item.totalPlays) || 0;
    const hasRank = Number.isInteger(rankIdx) && rankIdx > 0;

    return `
      <article class="media-card holiday-card ${hasRank ? 'has-rank' : ''}" data-open-id="${escapeHtml(item.id)}" data-open-type="${escapeHtml(item.type)}">
        <svg class="card-snow-cap" preserveAspectRatio="none" viewBox="0 0 200 20" fill="none" aria-hidden="true">
          <path d="M4 15C14 3 34 2 52 7C70 12 88 2 110 5C130 8 150 2 172 6C184 8 192 11 196 15C184 18 166 13 148 16C128 19 106 13 84 16C62 19 38 13 20 16C12 17 7 16 4 15Z" fill="#f8fafc"/>
        </svg>
        <svg class="card-holly" viewBox="0 0 40 24" fill="none" aria-hidden="true">
          <path d="M20 12 C14 4, 6 6, 4 13 C9 15, 14 15, 20 12 Z" fill="#15803d"/>
          <path d="M20 12 C26 4, 34 6, 36 13 C31 15, 26 15, 20 12 Z" fill="#166534"/>
          <circle cx="20" cy="11" r="3" fill="#dc2626"/>
          <circle cx="16.5" cy="14" r="2.6" fill="#ef4444"/>
          <circle cx="23.5" cy="14" r="2.6" fill="#ef4444"/>
        </svg>
        <div class="poster-box">
          ${item.poster
        ? `<img src="${escapeHtml(item.poster)}" alt="${escapeHtml(item.title)}" loading="lazy" onerror="this.style.display='none';this.nextElementSibling.classList.remove('hidden');" />
                 <div class="poster-fallback hidden">${escapeHtml(item.title)}</div>`
        : `<div class="poster-fallback">${escapeHtml(item.title)}</div>`
      }
          ${hasRank ? `<span class="card-rank-pill">#${rankIdx}</span>` : ''}
          <div class="card-badges">
            <span class="badge-type ${isSeries ? 'is-series' : ''}">${isSeries ? 'Serie' : 'Película'}</span>
            ${item.rating ? `<span class="badge-rating">★ ${escapeHtml(item.rating)}</span>` : ''}
          </div>
          ${playsCount > 0 && hasRank ? `<span class="card-plays-pill">🔥 ${playsCount} ${playsCount === 1 ? 'vista' : 'vistas'}</span>` : ''}
          <span class="card-source-badge ${sourceClass}" title="Origen: ${escapeHtml(sourceLabel)}">${escapeHtml(sourceLabel)}</span>
          <div class="card-hover-play">
            <span class="play-circle" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor">
                <path d="M8 5.14v14l11-7-11-7z"/>
              </svg>
            </span>
          </div>
          <button type="button" class="card-fav-btn ${isFav ? 'is-fav' : ''}" data-fav-id="${escapeHtml(item.id)}" title="${isFav ? 'Quitar de Mi Lista' : 'Agregar a Mi Lista'}" aria-label="Guardar en Mi Lista">
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/>
            </svg>
          </button>
          ${showRemove ? `<button type="button" class="card-remove-btn" data-remove-history="${escapeHtml(item.id)}" title="Quitar de Seguir viendo" aria-label="Quitar de Seguir viendo">
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.5">
              <path d="M6 6l12 12M18 6L6 18"/>
            </svg>
          </button>` : ''}
        </div>
        <div class="card-body">
          <h3 class="card-title" title="${escapeHtml(item.title)}">${escapeHtml(item.title)}</h3>
          <div class="card-meta">
            <span>${escapeHtml(item.year || '—')}</span>
            <span>${escapeHtml(metaRight)}</span>
          </div>
        </div>
      </article>
    `;
  }

  function sortItems(items) {
    const arr = [...items];
    if (state.sort === 'year_desc') {
      arr.sort((a, b) => (Number(b.year) || 0) - (Number(a.year) || 0));
    } else if (state.sort === 'rating_desc') {
      arr.sort((a, b) => (parseFloat(b.rating) || 0) - (parseFloat(a.rating) || 0));
    } else if (state.sort === 'title_asc') {
      arr.sort((a, b) => a.title.localeCompare(b.title, 'es'));
    }
    return arr;
  }

  function parseDirectIdInput(raw) {
    const trimmed = raw.trim();
    const urlMatch = trimmed.match(/playlatinsrc\.co\/(?:custom\/)?(movie|serial)\/(tt\d{5,10}|\d{1,10})/i);
    if (urlMatch) {
      return { id: urlMatch[2].toLowerCase(), type: urlMatch[1].toLowerCase() };
    }
    const imdbMatch = trimmed.match(/^(tt\d{5,10})$/i);
    if (imdbMatch) {
      return { id: imdbMatch[1].toLowerCase(), type: null };
    }
    const tmdbMatch = trimmed.match(/^(\d{2,10})$/);
    if (tmdbMatch) {
      return { id: tmdbMatch[1], type: null, isTmdb: true };
    }
    return null;
  }

  function normType(type) {
    return String(type || '').toLowerCase() === 'serial' ? 'serial' : 'movie';
  }

  function isMediaCompleted(id, type) {
    if (!id) return false;
    if (normType(type) !== 'movie') return false;
    const list = state.watchedEpisodes[id];
    return Array.isArray(list) && list.length > 0;
  }

  // La categoría Navidad combina el catálogo local con las películas del
  // Calendario de Adviento (que tienen metadata completa pero no están en CATALOG).
  function getNavidadItems() {
    const base = CATALOG.filter((item) => (item.categories || []).includes('Navidad'));
    const seen = new Set(base.map((i) => i.id));
    const extras = ADVENT_CALENDAR
      .filter((a) => a && a.id && !seen.has(a.id))
      .map(({ day, ...rest }) => rest);
    return [...base, ...extras];
  }

  function buildRecommendations(limit = 16) {
    if (!state.auth?.user) return [];
    const catCount = new Map();
    const bump = (cats) => {
      (Array.isArray(cats) ? cats : []).forEach((c) => {
        const k = String(c || '').trim().toLowerCase();
        if (k) catCount.set(k, (catCount.get(k) || 0) + 1);
      });
    };
    state.history.forEach((h) => bump(h?.categories));
    state.favorites.forEach((id) => bump(state.customItemsById.get(id)?.categories));
    if (!catCount.size) return [];

    const seen = new Set(state.history.map((h) => h?.id).filter(Boolean));
    state.favorites.forEach((id) => seen.add(id));

    const pool = new Map();
    (Array.isArray(CATALOG) ? CATALOG : []).forEach((i) => pool.set(i.id, i));
    (state.discoverItems || []).forEach((i) => pool.set(i.id, i));
    state.customItemsById.forEach((v, k) => pool.set(k, v));
    (state.topPlayedItems || []).forEach((i) => pool.set(i.id, i));

    const scored = [];
    pool.forEach((item) => {
      if (!item?.id || seen.has(item.id)) return;
      let score = 0;
      (Array.isArray(item.categories) ? item.categories : []).forEach((c) => {
        const k = String(c || '').trim().toLowerCase();
        if (catCount.has(k)) score += 3 + catCount.get(k);
      });
      if (score <= 0) return;
      const rating = parseFloat(String(item.rating || '').replace(',', '.')) || 0;
      scored.push({ item, score: score + Math.min(rating, 10) * 0.5 });
    });
    scored.sort((a, b) => (b.score - a.score) || String(b.item.year || '').localeCompare(String(a.item.year || '')));
    return scored.slice(0, limit).map((s) => s.item);
  }

  function renderCatalog() {
    const query = state.searchQuery.trim();
    const isBrowseHome = state.section === 'all' && state.category === 'Todas' && !query;
    dom.heroSection.classList.toggle(
      'hidden',
      Boolean(query) || state.section === 'favorites' || state.section === 'discover'
    );
    if (dom.discoverKindWrap) {
      dom.discoverKindWrap.classList.toggle('hidden', state.section !== 'discover' || Boolean(query));
    }

    // Home view: horizontal carousels (History + Live Discover + Categories)
    if (isBrowseHome) {
      const blocks = [];

      const continueItems = state.history.filter((h) => !isMediaCompleted(h?.id, h?.type));
      if (continueItems.length > 0) {
        blocks.push(renderCarouselSection('Seguir viendo', continueItems, null, 'history', '', false, true));
      }

      const recommendations = buildRecommendations();
      if (recommendations.length >= 4) {
        blocks.push(renderCarouselSection('✨ Recomendados para ti', recommendations, null, 'for-you', 'Para ti'));
      }

      if (state.topPlayedItems.length > 0) {
        blocks.push(
          renderCarouselSection(
            '🏆 Top más vistas en PelisStart',
            state.topPlayedItems,
            null,
            'community-top',
            'Comunidad',
            true
          )
        );
      }

      if (state.sourceFilter !== 'all' && state.sourceFilter !== 'local') {
        if (state.isLoadingDiscover) {
          dom.catalogContainer.innerHTML =
            blocks.join('') +
            `<div class="section-block"><div class="section-header"><div class="section-title-wrap"><h2 class="section-title">Catálogo en vivo · ${escapeHtml(state.sourceFilter)}</h2><span class="section-count">Cargando…</span></div></div></div>` +
            renderSkeletonGrid(8);
          return;
        }
        if (state.discoverSearchOnly) {
          dom.catalogContainer.innerHTML =
            blocks.join('') +
            `<div class="empty-state"><h3>Fuente seleccionada: ${escapeHtml(state.sourceFilter)}</h3><p>Esta API funciona por búsqueda directa. Escribe el título de una película o serie en el buscador superior para consultarla en <strong>${escapeHtml(state.sourceFilter)}</strong>.</p></div>`;
          return;
        }
        const liveItems = sortItems(state.discoverItems);
        if (liveItems.length > 0) {
          blocks.push(`
            <div class="section-block">
              <div class="section-header">
                <div class="section-title-wrap">
                  <h2 class="section-title">Catálogo en vivo · ${escapeHtml(state.sourceFilter)}</h2>
                  <span class="section-count">${liveItems.length} títulos</span>
                  <span class="source-tag">${escapeHtml(state.sourceFilter)}</span>
                </div>
              </div>
              <div class="media-grid">
                ${liveItems.map((item) => createCardHtml(item)).join('')}
              </div>
            </div>
          `);
        } else {
          blocks.push(`<div class="empty-state"><h3>Sin resultados de ${escapeHtml(state.sourceFilter)}</h3><p>Verifica que la API esté configurada en <strong>APIs</strong> o cambia el selector a <strong>Todas las APIs</strong>.</p></div>`);
        }
        dom.catalogContainer.innerHTML = blocks.join('');
        return;
      }

      const rowCategories = CATEGORIES.filter((c) => c.id !== 'Todas');
      for (const cat of rowCategories) {
        const items = sortItems(cat.id === 'Navidad' ? getNavidadItems() : CATALOG.filter((item) => item.categories.includes(cat.id)));
        if (items.length > 0) {
          blocks.push(renderCarouselSection(cat.label, items, cat.id, cat.id));
        }
      }

      dom.catalogContainer.innerHTML = blocks.join('');
      return;
    }

    // Live Discover Grid View
    if (state.section === 'discover' && !query) {
      if (state.isLoadingDiscover) {
        dom.catalogContainer.innerHTML =
          `<div class="section-block"><div class="section-header"><div class="section-title-wrap"><h2 class="section-title">Explorando…</h2><span class="section-count">Página ${state.page} · cargando títulos</span></div></div></div>` +
          renderSkeletonGrid(18);
        return;
      }

      const items = sortItems(state.discoverItems);
      const sourceText = state.discoverSources.length ? state.discoverSources.join(' + ') : 'APIs Públicas';
      dom.catalogContainer.innerHTML = items.length
        ? `
            <div class="section-block">
              <div class="section-header">
                <div class="section-title-wrap">
                  <h2 class="section-title">${state.discoverKind === 'top' ? 'Mejor valoradas en vivo' : 'Tendencias globales en vivo'
        }${state.category !== 'Todas' ? ` · ${escapeHtml(state.category)}` : ''}</h2>
                  <span class="section-count">Página ${state.page} de ${state.totalPages} · ${items.length} títulos</span>
                  <span class="source-tag">${escapeHtml(sourceText)}</span>
                </div>
              </div>
              <div class="media-grid">
                ${items.map((item) => createCardHtml(item)).join('')}
              </div>
              ${renderPaginationBar(state.page, state.totalPages)}
            </div>
          `
        : `
            <div class="empty-state">
              <h3>No se pudieron cargar resultados en vivo</h3>
              <p>Verifica tu conexión a internet o abre el panel de <strong>APIs</strong> para revisar la configuración.</p>
            </div>
          `;
      return;
    }

    // Filtered / Search / Favorites Grid View
    const isApiGridView = !query && state.section !== 'favorites';
    const isExternalSourceOnly = state.sourceFilter !== 'all' && state.sourceFilter !== 'local';
    if (isApiGridView && state.isLoadingDiscover) {
      dom.catalogContainer.innerHTML =
        `<div class="section-block"><div class="section-header"><div class="section-title-wrap"><h2 class="section-title">Cargando ${escapeHtml(state.category === 'Todas' ? 'catálogo' : state.category)}…</h2><span class="section-count">Página ${state.page}</span></div></div></div>` +
        renderSkeletonGrid(18);
      return;
    }

    let localPool = CATALOG;
    if (isApiGridView && (isExternalSourceOnly || state.page > 1 || state.category !== 'Todas' || state.section === 'movie' || state.section === 'serial')) {
      if (state.sourceFilter === 'all' && state.page === 1) {
        const merged = new Map();
        state.discoverItems.forEach((item) => merged.set(item.id, item));
        CATALOG.forEach((item) => {
          if (!merged.has(item.id)) merged.set(item.id, item);
        });
        localPool = Array.from(merged.values());
      } else {
        localPool = state.discoverItems;
      }
    } else if (isExternalSourceOnly && query) {
      localPool = [];
    }

    if (state.section === 'movie') {
      localPool = localPool.filter((i) => i.type === 'movie');
    } else if (state.section === 'serial') {
      localPool = localPool.filter((i) => i.type === 'serial');
    } else if (state.section === 'favorites') {
      const favIds = Array.from(state.favorites);
      localPool = favIds.map((id) => findItemById(id) || state.history.find((h) => h.id === id)).filter(Boolean);
    }

    if (state.category !== 'Todas') {
      localPool = localPool.filter((i) => (i.categories || []).includes(state.category));
    }

    if (state.category === 'Navidad') {
      const have = new Set(localPool.map((i) => i.id));
      ADVENT_CALENDAR.forEach((a) => {
        if (a && a.id && !have.has(a.id)) {
          const { day, ...rest } = a;
          localPool.push(rest);
          have.add(a.id);
        }
      });
    }

    if (query) {
      const qNorm = normalizeText(query);
      localPool = localPool.filter(
        (i) =>
          normalizeText(i.title).includes(qNorm) ||
          normalizeText(i.id).includes(qNorm) ||
          (i.categories || []).some((c) => normalizeText(c).includes(qNorm))
      );
    }

    localPool = sortItems(localPool);

    let effectiveTotalPages = state.totalPages;
    let displayPool = localPool;
    if (state.section === 'favorites') {
      const perPage = 24;
      effectiveTotalPages = Math.max(1, Math.ceil(localPool.length / perPage));
      const safePage = Math.min(state.page, effectiveTotalPages);
      displayPool = localPool.slice((safePage - 1) * perPage, safePage * perPage);
    }

    let headingTitle = 'Resultados';
    if (!query) {
      if (state.section === 'favorites') headingTitle = 'Mi Lista';
      else if (state.section === 'movie')
        headingTitle = state.category === 'Todas' ? 'Todas las Películas' : `Películas · ${state.category}`;
      else if (state.section === 'serial')
        headingTitle = state.category === 'Todas' ? 'Todas las Series' : `Series · ${state.category}`;
      else headingTitle = state.category === 'Todas' ? 'Todo el catálogo' : state.category;
    } else {
      headingTitle = `En el catálogo local para "${query}"`;
    }

    let html = '';

    // Direct IMDb / TMDB ID / PlayLatinSRC URL card
    const directId = query ? parseDirectIdInput(query) : null;
    if (directId) {
      const idKindLabel = directId.isTmdb ? 'TMDB' : 'IMDb';
      html += `
        <div class="section-block">
          <div class="section-header">
            <div class="section-title-wrap">
              <h2 class="section-title">Reproducción directa por ID de ${idKindLabel}</h2>
              <span class="section-count">${escapeHtml(directId.id)}</span>
            </div>
          </div>
          <div class="empty-state" style="padding:24px;">
            <h3>Abrir <code>${escapeHtml(directId.id)}</code> en PlayLatinSRC</h3>
            <p>PlayLatinSRC acepta tanto IDs de IMDb (<code>tt...</code>) como IDs numéricos de TMDB.</p>
            <div class="hero-actions">
              ${directId.type !== 'serial'
          ? `<button type="button" class="btn btn-play btn-sm" data-direct-id="${escapeHtml(directId.id)}" data-direct-type="movie">Abrir como Película</button>`
          : ''
        }
              ${directId.type !== 'movie'
          ? `<button type="button" class="btn btn-glass btn-sm" data-direct-id="${escapeHtml(directId.id)}" data-direct-type="serial">Abrir como Serie</button>`
          : ''
        }
            </div>
          </div>
        </div>
      `;
    }

    // Con búsqueda activa solo se muestran los resultados globales (multi-API);
    // localPool se sigue calculando para deduplicar y el estado vacío.
    if (displayPool.length > 0 && !query) {
      const countText =
        effectiveTotalPages > 1
          ? `Página ${state.page} de ${effectiveTotalPages} · ${displayPool.length} título${displayPool.length === 1 ? '' : 's'}`
          : `${displayPool.length} título${displayPool.length === 1 ? '' : 's'}`;
      html += `
        <div class="section-block">
          <div class="section-header">
            <div class="section-title-wrap">
              <h2 class="section-title">${escapeHtml(headingTitle)}</h2>
              <span class="section-count">${countText}</span>
            </div>
          </div>
          <div class="media-grid">
            ${displayPool.map((item) => createCardHtml(item)).join('')}
          </div>
          ${renderPaginationBar(state.page, effectiveTotalPages)}
        </div>
      `;
    } else if (!query) {
      html += `
        <div class="empty-state">
          <h3>${state.section === 'favorites' ? 'Tu lista está vacía' : 'No hay títulos en esta categoría'}</h3>
          <p>${state.section === 'favorites'
          ? 'Guarda películas o series haciendo clic en el corazón de cualquier tarjeta para verlas aquí.'
          : 'Prueba cambiando de categoría o limpiando los filtros.'
        }</p>
        </div>
      `;
    }

    // Remote Multi-API Search Results
    if (query) {
      if (state.isSearchingRemote) {
        html += `
          <div class="section-block">
            <div class="search-status">
              <span class="spinner" aria-hidden="true"></span>
              <span>Buscando en IMDb, Cinemeta, TVmaze y APIs conectadas...</span>
            </div>
          </div>
        `;
      } else {
        const localIds = new Set(localPool.map((i) => i.id));
        const extraRemote = state.remoteResults.filter((r) => !localIds.has(r.id));

        if (extraRemote.length > 0) {
          extraRemote.forEach((r) => state.customItemsById.set(r.id, r));
          const sourcesLabel = state.remoteSources.length ? state.remoteSources.join(' · ') : 'APIs externas';
          html += `
            <div class="section-block">
              <div class="section-header">
                <div class="section-title-wrap">
                  <h2 class="section-title">Resultados globales</h2>
                  <span class="section-count">${extraRemote.length} encontrados</span>
                  <span class="source-tag">${escapeHtml(sourcesLabel)}</span>
                </div>
              </div>
              <div class="media-grid">
                ${extraRemote.map((item) => createCardHtml(item)).join('')}
              </div>
            </div>
          `;
        } else if (!directId) {
          html += `
            <div class="empty-state">
              <h3>No encontramos resultados para "${escapeHtml(query)}"</h3>
              <p>Intenta con el título original en inglés o español, o pega directamente el ID de IMDb (<code>tt0108778</code>) o TMDB.</p>
            </div>
          `;
        }
      }
    }

    dom.catalogContainer.innerHTML = html;
  }

  function renderPaginationBar(currentPage, totalPages) {
    if (!totalPages || totalPages <= 1) return '';
    const pages = [];
    if (totalPages <= 9) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      pages.push(1);
      if (currentPage > 4) pages.push('...');
      const start = Math.max(2, currentPage - 2);
      const end = Math.min(totalPages - 1, currentPage + 2);
      for (let i = start; i <= end; i++) pages.push(i);
      if (currentPage < totalPages - 3) pages.push('...');
      pages.push(totalPages);
    }

    const buttonsHtml = pages
      .map((p) =>
        p === '...'
          ? `<span class="page-ellipsis">…</span>`
          : `<button type="button" class="page-btn ${p === currentPage ? 'active' : ''}" data-page="${p}">${p}</button>`
      )
      .join('');

    return `
      <nav class="pagination-bar" aria-label="Paginación de resultados">
        <button type="button" class="page-btn page-nav" data-page="${currentPage - 1}" ${currentPage <= 1 ? 'disabled' : ''}>‹ Anterior</button>
        <div class="page-numbers">${buttonsHtml}</div>
        <button type="button" class="page-btn page-nav" data-page="${currentPage + 1}" ${currentPage >= totalPages ? 'disabled' : ''}>Siguiente ›</button>
        <form class="page-jump-form" data-page-jump>
          <span>Ir a:</span>
          <input type="number" min="1" max="${totalPages}" value="${currentPage}" aria-label="Ir a página" />
          <button type="submit" class="page-btn">Ir</button>
        </form>
      </nav>
    `;
  }

  function renderSkeletonGrid(count = 12) {
    const cards = Array.from(
      { length: count },
      () => `<div class="skeleton-card" aria-hidden="true">
        <div class="sk sk-poster"></div>
        <div class="sk sk-line sk-line-title"></div>
        <div class="sk sk-line sk-line-meta"></div>
      </div>`
    ).join('');
    return `<div class="section-block"><div class="media-grid">${cards}</div></div>`;
  }

  function renderCarouselSection(title, items, categoryLink, rowId, sourceBadge = '', ranked = false, allowRemove = false) {
    const flakeSvg = `<svg class="carousel-snowflake" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2v20M2 12h20M4.93 4.93l14.14 14.14M19.07 4.93 4.93 19.07"/></svg>`;
    return `
      <div class="section-block">
        <div class="section-header">
          <div class="section-title-wrap">
            <h2 class="section-title">${escapeHtml(title)}</h2>
            <span class="section-count">${items.length}</span>
            ${sourceBadge ? `<span class="source-tag">${escapeHtml(sourceBadge)}</span>` : ''}
          </div>
          <div class="section-actions">
            ${categoryLink
        ? `<button type="button" class="see-all-btn" data-see-all="${escapeHtml(categoryLink)}">Ver todo →</button>`
        : ''
      }
            <button type="button" class="carousel-nav-btn" data-scroll-row="${escapeHtml(rowId)}" data-scroll-dir="-1" aria-label="Anterior">‹${flakeSvg}</button>
            <button type="button" class="carousel-nav-btn" data-scroll-row="${escapeHtml(rowId)}" data-scroll-dir="1" aria-label="Siguiente">›${flakeSvg}</button>
          </div>
        </div>
        <div class="media-row" data-row-id="${escapeHtml(rowId)}">
          ${items.map((item, idx) => createCardHtml(item, ranked ? idx + 1 : null, allowRemove)).join('')}
        </div>
      </div>
    `;
  }

  /* ==================== Explore (taste-based random) ==================== */
  const EXPLORE_EXCLUDED_CATEGORIES = new Set(['Todas', 'Tendencias']);

  function getExploreCategoryWeights() {
    const validIds = new Set(CATEGORIES.map((c) => c.id));
    const weights = new Map();
    const addCategories = (cats, weight) => {
      for (const cat of cats || []) {
        if (EXPLORE_EXCLUDED_CATEGORIES.has(cat) || !validIds.has(cat)) continue;
        weights.set(cat, (weights.get(cat) || 0) + weight);
      }
    };
    state.history.forEach((entry) => addCategories(entry.categories, 2));
    for (const id of state.favorites) {
      const item = findItemById(id);
      if (item) addCategories(item.categories, 1);
    }
    return weights;
  }

  function pickExploreCategory() {
    const weights = getExploreCategoryWeights();
    const pool = weights.size
      ? Array.from(weights.entries())
      : CATEGORIES.filter((c) => !EXPLORE_EXCLUDED_CATEGORIES.has(c.id)).map((c) => [c.id, 1]);
    const total = pool.reduce((sum, [, w]) => sum + w, 0);
    let roll = Math.random() * total;
    for (const [cat, w] of pool) {
      roll -= w;
      if (roll <= 0) return cat;
    }
    return pool[pool.length - 1][0];
  }

  function pickExplorePage() {
    return 1 + Math.floor(Math.random() * 10);
  }

  /* ==================== Live Discover & Multi-API Search ==================== */
  async function loadDiscoverFeed(showSpinner = false) {
    if (state.sourceFilter === 'local') {
      state.discoverItems = [];
      state.discoverSources = [];
      state.discoverSearchOnly = false;
      state.isLoadingDiscover = false;
      syncHeroItems();
      renderCatalog();
      return;
    }

    if (showSpinner) {
      state.isLoadingDiscover = true;
      renderCatalog();
    }
    try {
      const params = new URLSearchParams({
        kind: state.discoverKind,
        type: state.section === 'movie' || state.section === 'serial' ? state.section : 'all',
        genre: state.category,
        source: state.sourceFilter,
        page: String(state.page),
      });
      const res = await fetch(`/api/discover?${params.toString()}`);
      const data = await res.json();
      if (data) {
        state.discoverSearchOnly = Boolean(data.searchOnly);
        state.discoverItems = Array.isArray(data.results) ? data.results : [];
        state.discoverSources = Array.isArray(data.sources) ? data.sources : [];
        state.totalPages = Math.max(1, Number(data.totalPages) || 1);
        state.page = Math.max(1, Number(data.page) || state.page);
        state.discoverItems.forEach((item) => state.customItemsById.set(item.id, item));
      }
    } catch {
      // Keep existing catalog gracefully
    } finally {
      state.isLoadingDiscover = false;
      syncHeroItems();
      renderCatalog();
    }
  }

  let searchDebounce = null;
  let searchReqCounter = 0;

  async function triggerRemoteSearch(query) {
    const trimmed = query.trim();
    if (trimmed.length < 2 || parseDirectIdInput(trimmed) || state.sourceFilter === 'local') {
      state.remoteResults = [];
      state.remoteSources = [];
      state.isSearchingRemote = false;
      renderCatalog();
      return;
    }

    const reqId = ++searchReqCounter;
    state.isSearchingRemote = true;
    trackSearch(trimmed);
    renderCatalog();

    try {
      const res = await fetch(
        `/api/search?q=${encodeURIComponent(trimmed)}&source=${encodeURIComponent(state.sourceFilter)}`
      );
      if (reqId !== searchReqCounter) return;
      const data = await res.json();
      state.remoteResults = Array.isArray(data.results) ? data.results : [];
      state.remoteSources = Array.isArray(data.sources) ? data.sources : [];
      if (state.remoteResults.length === 0) {
        trackEvent('search_empty', { query: trimmed });
      }
    } catch {
      if (reqId !== searchReqCounter) return;
      state.remoteResults = [];
      state.remoteSources = [];
    } finally {
      if (reqId === searchReqCounter) {
        state.isSearchingRemote = false;
        renderCatalog();
      }
    }
  }

  /* ==================== Player Modal & Enrichment ==================== */
  async function loadProviders() {
    try {
      const res = await fetch('/api/providers');
      const data = await res.json();
      if (data && Array.isArray(data.providers)) {
        state.providers = data.providers;
        const seen = new Set();
        const options = ['<option value="">Automático</option>'];
        for (const p of data.providers) {
          if (!p || !p.id || seen.has(p.id)) continue;
          seen.add(p.id);
          options.push(`<option value="${escapeHtml(p.id)}">${escapeHtml(p.name || p.id)}</option>`);
        }
        dom.providerSelect.innerHTML = options.join('');
        dom.providerSelect.value = state.modal?.item ? state.modal.provider || '' : state.defaultProvider || '';
      }
    } catch {
      // Keep default Automático option
    }
  }

  function buildEmbedUrl() {
    const { item, mode, embedApi, lang, season, episode, episodeSelected, provider, tmdbId, trailerYt } = state.modal;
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

    if (embedApi === 'moviemaster' || embedApi === 'facilitoplay') {
      const mmTmdb = tmdbId || item.tmdbId || '';
      if (!mmTmdb) {
        // Sin TMDB id el provider no puede resolver el título: cae a Embed69 como respaldo
        const epPad = String(e).padStart(2, '0');
        return isSeries
          ? `https://embed69.org/f/${encodeURIComponent(imdbOrId)}-${s}x${epPad}`
          : `https://embed69.org/f/${encodeURIComponent(imdbOrId)}`;
      }
      if (embedApi === 'moviemaster') {
        const mmLangMap = { latino: 'LAT', castellano: 'ESP', subtitulado: 'SUB' };
        const mmParams = new URLSearchParams({ color: 'e50914', autoplay: '1' });
        if (mmLangMap[lang]) mmParams.set('lang', mmLangMap[lang]);
        const mmBase = isSeries
          ? `https://api.moviemaster.lat/e/tv/${encodeURIComponent(mmTmdb)}/${s}/${e}`
          : `https://api.moviemaster.lat/e/movie/${encodeURIComponent(mmTmdb)}`;
        return `${mmBase}?${mmParams.toString()}`;
      }
      return isSeries
        ? `https://facilitoplay.com/e/serie/${encodeURIComponent(mmTmdb)}/${s}/${e}`
        : `https://facilitoplay.com/e/pelicula/${encodeURIComponent(mmTmdb)}`;
    }

    if (embedApi === 'unlimplay') {
      return isSeries
        ? `https://unlimplay.com/f/embed/tv/${encodeURIComponent(imdbOrId)}/${s}/${e}`
        : `https://unlimplay.com/f/embed/movie/${encodeURIComponent(imdbOrId)}`;
    }

    if (embedApi === 'superembed') {
      const seParams = new URLSearchParams({ video_id: imdbOrId });
      if (isSeries) {
        seParams.set('s', s);
        seParams.set('e', e);
      }
      return `https://multiembed.mov/?${seParams.toString()}`;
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

  function syncModalControls() {
    const { item, mode, embedApi, lang, trailerYt } = state.modal;
    const isSeries = item && item.type === 'serial';
    const isPlayLatin = embedApi === 'playlatinsrc';

    dom.embedApiSelect.value = embedApi;
    if (dom.modalLangGroup) {
      dom.modalLangGroup.classList.toggle('hidden', !isPlayLatin || mode === 'download');
    }
    dom.modalModeGroup.classList.toggle('hidden', !isPlayLatin || Boolean(isSeries));
    dom.downloadModeBtn.classList.toggle('hidden', Boolean(isSeries) || !isPlayLatin);
    dom.providerWrap.classList.toggle('hidden', !isPlayLatin || mode === 'download');
    dom.episodePicker.classList.toggle('hidden', !isSeries);
    dom.applyCustomBtn.classList.toggle('hidden', !isSeries);
    dom.customOptionsBar.classList.toggle('hidden', mode === 'download' || (!isPlayLatin && !isSeries));

    dom.trailerToggleBtn.classList.toggle('hidden', !trailerYt);
    dom.trailerToggleBtn.querySelector('span').textContent = mode === 'trailer' ? 'Volver al reproductor' : 'Ver tráiler';

    if (dom.modalLangTabs) {
      dom.modalLangTabs.querySelectorAll('.seg-btn').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.lang === lang);
      });
    }
    dom.modalModeTabs.querySelectorAll('.seg-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.mode === mode);
    });
  }

  function syncModalFavBtn() {
    if (!state.modal.item) return;
    const isFav = state.favorites.has(state.modal.item.id);
    dom.modalFavBtn.classList.toggle('is-saved', isFav);
    dom.modalFavBtn.querySelector('span').textContent = isFav ? 'En Mi Lista' : 'Guardar';
  }

  function modalNeedsTmdb() {
    const m = state.modal;
    return ['moviemaster', 'facilitoplay', 'vidlink'].includes(m.embedApi)
      && !(m.tmdbId || m.item?.tmdbId);
  }

  function refreshIframe() {
    if (state.modal.mode !== 'download') {
      dom.embedIframe.style.minHeight = '';
    }
    const url = buildEmbedUrl();
    // Sandbox anti-anuncios estricto (estilo Brave): bloquea window.open, popups y redirecciones
    // del marco principal. Solo se aplica a PlayLatinSRC: el resto de providers (Embed69,
    // EmbedMaster, BingeAPI, VidSrc, VidFast, VidCore, VidLink, 2Embed) usan popups o
    // window.open para cambiar de servidor o cargar el video y se romperían con sandbox.
    if (state.modal.embedApi === 'playlatinsrc') {
      dom.embedIframe.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms allow-presentation');
    } else {
      dom.embedIframe.removeAttribute('sandbox');
    }
    dom.embedIframe.src = url;
  }

  const metaCache = new Map(); // `${type}:${id}` -> { meta, ts }
  const metaInflight = new Set();
  const META_CACHE_TTL = 10 * 60 * 1000;

  function getCachedMeta(type, id) {
    const hit = metaCache.get(`${type}:${id}`);
    return hit && Date.now() - hit.ts < META_CACHE_TTL ? hit.meta : null;
  }

  // Precarga /api/meta al hacer hover sobre una card: cuando el usuario hace
  // click, el TMDB id ya está listo y MovieMaster/FacilitoPlay/VidLink cargan
  // el iframe sin esperar la respuesta de red.
  function prefetchMeta(item) {
    if (!item?.id) return;
    const key = `${item.type}:${item.id}`;
    if (getCachedMeta(item.type, item.id) || metaInflight.has(key)) return;
    metaInflight.add(key);
    fetch(`/api/meta?type=${encodeURIComponent(item.type)}&id=${encodeURIComponent(item.id)}`)
      .then((r) => r.json())
      .then((d) => {
        if (d?.meta) metaCache.set(key, { meta: d.meta, ts: Date.now() });
      })
      .catch(() => {})
      .finally(() => metaInflight.delete(key));
  }

  async function enrichModalMeta(item) {
    try {
      let meta = getCachedMeta(item.type, item.id);
      if (!meta) {
        const res = await fetch(`/api/meta?type=${encodeURIComponent(item.type)}&id=${encodeURIComponent(item.id)}`);
        const data = await res.json();
        meta = data?.meta;
        if (meta) metaCache.set(`${item.type}:${item.id}`, { meta, ts: Date.now() });
      }
      if (!meta || !state.modal.item || state.modal.item.id !== item.id) return;

      if (meta.tmdbId) {
        state.modal.tmdbId = meta.tmdbId;
        state.modal.tmdbPending = false;
        // Si ya cargó el fallback Embed69 (meta tardó >4s), NO recargar el iframe
        // a mitad de reproducción: eso causaba pantalla negra / congelones.
        if (!state.modal.tmdbFallback
          && ['vidlink', 'moviemaster', 'facilitoplay'].includes(state.modal.embedApi)) {
          refreshIframe();
        }
      }

      // Keep Spanish curated title/synopsis if item is from our local Spanish catalog unless TMDB provided Spanish
      const isCuratedLocal = CATALOG.some((c) => c.id === item.id);
      if ((!isCuratedLocal || meta.sources.includes('TMDB')) && meta.title) {
        dom.modalTitle.textContent = meta.title;
      }
      if ((!isCuratedLocal || meta.sources.includes('TMDB')) && meta.synopsis) {
        dom.modalSynopsis.textContent = meta.synopsis;
      }
      if (!item.poster && meta.poster) {
        dom.modalPoster.src = meta.poster;
        dom.modalPoster.classList.remove('hidden');
      }

      if (meta.trailerYt) {
        state.modal.trailerYt = meta.trailerYt;
        syncModalControls();
      }

      const chips = [];
      if (meta.imdbRating) chips.push(`<span class="rating-chip gold">IMDb ★ ${escapeHtml(meta.imdbRating)}</span>`);
      if (meta.rottenTomatoes) chips.push(`<span class="rating-chip">🍅 ${escapeHtml(meta.rottenTomatoes)}</span>`);
      if (meta.metacritic) chips.push(`<span class="rating-chip">Metacritic ${escapeHtml(meta.metacritic)}</span>`);
      if (meta.rated) chips.push(`<span class="rating-chip">${escapeHtml(meta.rated)}</span>`);
      if (meta.awards && meta.awards !== 'N/A') chips.push(`<span class="rating-chip">🏆 ${escapeHtml(meta.awards)}</span>`);
      if (meta.sources?.length) chips.push(`<span class="source-tag">${escapeHtml(meta.sources.join(' · '))}</span>`);

      if (chips.length) {
        dom.modalRatingsRow.innerHTML = chips.join('');
        dom.modalRatingsRow.classList.remove('hidden');
      }

      const creditParts = [];
      if (meta.director?.length) creditParts.push(`<strong>Dirección:</strong> ${escapeHtml(meta.director.slice(0, 3).join(', '))}`);
      if (meta.cast?.length) creditParts.push(`<strong>Reparto:</strong> ${escapeHtml(meta.cast.slice(0, 6).join(', '))}`);
      if (meta.country) creditParts.push(`<strong>País:</strong> ${escapeHtml(meta.country)}`);
      if (creditParts.length) {
        dom.modalCredits.innerHTML = creditParts.join(' &nbsp;·&nbsp; ');
        dom.modalCredits.classList.remove('hidden');
      }
    } catch {
      // Metadata enrichment is progressive
    }
  }

  function updateQuickEpNav() {
    if (!dom.currentEpLabel) return;
    const s = state.modal.season || 1;
    const e = state.modal.episode || 1;
    dom.currentEpLabel.textContent = `Temp ${s} · Ep ${e}`;
    if (dom.prevEpBtn) {
      dom.prevEpBtn.disabled = e <= 1 && s <= 1;
      dom.prevEpBtn.style.opacity = e <= 1 && s <= 1 ? '0.45' : '1';
    }
  }

  async function loadSeriesEpisodes(item) {
    if (dom.seriesQuickNav) dom.seriesQuickNav.classList.add('hidden');
    dom.seriesEpisodesPanel.classList.add('hidden');
    if (item.type !== 'serial') return;

    if (dom.seriesQuickNav) {
      dom.seriesQuickNav.classList.remove('hidden');
      updateQuickEpNav();
    }

    try {
      const res = await fetch(`/api/episodes?id=${encodeURIComponent(item.id)}`);
      const data = await res.json();
      if (!state.modal.item || state.modal.item.id !== item.id) return;
      if (!data?.seasons?.length) throw new Error('No seasons');

      state.modal.episodesData = data;
      const preferredSeason = Number(state.modal.activeSeason) || Number(state.modal.season) || 1;
      state.modal.activeSeason = data.seasons.includes(preferredSeason) ? preferredSeason : data.seasons[0];
      dom.episodesSourceBadge.textContent = (data.sources || []).join(' · ') || 'Guía de episodios';
      renderSeriesEpisodes();
      dom.seriesEpisodesPanel.classList.remove('hidden');
    } catch {
      // Fallback: selector numérico externo de episodios (1 a 24)
      state.modal.episodesData = {
        seasons: [1, 2, 3, 4, 5],
        episodesBySeason: {}
      };
      dom.episodesSourceBadge.textContent = 'Selector rápido';
      renderSeriesEpisodes();
      dom.seriesEpisodesPanel.classList.remove('hidden');
    }
  }

  function renderSeriesEpisodes() {
    const data = state.modal.episodesData;
    if (!data || !data.seasons?.length) return;

    dom.seasonTabs.innerHTML = data.seasons
      .map(
        (s) =>
          `<button type="button" class="season-tab-btn ${s === state.modal.activeSeason ? 'active' : ''}" data-season-tab="${s}">Temp ${s}</button>`
      )
      .join('');

    const eps = data.episodesBySeason?.[state.modal.activeSeason] || [];
    const watchedList = state.modal.item && Array.isArray(state.watchedEpisodes[state.modal.item.id])
      ? state.watchedEpisodes[state.modal.item.id]
      : [];

    if (!eps.length) {
      const s = state.modal.activeSeason || 1;
      dom.episodesGrid.innerHTML = `
        <div class="quick-ep-grid-wrap">
          <p class="quick-ep-help">Toca cualquier episodio para reproducirlo directamente sin menús internos:</p>
          <div class="quick-ep-grid">
            ${Array.from({ length: 24 }, (_, i) => i + 1)
              .map((epNum) => {
                const isCurrent =
                  state.modal.episodeSelected &&
                  Number(state.modal.season) === s &&
                  Number(state.modal.episode) === epNum;
                const isWatched = watchedList.includes(`${s}x${epNum}`);
                return `
                  <button type="button" class="ep-num-pill ${isCurrent ? 'active' : ''}" data-play-season="${s}" data-play-episode="${epNum}">
                    Ep ${epNum} ${isWatched ? '<span class="watched-dot">✓</span>' : ''}
                  </button>
                `;
              })
              .join('')}
          </div>
        </div>
      `;
      return;
    }

    dom.episodesGrid.innerHTML = eps
      .map((ep) => {
        const isCurrent =
          state.modal.episodeSelected &&
          Number(state.modal.season) === ep.season &&
          Number(state.modal.episode) === ep.episode;
        const isWatched = watchedList.includes(`${ep.season}x${ep.episode}`);
        return `
          <button type="button" class="ep-card ${isCurrent ? 'active' : ''}" data-play-season="${ep.season}" data-play-episode="${ep.episode}">
            ${ep.still
            ? `<img class="ep-thumb" src="${escapeHtml(ep.still)}" alt="E${ep.episode}" loading="lazy" onerror="this.style.display='none';this.nextElementSibling.classList.remove('hidden');" />
                   <div class="ep-thumb-fallback hidden">T${ep.season}·E${ep.episode}</div>`
            : `<div class="ep-thumb-fallback">T${ep.season}·E${ep.episode}</div>`
          }
            <div class="ep-info">
              <span class="ep-title">${ep.episode}. ${escapeHtml(ep.title)}</span>
              <span class="ep-sub">${escapeHtml(ep.overview || ep.airdate || `Temporada ${ep.season}`)}</span>
              ${isWatched ? '<span class="ep-watched-pill">✓ Visto</span>' : ''}
            </div>
          </button>
        `;
      })
      .join('');
  }

  function openPlayer(item, options = {}) {
    if (!item) return;
    const isSeries = item.type === 'serial';
    const restoreSession = options.session?.item?.id === item.id ? options.session : null;
    const histEntry = state.history.find((h) => h.id === item.id);
    const savedSeason = isSeries ? Math.max(1, Number(restoreSession?.season || histEntry?.lastSeason || 1)) : 1;
    const savedEp = isSeries ? Math.max(1, Number(restoreSession?.episode || histEntry?.lastEpisode || 1)) : 1;
    const hasSavedEpisode = isSeries && Boolean(histEntry && (histEntry.lastSeason > 1 || histEntry.lastEpisode > 1));
    const episodeSelected = isSeries
      ? restoreSession
        ? Boolean(restoreSession.episodeSelected) || savedSeason > 1 || savedEp > 1
        : hasSavedEpisode
      : false;

    state.modal.item = item;
    state.lastPlaybackTime = 0;
    state.lastPlaybackTick = 0;
    state.lastPlaybackPlaying = true;
    state.modal.mode = 'standard';
    state.modal.embedApi = 'moviemaster';
    state.modal.lang = restoreSession?.lang || state.defaultLang;
    state.modal.provider = restoreSession ? restoreSession.provider ?? state.defaultProvider : state.defaultProvider;
    state.modal.season = savedSeason;
    state.modal.episode = savedEp;
    state.modal.episodeSelected = episodeSelected;
    state.modal.tmdbId = item.tmdbId || restoreSession?.tmdbId || '';
    state.modal.trailerYt = item.trailerYt || restoreSession?.trailerYt || '';
    state.modal.episodesData = null;
    state.modal.activeSeason = savedSeason;
    dom.seasonInput.value = String(savedSeason);
    dom.episodeInput.value = String(savedEp);
    dom.providerSelect.value = state.modal.provider || '';
    dom.modalTypeBadge.textContent = isSeries ? 'Serie' : 'Película';
    dom.modalTitle.textContent = item.title;
    dom.modalPoster.onerror = () => dom.modalPoster.classList.add('hidden');
    dom.modalPoster.src = item.poster || '';
    dom.modalPoster.classList.toggle('hidden', !item.poster);

    dom.modalRatingsRow.innerHTML = '';
    dom.modalRatingsRow.classList.add('hidden');
    dom.modalCredits.innerHTML = '';
    dom.modalCredits.classList.add('hidden');
    dom.seriesEpisodesPanel.classList.add('hidden');

    const savedProg = state.progress[item.id];
    const progMatches = progressMatchesEpisode(savedProg, savedSeason, savedEp, isSeries);
    const resumeTime = restoreSession
      ? Math.max(0, Number(restoreSession.time) || 0)
      : progMatches
        ? Number(savedProg?.time) || 0
        : 0;
    if (resumeTime > 15) {
      dom.resumeBtn.classList.remove('hidden');
      dom.resumeBtn.querySelector('span').textContent = `Reanudar (${formatSeconds(resumeTime)})`;
    } else {
      dom.resumeBtn.classList.add('hidden');
    }

    const metaParts = [];
    if (item.rating) metaParts.push(`★ ${item.rating}`);
    if (item.year) metaParts.push(item.year);
    if (item.duration) metaParts.push(item.duration);
    if (item.categories && item.categories.length) {
      metaParts.push(item.categories.filter((c) => c !== 'Tendencias').join(', '));
    }
    dom.modalMetaRow.textContent = metaParts.join(' · ');
    dom.modalSynopsis.textContent = item.synopsis || 'Reproducción integrada desde PlayLatinSRC.';

    syncModalFavBtn();
    syncModalControls();
    if (modalNeedsTmdb()) {
      // Esperar el TMDB id de /api/meta antes de cargar el iframe: evita la doble
      // carga (fallback Embed69 -> provider real) que dejaba el player "trabado".
      state.modal.tmdbPending = true;
      state.modal.tmdbFallback = false;
      dom.embedIframe.src = 'about:blank';
      const pendingItem = item;
      setTimeout(() => {
        if (state.modal.item === pendingItem && state.modal.tmdbPending) {
          state.modal.tmdbPending = false;
          state.modal.tmdbFallback = true;
          refreshIframe();
        }
      }, 4000);
    } else {
      state.modal.tmdbPending = false;
      state.modal.tmdbFallback = false;
      refreshIframe();
    }
    state.pendingAutoSeek = null;
    if (restoreSession && state.modal.embedApi === 'playlatinsrc') {
      const seekTime = Math.max(0, Math.floor(Number(restoreSession.time) || 0));
      if (seekTime > 0) state.pendingAutoSeek = { itemId: item.id, time: seekTime };
    }
    enrichModalMeta(item);
    loadSeriesEpisodes(item);
    if (!options.isRestore) {
      recordHistory(item, { season: state.modal.season, episode: state.modal.episode, incrementPlay: true });
      trackMediaView(item);
    }
    markPlaybackSessionActive();
    savePlaybackSession({
      time: resumeTime,
      duration: restoreSession?.duration || savedProg?.duration || 0,
    });

    dom.playerModal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
    document.body.classList.add('player-open');
    window.__snowfall?.pause?.();
    syncPartyBtn();
    syncPartyLiveBar();
    syncPartyMediaHeartbeat();
  }

  function closePlayer() {
    dom.playerModal.classList.add('hidden');
    dom.embedIframe.src = 'about:blank';
    document.body.style.overflow = '';
    document.body.classList.remove('player-open');
    window.__snowfall?.resume?.();
    state.modal.item = null;
    state.pendingAutoSeek = null;
    clearPlaybackSession();
    if (dom.partyModal && !dom.partyModal.classList.contains('hidden')) {
      document.body.style.overflow = 'hidden';
    }
    stopMediaHeartbeat();
    state.lastPlaybackTime = 0;
    if (state.section === 'all' && state.category === 'Todas' && !state.searchQuery.trim()) {
      const scrollY = window.scrollY;
      renderCatalog();
      window.scrollTo(0, scrollY);
    }
  }

  /* ==================== PlayLatinSRC postMessage Listener ==================== */
  function handleMovieMasterMessage(data) {
    if (!state.modal.item) return;
    if (data === 'mm:ended') {
      const dur = state.lastMmDuration || 0;
      if (dur > 0) savePlaybackProgress(state.modal.item.id, dur, dur);
      return;
    }
    if (data && typeof data === 'object' && data.type === 'mm:time') {
      const cur = Number(data.currentTime || 0);
      const dur = Number(data.duration || 0);
      if (cur <= 0) return;
      state.lastMmDuration = dur;
      state.lastPlaybackTick = Date.now();
      state.lastPlaybackTime = cur;
      const nowTs = Date.now();
      if (nowTs - (state.lastProgressSaveAt || 0) >= 3000) {
        state.lastProgressSaveAt = nowTs;
        savePlaybackProgress(state.modal.item.id, cur, dur);
        if (nowTs - (state.lastPlaybackSessionSavedAt || 0) >= 2000) {
          savePlaybackSession({ time: cur, duration: dur });
        }
      }
    }
  }

  function handlePlayerMessage(event) {
    const raw = event.data;
    const isMmEvent =
      raw === 'mm:hello' ||
      raw === 'mm:ended' ||
      (raw && typeof raw === 'object' && typeof raw.type === 'string' && raw.type.indexOf('mm:') === 0);
    if (isMmEvent) {
      handleMovieMasterMessage(raw);
      return;
    }
    if (!raw || typeof raw !== 'object') return;

    // Auto-resize download embed iframe if PlayLatinSRC sends height
    if (event.data.playlatinsrcDlEmbed && event.data.height && state.modal.mode === 'download') {
      dom.embedIframe.style.minHeight = `${Math.max(360, Number(event.data.height))}px`;
      return;
    }

    const msgType = event.data.type || event.data.event || '';
    if (typeof msgType !== 'string' || !msgType.startsWith('playlatinsrc:')) return;
    if (!state.modal.item) return;

    if (msgType === 'playlatinsrc:ready') {
      flushPendingAutoSeek();
    } else if (msgType === 'playlatinsrc:play') {
      state.lastPlaybackPlaying = true;
      partyBroadcastPlayback('play');
      partyBroadcastTick(true);
      flushPendingAutoSeek();
    } else if (msgType === 'playlatinsrc:pause') {
      state.lastPlaybackPlaying = false;
      partyBroadcastPlayback('pause');
    } else if (msgType === 'playlatinsrc:sourceused') {
      const srcLabel = event.data.source || event.data.server || event.data.version || '';
      if (srcLabel && state.modal.item) {
        trackEvent('provider_use', {
          media_id: state.modal.item.id,
          media_type: state.modal.item.type === 'serial' ? 'serial' : 'movie',
          title: state.modal.item.title || state.modal.item.id,
          provider: String(srcLabel).slice(0, 48),
        });
      }
    } else if (msgType === 'playlatinsrc:timeupdate') {
      const cur = Number(event.data.currentTime ?? event.data.time ?? 0);
      const dur = Number(event.data.duration ?? 0);
      if (cur > 0) {
        const prevPlaybackTime = state.lastPlaybackTime || 0;
        const timeJump = cur - prevPlaybackTime;
        state.lastPlaybackTick = Date.now();
        state.lastPlaybackTime = cur;
        partyBroadcastTick();
        // Detecta seeks manuales (salto brusco) y los retransmite al instante
        if (Math.abs(timeJump) > 2.5) {
          partyBroadcastSeek(cur);
        }
        const nowTs = Date.now();
        if (nowTs - (state.lastProgressSaveAt || 0) >= 3000) {
          state.lastProgressSaveAt = nowTs;
          savePlaybackProgress(state.modal.item.id, cur, dur);
          if (nowTs - (state.lastPlaybackSessionSavedAt || 0) >= 2000) {
            savePlaybackSession({ time: cur, duration: dur });
          }
        }
      }
    } else if (msgType === 'playlatinsrc:error') {
      if (state.modal.item) {
        trackEvent('provider_error', {
          media_id: state.modal.item.id,
          media_type: state.modal.item.type === 'serial' ? 'serial' : 'movie',
          title: state.modal.item.title || state.modal.item.id,
          provider: state.modal.provider || state.defaultProvider || 'auto',
        });
      }
    } else if (msgType === 'playlatinsrc:close') {
      closePlayer();
    }
  }

  /* ==================== API Integrations Modal ==================== */
  async function loadApiConfig() {
    try {
      const res = await fetch('/api/config');
      const data = await res.json();
      if (!data?.integrations) return;
      state.apiStatus = data.integrations;
      syncApiBadges();
    } catch {
      // Ignore if offline
    }
  }

  function syncApiBadges() {
    const cfg = state.apiStatus;
    if (!cfg) return;

    const setBadge = (el, configured, masked) => {
      if (!el) return;
      el.className = `avail-badge ${configured ? 'ok' : 'warn'}`;
      el.textContent = configured ? `Conectada (${masked})` : 'Opcional';
    };

    setBadge(dom.tmdbStatusBadge, cfg.tmdb?.configured, cfg.tmdb?.masked);
    setBadge(dom.omdbStatusBadge, cfg.omdb?.configured, cfg.omdb?.masked);
    setBadge(dom.rapidStatusBadge, cfg.rapidapi?.configured, cfg.rapidapi?.masked);
    if (cfg.rapidapi?.host && !dom.rapidApiHostInput.value) {
      dom.rapidApiHostInput.value = cfg.rapidapi.host;
    }
  }

  function openApiModal() {
    dom.apiTestOutput.classList.add('hidden');
    dom.apiTestOutput.innerHTML = '';
    loadApiConfig();
    dom.apiModal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
  }

  function closeApiModal() {
    dom.apiModal.classList.add('hidden');
    document.body.style.overflow = '';
  }

  async function pullDeviceSync() {
    return initDeviceSync({
      getLocalTs: getLocalDataTs,
      onRemoteData: applyRemoteDeviceData,
    });
  }

  /* ==================== User Account Auth ==================== */
  function setAuthFeedback(el, message, type = 'error') {
    if (!el) return;
    el.textContent = message || '';
    el.classList.toggle('hidden', !message);
    el.classList.toggle('is-error', type === 'error');
    el.classList.toggle('is-success', type === 'success');
  }

  function isAdminViewer() {
    const email = String(state.auth?.user?.email || '').toLowerCase();
    if (email.startsWith('oscar.mejia2777')) return true;
    try {
      return Boolean(getAdminState()?.admin);
    } catch {
      return false;
    }
  }

  function updateAdminButtonVisibility() {
    const show = isAdminViewer();
    dom.adminBtn?.classList.toggle('hidden', !show);
    dom.mobileAdminBtn?.classList.toggle('hidden', !show);
  }

  function updateAuthButton() {
    updateAdminButtonVisibility();
    if (!dom.authBtn || !dom.authBtnLabel) return;
    const user = state.auth?.user;
    dom.authBtn.classList.toggle('is-authenticated', Boolean(user));
    dom.authBtnLabel.textContent = user ? String(user.email || 'Cuenta').split('@')[0] : 'Entrar';
    dom.authBtn.title = user ? `Sesión: ${user.email || 'cuenta'}` : 'Cuenta de usuario';
    if (dom.mobileAuthBtn) dom.mobileAuthBtn.classList.toggle('is-authenticated', Boolean(user));
    if (dom.mobileAuthBtnLabel) {
      dom.mobileAuthBtnLabel.textContent = user ? String(user.email || 'Cuenta').split('@')[0] : 'Entrar';
    }
    if (user) loadAuthDevices();
  }

  function switchAuthTab(tab) {
    const isLogin = tab === 'login';
    dom.authTabLogin?.classList.toggle('active', isLogin);
    dom.authTabRegister?.classList.toggle('active', !isLogin);
    dom.authLoginForm?.classList.toggle('hidden', !isLogin);
    dom.authRegisterForm?.classList.toggle('hidden', isLogin);
  }

  function openAuthModal() {
    if (!dom.authModal) return;
    if (state.auth?.user) {
      renderAuthAccountView(state.auth.user);
    } else {
      switchAuthTab('login');
      dom.authFormsView?.classList.remove('hidden');
      dom.authAccountView?.classList.add('hidden');
      setAuthFeedback(dom.authLoginFeedback, '');
      setAuthFeedback(dom.authRegisterFeedback, '');
    }
    if (dom.mobileMenu) dom.mobileMenu.classList.add('hidden');
    dom.authModal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
  }

  function closeAuthModal() {
    if (!dom.authModal) return;
    dom.authModal.classList.add('hidden');
    document.body.style.overflow = '';
  }

  function renderAuthAccountView(user) {
    if (!dom.authAccountView) return;
    dom.authFormsView?.classList.add('hidden');
    dom.authAccountView?.classList.remove('hidden');
    const name = user?.user_metadata?.display_name || user?.user_metadata?.username || user?.email || 'Usuario';
    const initial = String(name).trim().charAt(0).toUpperCase() || '?';
    if (dom.authAvatar) dom.authAvatar.textContent = initial;
    if (dom.authAccountName) dom.authAccountName.textContent = name;
    if (dom.authAccountEmail) dom.authAccountEmail.textContent = user?.email || '';
  }

  function accountMetaToItem(row, meta = {}) {
    return {
      id: row?.media_id || '',
      title: row?.title || meta.title || row?.media_id || '',
      type: row?.media_type === 'serial' ? 'serial' : 'movie',
      year: row?.year || meta.year || '',
      rating: row?.rating || meta.rating || '',
      duration: row?.duration || meta.duration || '',
      poster: row?.poster || meta.poster || '',
      backdrop: row?.backdrop || meta.backdrop || '',
      categories: Array.isArray(meta.categories) ? meta.categories : [],
      synopsis: meta.synopsis || '',
      imdbId: meta.imdbId || '',
      tmdbId: meta.tmdbId || '',
      trailerYt: meta.trailerYt || '',
      source: meta.source || '',
      sources: meta.sources || null,
      isDirect: Boolean(meta.isDirect),
    };
  }

  function applyAccountData(data, profileId = null) {
    state.favorites = new Set();
    state.history = [];
    state.progress = {};
    state.watchedEpisodes = {};

    const profiles = Array.isArray(data?.profiles) ? data.profiles : [];
    const principalId = profiles.find(p => String(p?.name || '').toLowerCase() === 'principal')?.id
      || profiles[0]?.id || null;
    const pid = profileId || principalId;
    const rowProfileId = (row) => row?.profile_id || principalId;
    const matchProfile = (row) => rowProfileId(row) === pid;
    state.profilesCache = profiles;
    state.subscriptionStatus = data?.profile?.subscription_status || 'free';

    (data?.favorites || []).filter(matchProfile).forEach((row) => {
      const item = accountMetaToItem(row, row?.metadata || {});
      if (!item.id) return;
      state.customItemsById.set(item.id, item);
      state.favorites.add(item.id);
    });

    const rows = (data?.history || [])
      .filter(matchProfile)
      .slice()
      .sort((a, b) => Date.parse(b.last_watched_at || 0) - Date.parse(a.last_watched_at || 0));

    state.history = rows.slice(0, 24).map((row) => {
      const meta = row.media_data || {};
      const item = accountMetaToItem(row, meta);
      state.customItemsById.set(item.id, item);
      return {
        ...item,
        lastSeason: Math.max(1, Number(row.last_season) || 1),
        lastEpisode: Math.max(1, Number(row.last_episode) || 1),
        watchedEpisodes: Array.isArray(row.watched_episodes) ? row.watched_episodes : [],
        ts: Date.parse(row.last_watched_at || '') || Number(meta.ts) || Date.now(),
      };
    });

    rows.forEach((row) => {
      const id = row.media_id;
      if (!id) return;
      if (Array.isArray(row.watched_episodes) && row.watched_episodes.length) {
        state.watchedEpisodes[id] = row.watched_episodes.slice(0, 400);
      }
      if (Number(row.progress_seconds) > 0) {
        state.progress[id] = {
          time: Math.max(0, Math.floor(Number(row.progress_seconds) || 0)),
          duration: Math.max(0, Math.floor(Number(row.duration_seconds) || 0)),
          season: Math.max(1, Number(row.last_season) || 1),
          episode: Math.max(1, Number(row.last_episode) || 1),
          updatedAt: Date.parse(row.last_watched_at || '') || Date.now(),
        };
      }
    });

    saveJson(STORAGE_KEYS.favorites, Array.from(state.favorites));
    saveJson(STORAGE_KEYS.history, state.history);
    saveJson(STORAGE_KEYS.progress, state.progress);
    saveJson(STORAGE_KEYS.watchedEps, state.watchedEpisodes);
    updateFavBadge();
    renderCatalog();
    if (state.modal?.item) syncModalFavBtn();
  }

  async function handleUserLogin(user, event = '') {
    state.auth.user = user;
    state.auth.ready = true;
    updateAuthButton();
    closeAuthModal();
    showToast(`Sesión iniciada como ${user?.email || 'usuario'}`);
    try {
      const profiles = await ensureAccountProfiles();
      const saved = state.activeProfile?.userId === user?.id
        ? profiles.find(p => p.id === state.activeProfile.id)
        : null;
      if (event === 'INITIAL_SESSION' && saved) {
        await finishLoginWithProfile(saved);
        return;
      }
      state.profilesManageMode = false;
      openProfilesModal(false);
    } catch {
      showToast('No se pudo cargar tu cuenta; se usará el modo invitado local');
    }
  }

  function handleUserLogout() {
    if (!state.auth.user) return;
    state.auth.user = null;
    state.auth.ready = false;
    state.activeProfile = null;
    state.profilesCache = [];
    state.profilesManageMode = false;
    state.profilesPendingSelect = null;
    state.subscriptionStatus = 'free';
    state.watchEventsSent = new Set();
    saveJson(STORAGE_KEYS.profile, null);
    closeProfilesModal();
    closeAuthModal();
    updateAuthButton();
    state.favorites = new Set();
    state.history = [];
    state.progress = {};
    state.watchedEpisodes = {};
    saveJson(STORAGE_KEYS.favorites, []);
    saveJson(STORAGE_KEYS.history, []);
    saveJson(STORAGE_KEYS.progress, {});
    saveJson(STORAGE_KEYS.watchedEps, {});
    updateFavBadge();
    renderCatalog();
    if (state.modal?.item) syncModalFavBtn();
    showToast('Sesión cerrada');
  }

  async function handleAuthChange({ event, user } = {}) {
    if (user && (event === 'INITIAL_SESSION' || event === 'SIGNED_IN')) {
      if (state.auth.user?.id !== user.id) {
        await handleUserLogin(user, event);
      }
    } else if (!user && state.auth.user && event !== 'TOKEN_REFRESHED') {
      handleUserLogout();
    }
    updateAuthButton();
  }

  function bindAuthEvents() {
    if (!dom.authBtn) return;
    dom.authBtn.addEventListener('click', openAuthModal);
    dom.mobileAuthBtn?.addEventListener('click', openAuthModal);
    dom.closeAuthModalBtn?.addEventListener('click', closeAuthModal);
    dom.authModalBackdrop?.addEventListener('click', closeAuthModal);
    dom.authTabLogin?.addEventListener('click', () => switchAuthTab('login'));
    dom.authTabRegister?.addEventListener('click', () => switchAuthTab('register'));

    dom.authLoginForm?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = dom.authLoginEmail?.value.trim() || '';
      const password = dom.authLoginPassword?.value || '';
      if (!email || !password) {
        setAuthFeedback(dom.authLoginFeedback, 'Escribe tu correo y contraseña.', 'error');
        return;
      }
      dom.authLoginBtn.disabled = true;
      setAuthFeedback(dom.authLoginFeedback, 'Entrando…', 'success');
      try {
        await signIn({ email, password });
        setAuthFeedback(dom.authLoginFeedback, '', 'success');
        if (dom.authLoginPassword) dom.authLoginPassword.value = '';
      } catch (err) {
        setAuthFeedback(dom.authLoginFeedback, err?.message || 'No se pudo iniciar sesión.', 'error');
      } finally {
        dom.authLoginBtn.disabled = false;
      }
    });

    dom.authRegisterForm?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = dom.authRegisterEmail?.value.trim() || '';
      const password = dom.authRegisterPassword?.value || '';
      const displayName = dom.authRegisterName?.value.trim() || '';
      if (!email || !password) {
        setAuthFeedback(dom.authRegisterFeedback, 'Escribe tu correo y contraseña.', 'error');
        return;
      }
      if (!dom.authAcceptTerms?.checked) {
        setAuthFeedback(dom.authRegisterFeedback, 'Debes aceptar los Términos y la Política de privacidad para crear una cuenta.', 'error');
        return;
      }
      dom.authRegisterBtn.disabled = true;
      setAuthFeedback(dom.authRegisterFeedback, 'Creando cuenta…', 'success');
      try {
        const result = await signUp({ email, password, displayName });
        try {
          localStorage.setItem(STORAGE_KEYS.termsAccepted, new Date().toISOString());
        } catch {
          // ignore
        }
        if (result?.needsConfirmation) {
          setAuthFeedback(dom.authRegisterFeedback, 'Cuenta creada. Confirma tu correo; un administrador aprobará tu acceso.', 'success');
          dom.authRegisterPassword.value = '';
        } else {
          setAuthFeedback(dom.authRegisterFeedback, 'Cuenta creada. Un administrador debe aprobarla antes de que puedas entrar.', 'success');
        }
      } catch (err) {
        setAuthFeedback(dom.authRegisterFeedback, err?.message || 'No se pudo crear la cuenta.', 'error');
      } finally {
        dom.authRegisterBtn.disabled = false;
      }
    });

    dom.authLogoutBtn?.addEventListener('click', async () => {
      try {
        await signOut();
      } catch {
        // Local cleanup still runs below.
      }
      handleUserLogout();
    });

    dom.authManageProfilesBtn?.addEventListener('click', () => {
      closeAuthModal();
      openProfilesModal(true);
    });
  }

  // ---------- Netflix-style profiles ----------

  const PROFILE_AVATARS = ['🍿', '🎬', '🐱', '🐶', '🦊', '🐼', '🐨', '🦁', '🐯', '🐸', '🐵', '👦', '👧', '🧒', '👨', '👩', '🧑', '🤖', '👽', '🎃', '🎄', '⭐', '🔥'];

  async function sha256Hex(text) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(text || '')));
    return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
  }

  async function ensureAccountProfiles() {
    if (state.profilesCache.length) return state.profilesCache;
    let profiles = await fetchUserProfiles();
    if (!profiles.length) {
      const created = await createUserProfile({ name: 'Principal', avatar: '🍿' });
      profiles = created ? [created] : [];
    }
    state.profilesCache = profiles;
    return profiles;
  }

  function pickActiveProfile(profiles, user) {
    const saved = state.activeProfile;
    if (saved?.userId === user?.id) {
      const found = profiles.find(p => p.id === saved.id);
      if (found) return found;
    }
    if (profiles.length === 1) return profiles[0];
    return null;
  }

  async function finishLoginWithProfile(profile) {
    state.activeProfile = {
      userId: state.auth.user?.id,
      id: profile.id,
      name: profile.name,
      avatar: profile.avatar,
      is_kids: Boolean(profile.is_kids),
    };
    saveJson(STORAGE_KEYS.profile, state.activeProfile);
    closeProfilesModal();
    const data = await loadAccountData();
    if (data?.profile && data.profile.approved === false) {
      state.auth.user = null;
      await signOut();
      showToast('Tu cuenta está pendiente de aprobación por el administrador.');
      return;
    }
    if (data) {
      applyAccountData(data, profile.id);
    } else {
      showToast('No se pudo cargar tu cuenta; se usará el modo invitado local');
    }
    registerCurrentDevice().catch(() => {});
    pruneWatchEvents(180).catch(() => {});
  }

  async function openProfilesModal(manage = false) {
    state.profilesManageMode = Boolean(manage);
    closeAuthModal();
    if (dom.mobileMenu) dom.mobileMenu.classList.add('hidden');
    if (dom.profilesModal) dom.profilesModal.classList.remove('hidden');
    if (!state.profilesCache.length) {
      state.profilesCache = await ensureAccountProfiles();
    }
    renderProfilesGrid();
  }

  function closeProfilesModal() {
    if (dom.profilesModal) dom.profilesModal.classList.add('hidden');
    resetProfileForm();
    if (dom.profilesPinBox) dom.profilesPinBox.classList.add('hidden');
    state.profilesPendingSelect = null;
  }

  function renderProfilesGrid() {
    const grid = dom.profilesGrid;
    if (!grid) return;
    grid.innerHTML = '';
    const profiles = state.profilesCache || [];
    if (!profiles.length) {
      grid.innerHTML = '<p class="profiles-empty">No hay perfiles todavía.</p>';
      return;
    }
    profiles.forEach(profile => grid.appendChild(profileCardEl(profile)));
  }

  function profileCardEl(profile) {
    const card = document.createElement('div');
    card.className = 'profile-card' + (state.activeProfile?.id === profile.id ? ' is-active' : '');
    card.innerHTML = `
      <span class="profile-avatar">${escapeHtml(profile.avatar || '🍿')}</span>
      <span class="profile-name">${escapeHtml(profile.name || 'Perfil')}</span>
      ${profile.is_kids ? '<span class="profile-badge">Kids</span>' : ''}
    `;
    card.addEventListener('click', () => selectProfile(profile));
    if (state.profilesManageMode) {
      const edit = document.createElement('button');
      edit.type = 'button';
      edit.className = 'profile-mini profile-edit';
      edit.textContent = '✎';
      edit.title = 'Editar';
      edit.addEventListener('click', (e) => { e.stopPropagation(); openProfileForm(profile); });
      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'profile-mini profile-del';
      del.textContent = '🗑';
      del.title = 'Eliminar';
      del.addEventListener('click', (e) => { e.stopPropagation(); deleteProfileById(profile); });
      card.append(edit, del);
    }
    return card;
  }

  async function selectProfile(profile) {
    if (!profile?.id) return;
    if (profile.pin_hash) {
      state.profilesPendingSelect = profile;
      if (dom.profilesPinBox) dom.profilesPinBox.classList.remove('hidden');
      if (dom.profilesPinInput) {
        dom.profilesPinInput.value = '';
        dom.profilesPinInput.focus();
      }
      setAuthFeedback(dom.profilesPinFeedback, '', '');
      return;
    }
    await finishLoginWithProfile(profile);
  }

  async function submitProfilePin() {
    const profile = state.profilesPendingSelect;
    const pin = dom.profilesPinInput?.value || '';
    if (!profile?.pin_hash) return;
    const hash = await sha256Hex(pin.trim());
    if (hash !== String(profile.pin_hash).toLowerCase()) {
      setAuthFeedback(dom.profilesPinFeedback, 'PIN incorrecto.', 'error');
      return;
    }
    state.profilesPendingSelect = null;
    if (dom.profilesPinBox) dom.profilesPinBox.classList.add('hidden');
    await finishLoginWithProfile(profile);
  }

  function renderAvatarPicker(selected = '🍿') {
    const wrap = dom.pfAvatarPicker;
    if (!wrap) return;
    wrap.innerHTML = '';
    PROFILE_AVATARS.forEach(av => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pf-avatar-opt' + (av === selected ? ' is-selected' : '');
      btn.textContent = av;
      btn.addEventListener('click', () => {
        if (dom.pfAvatarInput) dom.pfAvatarInput.value = av;
        wrap.querySelectorAll('.pf-avatar-opt').forEach(b => b.classList.remove('is-selected'));
        btn.classList.add('is-selected');
      });
      wrap.appendChild(btn);
    });
    if (dom.pfAvatarInput) dom.pfAvatarInput.value = selected;
  }

  function openProfileForm(profile = null) {
    if (!dom.profileForm) return;
    if (dom.pfEditId) dom.pfEditId.value = profile?.id || '';
    if (dom.pfName) dom.pfName.value = profile?.name || '';
    if (dom.pfKids) dom.pfKids.checked = Boolean(profile?.is_kids);
    if (dom.pfPin) {
      dom.pfPin.value = '';
      dom.pfPin.placeholder = profile ? 'PIN nuevo (vacío = mantener)' : 'PIN (opcional, 4-6 dígitos)';
    }
    renderAvatarPicker(profile?.avatar || '🍿');
    dom.profileForm.classList.remove('hidden');
    setAuthFeedback(dom.pfFeedback, '', '');
    dom.pfName?.focus();
  }

  function resetProfileForm() {
    if (dom.profileForm) dom.profileForm.classList.add('hidden');
    if (dom.pfEditId) dom.pfEditId.value = '';
    if (dom.pfName) dom.pfName.value = '';
    if (dom.pfKids) dom.pfKids.checked = false;
    if (dom.pfPin) dom.pfPin.value = '';
    setAuthFeedback(dom.pfFeedback, '', '');
    renderAvatarPicker('🍿');
  }

  async function saveProfileForm(e) {
    e.preventDefault();
    const editId = dom.pfEditId?.value || '';
    const name = (dom.pfName?.value || '').trim();
    const avatar = dom.pfAvatarInput?.value || '🍿';
    const isKids = Boolean(dom.pfKids?.checked);
    const pin = (dom.pfPin?.value || '').trim();
    if (!name) {
      setAuthFeedback(dom.pfFeedback, 'Escribe un nombre para el perfil.', 'error');
      return;
    }
    if (pin && !/^\d{4,6}$/.test(pin)) {
      setAuthFeedback(dom.pfFeedback, 'El PIN debe tener 4 a 6 dígitos.', 'error');
      return;
    }
    if (!editId && (state.profilesCache || []).length >= 5) {
      setAuthFeedback(dom.pfFeedback, 'Máximo 5 perfiles por cuenta.', 'error');
      return;
    }
    const pinHash = pin ? await sha256Hex(pin) : null;
    const ok = editId
      ? await updateUserProfile(editId, { name, avatar, isKids, ...(pinHash ? { pinHash } : {}) })
      : await createUserProfile({ name, avatar, isKids, pinHash: pinHash || '' });
    if (!ok) {
      setAuthFeedback(dom.pfFeedback, 'No se pudo guardar el perfil.', 'error');
      return;
    }
    state.profilesCache = await fetchUserProfiles();
    renderProfilesGrid();
    resetProfileForm();
    showToast(editId ? 'Perfil actualizado' : 'Perfil creado');
  }

  async function deleteProfileById(profile) {
    if (!profile?.id) return;
    if (!confirm(`¿Eliminar el perfil "${profile.name}"? Se borrarán sus favoritos e historial.`)) return;
    const ok = await deleteUserProfile(profile.id);
    if (!ok) {
      showToast('No se pudo eliminar el perfil', 'error');
      return;
    }
    if (state.activeProfile?.id === profile.id) {
      state.activeProfile = null;
      saveJson(STORAGE_KEYS.profile, null);
    }
    state.profilesCache = await fetchUserProfiles();
    renderProfilesGrid();
    showToast('Perfil eliminado');
  }

  function bindProfilesEvents() {
    dom.profilesModalBackdrop?.addEventListener('click', closeProfilesModal);
    dom.closeProfilesModalBtn?.addEventListener('click', closeProfilesModal);
    dom.profilesAddBtn?.addEventListener('click', () => openProfileForm(null));
    dom.profileForm?.addEventListener('submit', saveProfileForm);
    dom.pfCancelBtn?.addEventListener('click', resetProfileForm);
    dom.profilesPinBtn?.addEventListener('click', submitProfilePin);
    dom.profilesPinInput?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        submitProfilePin();
      }
    });
    renderAvatarPicker('🍿');
  }

  async function initUserAuth() {
    try {
      await initAuth(handleAuthChange);
      updateAuthButton();
    } catch {
      state.auth.ready = true;
      updateAuthButton();
    }
  }

  // ---------- Trusted devices ----------

  function deviceLabel() {
    const ua = navigator.userAgent || '';
    const browser = /Edg\//.test(ua) ? 'Edge' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'Navegador';
    const os = /Windows/.test(ua) ? 'Windows' : /Mac OS X/.test(ua) ? 'macOS' : /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iOS' : /Linux/.test(ua) ? 'Linux' : '';
    return [browser, os].filter(Boolean).join(' · ');
  }

  async function registerCurrentDevice() {
    if (!state.auth?.user) return;
    const deviceId = typeof getDeviceId === 'function' ? getDeviceId() : null;
    if (!deviceId) return;
    const trusted = Boolean(dom.authRememberDevice?.checked);
    await registerUserDevice({ deviceId, label: deviceLabel(), trusted });
  }

  async function loadAuthDevices() {
    if (!dom.authDevicesList) return;
    const devices = await listUserDevices();
    const currentId = typeof getDeviceId === 'function' ? getDeviceId() : null;
    if (dom.authDevicesWrap) dom.authDevicesWrap.classList.remove('hidden');
    if (!devices.length) {
      dom.authDevicesList.innerHTML = '<p class="auth-note">No hay dispositivos registrados.</p>';
      return;
    }
    dom.authDevicesList.innerHTML = '';
    devices.forEach((d) => {
      const row = document.createElement('div');
      row.className = 'auth-device-row' + (d.device_id === currentId ? ' is-current' : '');
      const when = d.last_seen_at ? new Date(d.last_seen_at).toLocaleString('es-MX', { hour12: false }) : '';
      row.innerHTML = `
        <div class="auth-device-info">
          <strong>${escapeHtml(d.label || 'Dispositivo')}</strong>
          <span>${d.trusted ? 'Confiable' : 'Registrado'}${d.device_id === currentId ? ' · Este dispositivo' : ''}${when ? ` · ${escapeHtml(when)}` : ''}</span>
        </div>
      `;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'auth-device-revoke';
      btn.textContent = 'Revocar';
      btn.addEventListener('click', async () => {
        btn.disabled = true;
        const ok = await revokeUserDevice(d.id);
        if (!ok) {
          btn.disabled = false;
          showToast('No se pudo revocar el dispositivo', 'error');
          return;
        }
        showToast('Dispositivo revocado');
        loadAuthDevices();
      });
      row.appendChild(btn);
      dom.authDevicesList.appendChild(row);
    });
  }

  /* ==================== Watch Party (Sala de cine) ==================== */
  let lastPartyTickSent = 0;
  let pendingPartyJoinCode = null;
  let partyInviteCode = null;
  let partyMemberCount = 0;
  let partyJoinExpanded = false;

  function syncPartyLiveBar() {
    if (!dom.partyLiveBar) return;
    const active = partyIsActive();
    dom.partyLiveBar.classList.toggle('hidden', !active);
    dom.partyChatInline?.classList.toggle('hidden', !active);
    if (active) {
      dom.partyLiveCode.textContent = getRoomCode();
      dom.partyLiveCount.textContent = `${partyMemberCount} en la sala`;
    }
  }

  function partyIsActive() {
    return Boolean(getRoomCode());
  }

  function buildPartyChatNode(name, text, opts = {}) {
    const wrap = document.createElement('div');
    if (opts.system) {
      wrap.className = 'party-chat-msg is-system';
      wrap.textContent = text;
    } else {
      const isSelf = Boolean(opts.self);
      wrap.className = `party-chat-msg ${isSelf ? 'is-self' : ''}`;
      const nameEl = document.createElement('span');
      nameEl.className = 'msg-name';
      nameEl.textContent = name || 'Alguien';
      wrap.appendChild(nameEl);
      wrap.appendChild(document.createTextNode(text));
    }
    return wrap;
  }

  function appendPartyChat(name, text, opts = {}) {
    const logs = document.querySelectorAll('.party-chat-log');
    if (!logs.length) return;
    logs.forEach((log) => {
      log.appendChild(buildPartyChatNode(name, text, opts));
      log.scrollTop = log.scrollHeight;
    });
  }

  function renderPartyMembers(presenceState) {
    if (!dom.partyMembers) return;
    const members = [];
    const seen = new Set();
    for (const slots of Object.values(presenceState || {})) {
      for (const m of Object.values(slots || {})) {
        const id = m?.id || m?.name || Math.random();
        if (seen.has(id)) continue;
        seen.add(id);
        members.push(m);
      }
    }
    const myName = getPartyName();
    dom.partyMembers.innerHTML = members.length
      ? members
          .map((m) => {
            const label = m?.name || 'Invitado';
            const isMe = label === myName;
            return `<span class="party-member-chip ${getIsHost() && isMe ? 'is-host' : ''}">${escapeHtml(label)}${isMe ? ' (tú)' : ''}</span>`;
          })
          .join('')
      : '<span class="party-hint" style="margin:0;">Esperando a que entren…</span>';
    partyMemberCount = members.length;
    syncPartyLiveBar();
  }

  function openPartyModal() {
    if (!dom.partyModal) return;
    dom.partyNameInput.value = getPartyName();
    renderPartyPanel();
    dom.partyModal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
  }

  function closePartyModal() {
    if (!dom.partyModal) return;
    dom.partyModal.classList.add('hidden');
    partyInviteCode = null;
    partyJoinExpanded = false;
    if (dom.playerModal.classList.contains('hidden')) document.body.style.overflow = '';
  }

  function syncPartyBtn() {
    if (dom.partyBtn) {
      dom.partyBtn.classList.toggle('is-in-room', partyIsActive());
    }
  }

  function renderPartyPanel() {
    const inRoom = partyIsActive();
    syncPartyBtn();
    syncPartyLiveBar();
    dom.partySetupView.classList.toggle('hidden', inRoom);
    dom.partyRoomView.classList.toggle('hidden', !inRoom);
    dom.partyStatusText.textContent = '';
    if (inRoom) {
      dom.partyCodeText.textContent = getRoomCode();
      dom.partyNameInput.value = getPartyName();
    } else {
      const inviteMode = Boolean(partyInviteCode);
      dom.partyInviteBanner?.classList.toggle('hidden', !inviteMode);
      if (inviteMode && dom.partyInviteCode) {
        dom.partyInviteCode.textContent = partyInviteCode;
      }
      dom.partyCreateBtn?.classList.toggle('hidden', inviteMode);
      dom.partyJoinToggleBtn?.classList.toggle('hidden', inviteMode);
      dom.partyJoinRow?.classList.toggle('hidden', !(inviteMode || partyJoinExpanded));
    }
  }

  function partyErrorText(reason) {
    if (reason === 'supabase') return 'Realtime no disponible: revisa la configuración de Supabase.';
    return 'No se pudo conectar a la sala. Intenta de nuevo.';
  }

  async function handlePartyCreate() {
    const name = dom.partyNameInput.value.trim();
    if (name) setPartyName(name);
    dom.partyStatusText.textContent = 'Creando sala…';
    const res = await createRoom();
    if (!res?.ok) {
      dom.partyStatusText.textContent = partyErrorText(res?.reason);
      return;
    }
    appendPartyChat(null, 'Sala creada. Comparte el código o el enlace de invitación.', { system: true });
    renderPartyPanel();
    syncPartyMediaHeartbeat();
  }

  async function handlePartyJoin() {
    const name = dom.partyNameInput.value.trim();
    const code = dom.partyJoinInput.value.trim();
    if (name) setPartyName(name);
    if (!code) {
      dom.partyStatusText.textContent = 'Escribe el código de la sala.';
      return;
    }
    dom.partyStatusText.textContent = 'Uniéndose…';
    const res = await joinRoom(code);
    if (!res?.ok) {
      dom.partyStatusText.textContent = partyErrorText(res?.reason);
      return;
    }
    const who = getPartyName() || 'Alguien';
    appendPartyChat(null, `${who} se unió a la sala.`, { system: true });
    partyInviteCode = null;
    renderPartyPanel();
  }

  async function handlePartyLeave() {
    await leaveRoom();
    stopMediaHeartbeat();
    if (dom.partyChatLog) dom.partyChatLog.innerHTML = '';
    partyInviteCode = null;
    partyMemberCount = 0;
    renderPartyPanel();
    appendPartyChat(null, 'Saliste de la sala.', { system: true });
  }

  function sendPlayerCommand(command, args = []) {
    try {
      dom.embedIframe.contentWindow?.postMessage(
        { type: 'playlatinsrc:command', command, args },
        '*'
      );
    } catch {
      // embed no disponible
    }
  }

  function flushPendingAutoSeek() {
    const pending = state.pendingAutoSeek;
    state.pendingAutoSeek = null;
    if (!pending || !state.modal.item || state.modal.item.id !== pending.itemId) return;
    if (state.modal.embedApi !== 'playlatinsrc') return;
    const time = Math.max(0, Math.floor(Number(pending.time) || 0));
    if (time <= 0) return;
    sendPlayerCommand('seek', [time]);
  }

  function applyPartyPlaybackState(payload) {
    const mid = payload?.mid;
    if (!mid || !state.modal.item || state.modal.item.id !== mid) return;
    const action = payload.action;
    const time = Number(payload.time) || 0;
    if (action === 'play') sendPlayerCommand('play');
    else if (action === 'pause') sendPlayerCommand('pause');
    else if (action === 'seek') sendPlayerCommand('seek', [time]);
  }

  function applyPartyTick(payload) {
    const mid = payload?.mid;
    if (!mid || !state.modal.item || state.modal.item.id !== mid) return;
    const remoteTime = Number(payload.time);
    if (!Number.isFinite(remoteTime)) return;
    const drift = remoteTime - (state.lastPlaybackTime || 0);
    const remotePlaying = payload.playing !== false;
    if (!remotePlaying && state.lastPlaybackPlaying) {
      sendPlayerCommand('pause');
      return;
    }
    if (remotePlaying && !state.lastPlaybackPlaying) {
      sendPlayerCommand('play');
      state.lastPlaybackPlaying = true;
      return;
    }
    if (Math.abs(drift) > 4) {
      sendPlayerCommand('seek', [remoteTime]);
    }
  }

  function partyBroadcastPlayback(action) {
    if (!partyIsActive() || !getIsHost() || !state.modal.item) return;
    partyBroadcast('state', {
      mid: state.modal.item.id,
      action,
      time: state.lastPlaybackTime || 0,
    });
  }

  function partyBroadcastSeek(time) {
    if (!partyIsActive() || !getIsHost() || !state.modal.item) return;
    partyBroadcast('state', { mid: state.modal.item.id, action: 'seek', time });
  }

  function partyBroadcastTick(force = false) {
    if (!partyIsActive() || !getIsHost() || !state.modal.item) return;
    const now = Date.now();
    if (!force && now - lastPartyTickSent < 5000) return;
    lastPartyTickSent = now;
    partyBroadcast('tick', {
      mid: state.modal.item.id,
      time: state.lastPlaybackTime || 0,
      playing: state.lastPlaybackPlaying !== false,
    });
  }

  function onPartyEvent(payload) {
    if (!payload || typeof payload !== 'object') return;
    const t = payload.t;
    if (t === 'chat') {
      const text = String(payload.text || '').slice(0, 200).trim();
      if (!text) return;
      const name = String(payload.name || 'Alguien').slice(0, 24);
      appendPartyChat(name, text, { self: name === getPartyName() });
    } else if (t === 'media') {
      const item = payload.item;
      if (item && item.id) {
        state.customItemsById.set(item.id, item);
        const who = String(payload.name || 'El host').slice(0, 24);
        if (!state.modal.item || state.modal.item.id !== item.id) {
          appendPartyChat(null, `${who} está viendo “${item.title || item.id}”.`, { system: true });
          openPlayer(item);
        }
      }
    } else if (t === 'state') {
      applyPartyPlaybackState(payload);
    } else if (t === 'tick') {
      applyPartyTick(payload);
    }
  }

  function onPartyPresence(presenceState) {
    renderPartyMembers(presenceState);
    // El host re-anuncia la película cuando alguien entra (cubre joins tardíos)
    if (getIsHost() && partyIsActive() && state.modal.item) {
      partyBroadcast('media', { item: state.modal.item, name: getPartyName() });
    }
  }

  function onPartyStatus(status) {
    if (status === 'error') {
      dom.partyStatusText.textContent = 'Se perdió la conexión con la sala.';
      renderPartyPanel();
    }
  }

  function syncPartyMediaHeartbeat() {
    if (getIsHost() && partyIsActive() && state.modal.item) {
      startMediaHeartbeat(() => ({ item: state.modal.item, name: getPartyName() }));
      partyBroadcast('media', { item: state.modal.item, name: getPartyName() });
    } else {
      stopMediaHeartbeat();
    }
  }

  function initWatchParty() {
    setPartyHandlers({
      event: onPartyEvent,
      presence: onPartyPresence,
      status: onPartyStatus,
    });

    if (dom.partyBtn) {
      dom.partyBtn.addEventListener('click', () => {
        const name = getPartyName();
        if (name && !dom.partyNameInput.value) dom.partyNameInput.value = name;
        openPartyModal();
      });
    }
    if (dom.closePartyBtn) dom.closePartyBtn.addEventListener('click', closePartyModal);
    if (dom.partyModalBackdrop) dom.partyModalBackdrop.addEventListener('click', closePartyModal);

    if (dom.partyCreateBtn) {
      dom.partyCreateBtn.addEventListener('click', handlePartyCreate);
    }
    if (dom.partyJoinToggleBtn) {
      dom.partyJoinToggleBtn.addEventListener('click', () => {
        partyJoinExpanded = true;
        renderPartyPanel();
        dom.partyJoinInput?.focus();
      });
    }
    if (dom.partyJoinBtn) {
      dom.partyJoinBtn.addEventListener('click', handlePartyJoin);
    }
    if (dom.partyJoinInput) {
      dom.partyJoinInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') handlePartyJoin();
      });
    }
    if (dom.partyCopyBtn) {
      dom.partyCopyBtn.addEventListener('click', async () => {
        const url = inviteUrl();
        try {
          await navigator.clipboard.writeText(url);
          showToast('Enlace de invitación copiado');
        } catch {
          window.prompt('Copia el enlace de la sala:', url);
        }
      });
    }
    if (dom.partyLeaveBtn) {
      dom.partyLeaveBtn.addEventListener('click', handlePartyLeave);
    }
    if (dom.partyLiveChatBtn) {
      dom.partyLiveChatBtn.addEventListener('click', openPartyModal);
    }
    document.querySelectorAll('.party-chat-form').forEach((form) => {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const input = form.querySelector('.party-chat-input');
        const text = input?.value.trim();
        if (!text) return;
        const name = getPartyName() || 'Invitado';
        if (!getPartyName()) setPartyName(name);
        partyBroadcast('chat', { name, text });
        appendPartyChat(name, text, { self: true });
        if (input) input.value = '';
      });
    });

    // Invitación por URL: ?sala=CODE
    try {
      const sala = new URLSearchParams(location.search).get('sala');
      if (sala) {
        pendingPartyJoinCode = sala.trim().toUpperCase();
        history.replaceState(null, '', location.pathname);
      }
    } catch {
      // ignore
    }
  }

  /* ==================== Events ==================== */
  function bindEvents() {
    window.addEventListener('message', handlePlayerMessage);
    window.addEventListener('pagehide', () => {
      if (!state.modal?.item || dom.playerModal.classList.contains('hidden')) return;
      savePlaybackSession();
    });

    window.addEventListener('scroll', () => {
      dom.navbar.classList.toggle('scrolled', window.scrollY > 24);
    });

    dom.brandHomeBtn.addEventListener('click', (e) => {
      e.preventDefault();
      state.section = 'all';
      state.category = 'Todas';
      state.page = 1;
      state.searchQuery = '';
      dom.searchInput.value = '';
      if (dom.mobileSearchInput) dom.mobileSearchInput.value = '';
      dom.clearSearchBtn.classList.add('hidden');
      dom.navLinks.forEach((b) => b.classList.toggle('active', b.dataset.section === 'all'));
      if (dom.mobileMenu) dom.mobileMenu.classList.add('hidden');
      renderCategoryRail();
      loadDiscoverFeed(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    if (dom.mobileMenuBtn && dom.mobileMenu) {
      dom.mobileMenuBtn.addEventListener('click', () => {
        const isHidden = dom.mobileMenu.classList.toggle('hidden');
        dom.mobileMenuBtn.setAttribute('aria-expanded', String(!isHidden));
      });
    }

    dom.navLinks.forEach((btn) => {
      btn.addEventListener('click', () => {
        state.section = btn.dataset.section;
        if (state.section === 'discover') {
          state.category = pickExploreCategory();
          state.page = pickExplorePage();
          renderCategoryRail();
        } else {
          state.page = 1;
        }
        trackSectionView(state.section);
        dom.navLinks.forEach((b) => b.classList.toggle('active', b.dataset.section === state.section));
        if (dom.mobileMenu) dom.mobileMenu.classList.add('hidden');
        if (state.section !== 'favorites') {
          loadDiscoverFeed(true);
        } else {
          renderCatalog();
        }
      });
    });

    const selectCategory = (nextCat) => {
      state.category = nextCat;
      state.page = 1;
      renderCategoryRail();
      if (dom.mobileMenu) dom.mobileMenu.classList.add('hidden');
      if (state.section !== 'favorites') {
        loadDiscoverFeed(true);
      } else {
        renderCatalog();
      }
    };

    if (dom.categoryRail) {
      dom.categoryRail.addEventListener('click', (e) => {
        const pill = e.target.closest('.cat-pill');
        if (!pill) return;
        selectCategory(pill.dataset.category);
      });
    }

    if (dom.hamburgerCategories) {
      dom.hamburgerCategories.addEventListener('click', (e) => {
        const pill = e.target.closest('.cat-pill');
        if (!pill) return;
        selectCategory(pill.dataset.category);
      });
    }

    if (dom.categorySelect) {
      dom.categorySelect.addEventListener('change', () => {
        selectCategory(dom.categorySelect.value);
      });
    }

    if (dom.discoverKindWrap) {
      dom.discoverKindWrap.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-discover-kind]');
        if (!btn) return;
        state.discoverKind = btn.dataset.discoverKind;
        state.page = 1;
        dom.discoverKindWrap.querySelectorAll('.seg-btn').forEach((b) => b.classList.toggle('active', b === btn));
        loadDiscoverFeed(true);
      });
    }

    if (dom.sortSelect) {
      dom.sortSelect.addEventListener('change', () => {
        state.sort = dom.sortSelect.value;
        renderCatalog();
      });
    }

    if (dom.globalSourceSelect) {
      dom.globalSourceSelect.value = state.sourceFilter;
      dom.globalSourceSelect.addEventListener('change', () => {
        state.sourceFilter = dom.globalSourceSelect.value;
        state.page = 1;
        localStorage.setItem(STORAGE_KEYS.source, state.sourceFilter);
        if (state.searchQuery.trim().length >= 2) {
          triggerRemoteSearch(state.searchQuery);
        }
        loadDiscoverFeed(state.sourceFilter !== 'local');
      });
    }

    if (dom.globalLangSelect) {
      dom.globalLangSelect.value = state.defaultLang;
      dom.globalLangSelect.addEventListener('change', () => {
        state.defaultLang = dom.globalLangSelect.value;
        localStorage.setItem(STORAGE_KEYS.lang, state.defaultLang);
        showToast(`Idioma preferido: ${state.defaultLang || 'Automático'}`);
      });
    }

    const handleSearchInput = (val) => {
      state.searchQuery = val;
      dom.searchInput.value = val;
      if (dom.mobileSearchInput) dom.mobileSearchInput.value = val;
      dom.clearSearchBtn.classList.toggle('hidden', !val);
      renderCatalog();

      clearTimeout(searchDebounce);
      searchDebounce = setTimeout(() => {
        triggerRemoteSearch(state.searchQuery);
      }, 380);
    };

    dom.searchInput.addEventListener('input', () => handleSearchInput(dom.searchInput.value));
    if (dom.mobileSearchInput) {
      dom.mobileSearchInput.addEventListener('input', () => handleSearchInput(dom.mobileSearchInput.value));
    }

    dom.clearSearchBtn.addEventListener('click', () => {
      state.searchQuery = '';
      state.remoteResults = [];
      state.remoteSources = [];
      state.isSearchingRemote = false;
      dom.searchInput.value = '';
      dom.clearSearchBtn.classList.add('hidden');
      renderCatalog();
      dom.searchInput.focus();
    });

    if (dom.braveTipClose) {
      dom.braveTipClose.addEventListener('click', () => {
        dom.braveTip.classList.add('hidden');
        localStorage.setItem(STORAGE_KEYS.braveTipDismissed, '1');
      });
    }

    // Hero actions
    dom.heroPlayBtn.addEventListener('click', () => {
      const item = state.heroItems[state.heroIndex % state.heroItems.length];
      openPlayer(item);
    });

    dom.heroFavBtn.addEventListener('click', () => {
      const item = state.heroItems[state.heroIndex % state.heroItems.length];
      if (item) toggleFavorite(item.id, item);
    });

    dom.heroDots.addEventListener('click', (e) => {
      const dot = e.target.closest('[data-hero-dot]');
      if (!dot) return;
      state.heroIndex = Number(dot.dataset.heroDot) || 0;
      renderHero();
      startHeroRotation();
    });

    dom.heroSection.addEventListener('mouseenter', stopHeroRotation);
    dom.heroSection.addEventListener('mouseleave', startHeroRotation);

    // Delegated clicks inside catalog
    dom.catalogContainer.addEventListener('click', (e) => {
      const favBtn = e.target.closest('[data-fav-id]');
      if (favBtn) {
        e.stopPropagation();
        const id = favBtn.dataset.favId;
        toggleFavorite(id, findItemById(id));
        return;
      }

      const removeBtn = e.target.closest('[data-remove-history]');
      if (removeBtn) {
        e.stopPropagation();
        removeFromContinueWatching(removeBtn.dataset.removeHistory);
        return;
      }

      const seeAll = e.target.closest('[data-see-all]');
      if (seeAll) {
        state.category = seeAll.dataset.seeAll;
        state.page = 1;
        renderCategoryRail();
        loadDiscoverFeed(true);
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }

      const pageBtn = e.target.closest('[data-page]');
      if (pageBtn && !pageBtn.disabled) {
        const nextPage = Math.max(1, Number(pageBtn.dataset.page) || 1);
        if (nextPage === state.page) return;
        state.page = nextPage;
        if (state.section === 'favorites') {
          renderCatalog();
        } else {
          loadDiscoverFeed(true);
        }
        window.scrollTo({ top: Math.max(0, dom.catalogContainer.offsetTop - 130), behavior: 'smooth' });
        return;
      }

      const scrollBtn = e.target.closest('[data-scroll-row]');
      if (scrollBtn) {
        const rowId = scrollBtn.dataset.scrollRow;
        const dir = Number(scrollBtn.dataset.scrollDir) || 1;
        const row = dom.catalogContainer.querySelector(`[data-row-id="${CSS.escape(rowId)}"]`);
        if (row) {
          row.scrollBy({ left: dir * Math.max(420, row.clientWidth * 0.78), behavior: 'smooth' });
        }
        return;
      }

      const directBtn = e.target.closest('[data-direct-id]');
      if (directBtn) {
        const id = directBtn.dataset.directId;
        const type = directBtn.dataset.directType;
        openPlayer({
          id,
          title: `Título (${id})`,
          type,
          year: '',
          rating: '',
          duration: type === 'serial' ? 'Serie' : 'Película',
          categories: [],
          poster: '',
          synopsis: `Cargado directamente mediante identificador ${id}.`,
          isDirect: true,
        });
        return;
      }

      const card = e.target.closest('[data-open-id]');
      if (card) {
        const id = card.dataset.openId;
        const item = findItemById(id) || state.history.find((h) => h.id === id);
        if (item) {
          trackEvent('card_click', {
            media_id: item.id,
            media_type: item.type === 'serial' ? 'serial' : 'movie',
            title: item.title || item.id,
          });
          openPlayer(item);
        }
      }
    });

    // Precarga de metadatos al pasar el cursor sobre una card (hover)
    dom.catalogContainer.addEventListener('pointerover', (e) => {
      const card = e.target.closest('[data-open-id]');
      if (!card) return;
      const id = card.dataset.openId;
      const item = findItemById(id) || state.history.find((h) => h.id === id);
      if (item) prefetchMeta(item);
    });

    dom.catalogContainer.addEventListener('submit', (e) => {
      const jumpForm = e.target.closest('[data-page-jump]');
      if (!jumpForm) return;
      e.preventDefault();
      const input = jumpForm.querySelector('input');
      const max = Number(input?.max) || state.totalPages || 1;
      const nextPage = Math.max(1, Math.min(max, Number(input?.value) || 1));
      if (nextPage === state.page) return;
      state.page = nextPage;
      if (state.section === 'favorites') {
        renderCatalog();
      } else {
        loadDiscoverFeed(true);
      }
      window.scrollTo({ top: Math.max(0, dom.catalogContainer.offsetTop - 130), behavior: 'smooth' });
    });

    // Modal events
    dom.modalBackdrop.addEventListener('click', closePlayer);
    dom.closeModalBtn.addEventListener('click', closePlayer);

    dom.modalFavBtn.addEventListener('click', () => {
      if (state.modal.item) toggleFavorite(state.modal.item.id, state.modal.item);
    });

    dom.trailerToggleBtn.addEventListener('click', () => {
      if (!state.modal.trailerYt) return;
      state.modal.mode = state.modal.mode === 'trailer' ? 'standard' : 'trailer';
      savePlaybackSession();
      syncModalControls();
      refreshIframe();
    });

    dom.resumeBtn.addEventListener('click', () => {
      if (!state.modal.item) return;
      const saved = state.progress[state.modal.item.id];
      if (!saved?.time || !dom.embedIframe.contentWindow) return;
      const isSeries = state.modal.item.type === 'serial';
      if (!progressMatchesEpisode(saved, Number(state.modal.season) || 1, Number(state.modal.episode) || 1, isSeries)) return;
      if (state.modal.embedApi !== 'playlatinsrc') {
        showToast('Este reproductor no permite reanudar desde un punto exacto.');
        return;
      }
      sendPlayerCommand('seek', [saved.time]);
    });

    dom.embedApiSelect.addEventListener('change', () => {
      state.modal.embedApi = dom.embedApiSelect.value;
      if (state.modal.tmdbPending && !modalNeedsTmdb()) {
        state.modal.tmdbPending = false;
      }
      if (state.modal.mode === 'download' || state.modal.mode === 'trailer') {
        state.modal.mode = 'standard';
      }
      savePlaybackSession();
      syncModalControls();
      refreshIframe();
    });

    if (dom.modalLangTabs) {
      dom.modalLangTabs.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-lang]');
        if (!btn) return;
        state.modal.lang = btn.dataset.lang;
        if (state.modal.mode === 'trailer') state.modal.mode = 'standard';
        savePlaybackSession();
        syncModalControls();
        refreshIframe();
      });
    }

    dom.modalModeTabs.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-mode]');
      if (!btn) return;
      state.modal.mode = btn.dataset.mode;
      savePlaybackSession();
      syncModalControls();
      refreshIframe();
    });

    dom.applyCustomBtn.addEventListener('click', () => {
      state.modal.season = Math.max(1, Number(dom.seasonInput.value) || 1);
      state.modal.episode = Math.max(1, Number(dom.episodeInput.value) || 1);
      state.modal.episodeSelected = true;
      state.modal.provider = dom.providerSelect.value;
      if (state.modal.item) {
        recordHistory(state.modal.item, {
          season: state.modal.season,
          episode: state.modal.episode,
          incrementPlay: false,
        });
      }
      state.pendingAutoSeek = null;
      state.lastPlaybackTime = 0;
      dom.resumeBtn.classList.add('hidden');
      savePlaybackSession({ time: 0, duration: 0 });
      renderSeriesEpisodes();
      refreshIframe();
    });

    dom.providerSelect.addEventListener('change', () => {
      state.modal.provider = dom.providerSelect.value;
      state.defaultProvider = state.modal.provider;
      localStorage.setItem(STORAGE_KEYS.provider, state.defaultProvider);
      trackProviderSelect(state.modal.provider, state.modal.item);
      savePlaybackSession();
      refreshIframe();
    });

    dom.seriesEpisodesPanel.addEventListener('click', (e) => {
      const seasonBtn = e.target.closest('[data-season-tab]');
      if (seasonBtn) {
        state.modal.activeSeason = Number(seasonBtn.dataset.seasonTab) || 1;
        renderSeriesEpisodes();
        return;
      }

      const epCard = e.target.closest('[data-play-episode]');
      if (epCard) {
        const s = Number(epCard.dataset.playSeason) || 1;
        const ep = Number(epCard.dataset.playEpisode) || 1;
        state.modal.mode = 'standard';
        state.modal.season = s;
        state.modal.episode = ep;
        state.modal.episodeSelected = true;
        dom.seasonInput.value = String(s);
        dom.episodeInput.value = String(ep);
        if (state.modal.item) {
          recordHistory(state.modal.item, { season: s, episode: ep, incrementPlay: true });
        }
        state.pendingAutoSeek = null;
        state.lastPlaybackTime = 0;
        dom.resumeBtn.classList.add('hidden');
        savePlaybackSession({ time: 0, duration: 0 });
        syncModalControls();
        updateQuickEpNav();
        renderSeriesEpisodes();
        refreshIframe();
      }
    });

    if (dom.prevEpBtn) {
      dom.prevEpBtn.addEventListener('click', () => {
        const curEp = Number(state.modal.episode) || 1;
        const curS = Number(state.modal.season) || 1;
        const targetEp = curEp > 1 ? curEp - 1 : 1;
        state.modal.mode = 'standard';
        state.modal.season = curS;
        state.modal.episode = targetEp;
        state.modal.episodeSelected = true;
        dom.seasonInput.value = String(curS);
        dom.episodeInput.value = String(targetEp);
        if (state.modal.item) {
          recordHistory(state.modal.item, { season: curS, episode: targetEp, incrementPlay: true });
        }
        state.pendingAutoSeek = null;
        state.lastPlaybackTime = 0;
        dom.resumeBtn.classList.add('hidden');
        savePlaybackSession({ time: 0, duration: 0 });
        updateQuickEpNav();
        syncModalControls();
        renderSeriesEpisodes();
        refreshIframe();
      });
    }

    if (dom.nextEpBtn) {
      dom.nextEpBtn.addEventListener('click', () => {
        const curEp = Number(state.modal.episode) || 1;
        const curS = Number(state.modal.season) || 1;
        const targetEp = curEp + 1;
        state.modal.mode = 'standard';
        state.modal.season = curS;
        state.modal.episode = targetEp;
        state.modal.episodeSelected = true;
        dom.seasonInput.value = String(curS);
        dom.episodeInput.value = String(targetEp);
        if (state.modal.item) {
          recordHistory(state.modal.item, { season: curS, episode: targetEp, incrementPlay: true });
        }
        state.pendingAutoSeek = null;
        state.lastPlaybackTime = 0;
        dom.resumeBtn.classList.add('hidden');
        savePlaybackSession({ time: 0, duration: 0 });
        updateQuickEpNav();
        syncModalControls();
        renderSeriesEpisodes();
        refreshIframe();
      });
    }

    // API Modal Events
    if (dom.apiSettingsBtn) {
      dom.apiSettingsBtn.addEventListener('click', openApiModal);
    }
    dom.apiModalBackdrop.addEventListener('click', closeApiModal);
    dom.closeApiModalBtn.addEventListener('click', closeApiModal);

    dom.clearApisBtn.addEventListener('click', async () => {
      try {
        const res = await fetch('/api/config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ tmdbKey: '', omdbKey: '', rapidApiKey: '' }),
        });
        const data = await res.json();
        if (data?.integrations) {
          state.apiStatus = data.integrations;
          syncApiBadges();
          dom.tmdbKeyInput.value = '';
          dom.omdbKeyInput.value = '';
          dom.rapidApiKeyInput.value = '';
          dom.apiTestOutput.classList.remove('hidden');
          dom.apiTestOutput.innerHTML = '<div>⚪ Claves eliminadas. PelisStart sigue operando con PlayLatinSRC y APIs Públicas.</div>';
          loadDiscoverFeed(state.section === 'discover');
        }
      } catch (err) {
        dom.apiTestOutput.classList.remove('hidden');
        dom.apiTestOutput.textContent = `Error al limpiar: ${err.message}`;
      }
    });

    dom.testApisBtn.addEventListener('click', async () => {
      dom.apiTestOutput.classList.remove('hidden');
      dom.apiTestOutput.textContent = 'Probando conexiones...';
      try {
        const payload = {};
        if (dom.tmdbKeyInput.value.trim()) payload.tmdbKey = dom.tmdbKeyInput.value.trim();
        if (dom.omdbKeyInput.value.trim()) payload.omdbKey = dom.omdbKeyInput.value.trim();
        if (dom.rapidApiKeyInput.value.trim()) payload.rapidApiKey = dom.rapidApiKeyInput.value.trim();
        if (dom.rapidApiHostInput.value.trim()) payload.rapidApiHost = dom.rapidApiHostInput.value.trim();

        const res = await fetch('/api/config/test', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        const r = data.report || {};
        dom.apiTestOutput.innerHTML = ['tmdb', 'omdb', 'rapidapi']
          .map((k) => {
            const item = r[k];
            if (!item) return '';
            const icon = item.ok === true ? '✅' : item.ok === false ? '❌' : '⚪';
            return `<div>${icon} <strong>${k.toUpperCase()}:</strong> ${escapeHtml(item.message)}</div>`;
          })
          .join('');
      } catch (err) {
        dom.apiTestOutput.textContent = `Error al probar: ${err.message}`;
      }
    });

    dom.apiConfigForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const payload = {
        rapidApiHost: dom.rapidApiHostInput.value.trim() || 'moviesdatabase.p.rapidapi.com',
      };
      if (dom.tmdbKeyInput.value.trim()) payload.tmdbKey = dom.tmdbKeyInput.value.trim();
      if (dom.omdbKeyInput.value.trim()) payload.omdbKey = dom.omdbKeyInput.value.trim();
      if (dom.rapidApiKeyInput.value.trim()) payload.rapidApiKey = dom.rapidApiKeyInput.value.trim();

      try {
        const res = await fetch('/api/config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (data?.integrations) {
          state.apiStatus = data.integrations;
          syncApiBadges();
          dom.tmdbKeyInput.value = '';
          dom.omdbKeyInput.value = '';
          dom.rapidApiKeyInput.value = '';
          dom.apiTestOutput.classList.remove('hidden');
          dom.apiTestOutput.innerHTML = '<div>✅ Configuración guardada. Actualizando catálogo...</div>';
          loadDiscoverFeed(state.section === 'discover');
          setTimeout(closeApiModal, 800);
        }
      } catch (err) {
        dom.apiTestOutput.classList.remove('hidden');
        dom.apiTestOutput.textContent = `Error al guardar: ${err.message}`;
      }
    });

    // Welcome Modal Events
    if (dom.welcomeModalBackdrop) {
      dom.welcomeModalBackdrop.addEventListener('click', () => closeWelcomeModal(true));
    }
    if (dom.closeWelcomeModalBtn) {
      dom.closeWelcomeModalBtn.addEventListener('click', () => closeWelcomeModal(true));
    }
    if (dom.welcomeDismissBtn) {
      dom.welcomeDismissBtn.addEventListener('click', () => closeWelcomeModal(true));
    }
    if (dom.welcomeOpenAdventBtn) {
      dom.welcomeOpenAdventBtn.addEventListener('click', () => {
        closeWelcomeModal(true);
        openAdventModal();
      });
    }

    // Legal Modal Events (footer + auth/age-gate links via delegation)
    document.addEventListener('click', (e) => {
      const link = e.target.closest('[data-legal-section]');
      if (!link) return;
      e.preventDefault();
      closeAuthModal();
      openLegalModal(link.dataset.legalSection);
    });
    if (dom.legalModalBackdrop) {
      dom.legalModalBackdrop.addEventListener('click', closeLegalModal);
    }
    if (dom.closeLegalModalBtn) {
      dom.closeLegalModalBtn.addEventListener('click', closeLegalModal);
    }
    document.querySelectorAll('.legal-lang-btn[data-legal-lang]').forEach((btn) => {
      btn.addEventListener('click', () => setLegalLang(btn.dataset.legalLang));
    });
    dom.ageGateConfirmBtn?.addEventListener('click', confirmAgeGate);
    dom.ageGateExitBtn?.addEventListener('click', () => {
      const card = dom.ageGateModal?.querySelector('.age-gate-card');
      if (card) {
        card.innerHTML = '<h2>Hasta pronto 👋</h2><p>Puedes cerrar esta pestaña. PelisStart es solo para mayores de 18 años.</p>';
      }
    });

    // Advent Calendar Events
    if (dom.adventBtn) {
      dom.adventBtn.addEventListener('click', openAdventModal);
    }
    if (dom.adventModalBackdrop) {
      dom.adventModalBackdrop.addEventListener('click', closeAdventModal);
    }
    if (dom.closeAdventModalBtn) {
      dom.closeAdventModalBtn.addEventListener('click', closeAdventModal);
    }
    if (dom.adventResetBtn) {
      dom.adventResetBtn.addEventListener('click', () => {
        state.openedAdventDays.clear();
        saveJson(STORAGE_KEYS.advent, []);
        trackEvent('advent_reset', { meta: { year: new Date().getFullYear() } });
        renderAdventCalendar();
        showToast('Casillas envueltas de nuevo');
      });
    }
    if (dom.adventGrid) {
      dom.adventGrid.addEventListener('click', (e) => {
        const door = e.target.closest('[data-advent-day]');
        if (!door) return;
        const day = Number(door.dataset.adventDay);
        const entry = ADVENT_CALENDAR.find((item) => item.day === day);
        if (!entry) return;

        const { unlockedUpTo } = getAdventDateStatus();
        if (day > unlockedUpTo) {
          door.classList.remove('is-locked-shake');
          void door.offsetWidth;
          door.classList.add('is-locked-shake');
          showToast(`🔒 El Día ${day} se desbloquea el ${day} de diciembre`);
          return;
        }

        if (!state.openedAdventDays.has(day)) {
          state.openedAdventDays.add(day);
          saveJson(STORAGE_KEYS.advent, Array.from(state.openedAdventDays));
          const alreadyWatched = Boolean(
            state.progress[entry.id]?.time > 15 || state.history.some((h) => h.id === entry.id)
          );
          trackEvent('advent_open', { media_id: entry.id, title: entry.title, meta: { day, watched: alreadyWatched } });
          renderAdventCalendar(day);
          showToast(`Día ${day}: ${entry.title}`);
          const allOpened = state.openedAdventDays.size === ADVENT_CALENDAR.length;
          if (day === 24 || allOpened) {
            setTimeout(() => showChristmasFinale(entry, allOpened), 320);
          }
          return;
        }

        closeAdventModal();
        openPlayer(entry);
      });
    }

    const finaleBackdrop = document.getElementById('christmasFinaleBackdrop');
    const finaleCloseBtn = document.getElementById('christmasFinaleCloseBtn');
    const finalePlayBtn = document.getElementById('christmasFinalePlayBtn');
    if (finaleBackdrop) finaleBackdrop.addEventListener('click', closeChristmasFinale);
    if (finaleCloseBtn) finaleCloseBtn.addEventListener('click', closeChristmasFinale);
    if (finalePlayBtn) {
      finalePlayBtn.addEventListener('click', () => {
        const movieId = finalePlayBtn.dataset.movieId;
        const entry = ADVENT_CALENDAR.find((item) => item.id === movieId) || ADVENT_CALENDAR[ADVENT_CALENDAR.length - 1];
        closeChristmasFinale();
        closeAdventModal();
        if (entry) openPlayer(entry);
      });
    }

    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        const finaleOverlay = document.getElementById('christmasFinaleOverlay');
        if (finaleOverlay && !finaleOverlay.classList.contains('hidden')) {
          closeChristmasFinale();
          return;
        }
        if (dom.adminModal && !dom.adminModal.classList.contains('hidden')) {
          closeAdminModal();
          return;
        }
        if (dom.welcomeModal && !dom.welcomeModal.classList.contains('hidden')) {
          closeWelcomeModal(true);
          return;
        }
        if (dom.adventModal && !dom.adventModal.classList.contains('hidden')) {
          closeAdventModal();
          return;
        }
        if (!dom.apiModal.classList.contains('hidden')) {
          closeApiModal();
          return;
        }
        if (!dom.playerModal.classList.contains('hidden')) {
          closePlayer();
          return;
        }
      }
      if (
        e.key === '/' &&
        document.activeElement !== dom.searchInput &&
        dom.playerModal.classList.contains('hidden') &&
        dom.apiModal.classList.contains('hidden') &&
        dom.adventModal.classList.contains('hidden')
      ) {
        e.preventDefault();
        dom.searchInput.focus();
      }
    });

    bindAdminEvents();
  }

  /* ==================== Calendario de Adviento ==================== */
  let fireworksRaf = null;
  let fireworksInterval = null;

  function startChristmasFireworks() {
    const canvas = document.getElementById('xmasFireworksCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    stopChristmasFireworks();

    let w = (canvas.width = window.innerWidth);
    let h = (canvas.height = window.innerHeight);

    const onResize = () => {
      w = canvas.width = window.innerWidth;
      h = canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', onResize);
    canvas._fwResize = onResize;

    const colorPairs = [
      ['#ff2e4c', '#ffd43b'],
      ['#00e5ff', '#a855f7'],
      ['#22ff7a', '#fde047'],
      ['#ff8c24', '#ffffff'],
      ['#ff47c2', '#38d6ff'],
      ['#ffe066', '#ff3b6b'],
      ['#7cff6b', '#00e5ff'],
      ['#ffffff', '#ffd43b'],
    ];

    const rockets = [];
    const sparks = [];
    const flashes = [];

    function spawnRocket(targetX = null, targetY = null) {
      const pair = colorPairs[Math.floor(Math.random() * colorPairs.length)];
      const tx = targetX ?? w * (0.1 + Math.random() * 0.8);
      const ty = targetY ?? h * (0.12 + Math.random() * 0.36);
      const startX = w * (0.2 + Math.random() * 0.6);
      const flightFrames = 34 + Math.random() * 14;
      rockets.push({
        x: startX,
        y: h + 12,
        vx: (tx - startX) / flightFrames,
        vy: -((h - ty) / flightFrames + 0.5 * 0.12 * flightFrames),
        targetY: ty,
        primary: pair[0],
        secondary: pair[1],
        style: ['chrysanthemum', 'doubleRing', 'willow', 'strobe'][Math.floor(Math.random() * 4)],
        trail: [],
      });
    }

    function explode(r) {
      flashes.push({
        x: r.x,
        y: r.y,
        radius: 95 + Math.random() * 55,
        color: r.primary,
        alpha: 0.65,
      });

      const count = r.style === 'doubleRing' ? 92 : r.style === 'chrysanthemum' ? 84 : 70;
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.16;
        let speed = 2.4 + Math.random() * 5.6;
        let color = i % 2 === 0 ? r.primary : r.secondary;
        let decay = 0.011 + Math.random() * 0.011;
        let gravity = 0.055;
        let size = 1.9 + Math.random() * 2.1;

        if (r.style === 'doubleRing') {
          const isOuter = i % 2 === 0;
          speed = isOuter ? 5.6 + Math.random() * 1.1 : 2.9 + Math.random() * 0.8;
          color = isOuter ? r.primary : r.secondary;
          decay = 0.012 + Math.random() * 0.008;
        } else if (r.style === 'willow') {
          speed = 1.8 + Math.random() * 4.4;
          color = i % 3 === 0 ? '#fffbeb' : '#ffd43b';
          decay = 0.0085 + Math.random() * 0.007;
          gravity = 0.038;
        } else if (r.style === 'strobe') {
          speed = 2.0 + Math.random() * 5.2;
          decay = 0.01 + Math.random() * 0.01;
          size = 2.1 + Math.random() * 2.2;
        }

        sparks.push({
          x: r.x,
          y: r.y,
          prevX: r.x,
          prevY: r.y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          alpha: 1,
          decay,
          gravity,
          size,
          color,
          strobe: r.style === 'strobe' || Math.random() < 0.25,
          phase: Math.random() * 10,
        });
      }
    }

    // Grand opening salvo
    spawnRocket(w * 0.26, h * 0.22);
    spawnRocket(w * 0.74, h * 0.24);
    setTimeout(() => { if (fireworksRaf) spawnRocket(w * 0.5, h * 0.16); }, 220);
    setTimeout(() => { if (fireworksRaf) spawnRocket(w * 0.18, h * 0.3); }, 420);
    setTimeout(() => { if (fireworksRaf) spawnRocket(w * 0.82, h * 0.28); }, 580);

    fireworksInterval = setInterval(() => {
      if (rockets.length < 9) {
        spawnRocket();
        if (Math.random() < 0.45) {
          setTimeout(() => {
            if (fireworksRaf) spawnRocket();
          }, 160);
        }
      }
    }, 460);

    function tick() {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = 'rgba(0, 0, 0, 0.19)';
      ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'lighter';

      // Sky flash bloom on detonation
      for (let i = flashes.length - 1; i >= 0; i--) {
        const f = flashes[i];
        const fg = ctx.createRadialGradient(f.x, f.y, 2, f.x, f.y, f.radius);
        fg.addColorStop(0, '#ffffff');
        fg.addColorStop(0.28, f.color);
        fg.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.globalAlpha = f.alpha;
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.radius, 0, Math.PI * 2);
        ctx.fill();
        f.alpha -= 0.048;
        if (f.alpha <= 0) flashes.splice(i, 1);
      }

      // Rising rockets
      for (let i = rockets.length - 1; i >= 0; i--) {
        const r = rockets[i];
        r.trail.push({ x: r.x, y: r.y });
        if (r.trail.length > 10) r.trail.shift();

        r.x += r.vx;
        r.y += r.vy;
        r.vy += 0.12;

        ctx.globalAlpha = 0.9;
        ctx.beginPath();
        for (let t = 0; t < r.trail.length; t++) {
          const pt = r.trail[t];
          if (t === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        }
        ctx.strokeStyle = r.primary;
        ctx.lineWidth = 2.6;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(r.x, r.y, 3.1, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();

        if (r.y <= r.targetY || r.vy >= -0.6) {
          explode(r);
          rockets.splice(i, 1);
        }
      }

      // Luminous firework rays & sparks
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.prevX = s.x;
        s.prevY = s.y;
        s.x += s.vx;
        s.y += s.vy;
        s.vx *= 0.968;
        s.vy = s.vy * 0.968 + s.gravity;
        s.alpha -= s.decay;
        s.phase += 0.38;

        if (s.alpha <= 0) {
          sparks.splice(i, 1);
          continue;
        }

        const flicker = s.strobe ? (Math.sin(s.phase) > 0 ? 1 : 0.42) : 1;
        ctx.globalAlpha = Math.max(0, s.alpha * flicker);

        // Glowing streak tail
        ctx.beginPath();
        ctx.moveTo(s.prevX, s.prevY);
        ctx.lineTo(s.x, s.y);
        ctx.strokeStyle = s.color;
        ctx.lineWidth = s.size * 1.35;
        ctx.lineCap = 'round';
        ctx.stroke();

        // Bright ember core
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size * 0.72, 0, Math.PI * 2);
        ctx.fillStyle = s.alpha > 0.55 ? '#ffffff' : s.color;
        ctx.fill();
      }

      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      fireworksRaf = requestAnimationFrame(tick);
    }

    fireworksRaf = requestAnimationFrame(tick);
  }

  function stopChristmasFireworks() {
    if (fireworksRaf) {
      cancelAnimationFrame(fireworksRaf);
      fireworksRaf = null;
    }
    if (fireworksInterval) {
      clearInterval(fireworksInterval);
      fireworksInterval = null;
    }
    const canvas = document.getElementById('xmasFireworksCanvas');
    if (canvas) {
      if (canvas._fwResize) {
        window.removeEventListener('resize', canvas._fwResize);
        canvas._fwResize = null;
      }
      const ctx = canvas.getContext('2d');
      if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  }

  let santaSleighAudio = null;
  let santaAudioMuted = false;
  let santaFlightRaf = null;
  let santaReindeerReady = false;

  function buildAdventReindeerSVG({ x, y, scale, isBack, harnessColor, phase, isRudolph }) {
    const fur = isBack ? 'url(#furBack)' : 'url(#furFront)';
    const belly = isBack ? 'url(#bellyBack)' : 'url(#bellyFront)';
    const legFarColor = isBack ? '#3d1c0a' : '#5e2b0f';
    const harnessMain = harnessColor === 'green' ? '#16a34a' : '#dc2626';
    const harnessTrim = harnessColor === 'green' ? '#dc2626' : '#16a34a';

    const noseMarkup = isRudolph
      ? `<circle cx="96" cy="24" r="19" fill="url(#rudolphHalo)" class="rudolph-aura"/>
         <g class="rudolph-aura" stroke="#fef08a" stroke-width="1.3" stroke-linecap="round" opacity="0.85">
           <line x1="96" y1="8" x2="96" y2="14"/><line x1="96" y1="34" x2="96" y2="40"/>
           <line x1="80" y1="24" x2="86" y2="24"/><line x1="106" y1="24" x2="112" y2="24"/>
         </g>
         <circle cx="96" cy="24" r="4.6" fill="#ff1e1e"/>
         <circle cx="94.8" cy="22.8" r="1.5" fill="#ffffff" opacity="0.9"/>`
      : `<circle cx="95" cy="24" r="3" fill="#1c1917"/>`;

    return `
      <g transform="translate(${x}, ${y}) scale(${scale})">
        <g class="reindeer-group" style="--phase: ${phase}s;">
          <g class="leg-back-far">
            <path d="M22 52 L10 74 L2 86" stroke="${legFarColor}" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
            <path d="M2 86 L-3 89" stroke="#1c1917" stroke-width="5.5" stroke-linecap="round"/>
          </g>
          <g class="leg-front-far">
            <path d="M62 52 L76 68 L84 82" stroke="${legFarColor}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
            <path d="M84 82 L88 85" stroke="#1c1917" stroke-width="5" stroke-linecap="round"/>
          </g>
          <g class="reindeer-tail">
            <path d="M12 44 C2 38, 0 48, 9 50 Z" fill="${belly}"/>
          </g>
          <path d="M12 46 C18 32, 46 32, 60 36 C68 28, 72 18, 78 14 C86 12, 92 18, 95 23 C96 28, 90 32, 81 32 C76 42, 72 54, 58 58 C42 62, 20 60, 12 46 Z" fill="${fur}"/>
          <path d="M24 55 C38 59, 58 57, 68 48 C74 42, 78 33, 81 28 C76 30, 70 39, 64 46 C52 53, 36 54, 24 55 Z" fill="${belly}" opacity="0.92"/>
          <g stroke="url(#antlerGrad)" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" fill="none">
            <path d="M77 14 C72 4, 64 -4, 56 -6 M68 2 L68 -8 M62 -2 L54 2"/>
            <path d="M81 13 C80 2, 76 -8, 69 -12 M78 0 L86 -6 M74 -6 L76 -15 M72 -8 L63 -10"/>
          </g>
          <path d="M75 17 C68 12, 63 16, 68 21 Z" fill="${fur}"/>
          <path d="M73 17 C69 15, 67 17, 69 19 Z" fill="#f5d0b5"/>
          <circle cx="84" cy="21" r="2.2" fill="#0f172a"/>
          <circle cx="84.7" cy="20.2" r="0.8" fill="#ffffff"/>
          <path d="M62 34 C66 44, 63 54, 54 57" stroke="${harnessMain}" stroke-width="5.5" stroke-linecap="round" fill="none"/>
          <path d="M38 35 C42 46, 40 56, 36 59" stroke="${harnessTrim}" stroke-width="4.5" stroke-linecap="round" fill="none"/>
          <path d="M40 46 Q52 49, 63 45" stroke="${harnessMain}" stroke-width="3.2" fill="none"/>
          <path d="M79 18 Q86 24, 92 25" stroke="${harnessMain}" stroke-width="1.8" fill="none"/>
          <circle cx="63" cy="40" r="2.8" fill="url(#goldShine)"/>
          <circle cx="61" cy="48" r="2.8" fill="url(#goldShine)"/>
          <circle cx="56" cy="54" r="2.8" fill="url(#goldShine)"/>
          <circle cx="40" cy="46" r="2.6" fill="url(#goldShine)"/>
          <g class="leg-back">
            <path d="M24 52 L14 72 L4 88" stroke="${fur}" stroke-width="7.2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
            <path d="M4 88 L-1 92" stroke="#1c1917" stroke-width="6" stroke-linecap="round"/>
          </g>
          <g class="leg-front">
            <path d="M60 52 L74 64 L85 78" stroke="${fur}" stroke-width="6.8" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
            <path d="M85 78 L90 81" stroke="#1c1917" stroke-width="5.5" stroke-linecap="round"/>
          </g>
          ${noseMarkup}
        </g>
      </g>`;
  }

  function ensureSantaReindeerBuilt() {
    if (santaReindeerReady) return;
    const backLayer = document.getElementById('xmasBackReindeerLayer');
    const frontLayer = document.getElementById('xmasFrontReindeerLayer');
    if (!backLayer || !frontLayer) return;

    const backCfg = [
      { x: 350, y: 74, scale: 0.90, isBack: true, harnessColor: 'green', phase: -0.15, isRudolph: false },
      { x: 492, y: 64, scale: 0.92, isBack: true, harnessColor: 'red', phase: -0.42, isRudolph: false },
      { x: 634, y: 52, scale: 0.94, isBack: true, harnessColor: 'green', phase: -0.68, isRudolph: false },
    ];
    const frontCfg = [
      { x: 368, y: 102, scale: 1.04, isBack: false, harnessColor: 'red', phase: 0.0, isRudolph: false },
      { x: 512, y: 90, scale: 1.06, isBack: false, harnessColor: 'green', phase: -0.28, isRudolph: false },
      { x: 656, y: 76, scale: 1.10, isBack: false, harnessColor: 'red', phase: -0.52, isRudolph: true },
    ];

    backLayer.innerHTML = backCfg.map(buildAdventReindeerSVG).join('');
    frontLayer.innerHTML = frontCfg.map(buildAdventReindeerSVG).join('');
    santaReindeerReady = true;
  }

  function startSantaFlight() {
    const canvas = document.getElementById('xmasSantaTrailCanvas');
    const rig = document.getElementById('xmasSantaRig');
    if (!canvas || !rig) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ensureSantaReindeerBuilt();
    stopSantaFlight();

    let viewW = window.innerWidth;
    let viewH = window.innerHeight;
    function resize() {
      viewW = window.innerWidth;
      viewH = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(viewW * dpr);
      canvas.height = Math.floor(viewH * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    window.addEventListener('resize', resize);
    canvas._santaResize = resize;
    resize();

    const MAGIC_COLORS = ['#fde047', '#f59e0b', '#f472b6', '#fb7185', '#22d3ee', '#ffffff'];
    const particles = [];
    const rigWInit = rig.offsetWidth || 440;
    // Start in view right after opening, flying across the sky lane above the celebration card
    let x = -Math.min(180, rigWInit * 0.38);
    let baseY = Math.max(24, Math.min(72, viewH * 0.06));
    let flying = true;
    let pauseTimer = 0;
    let lastTime = performance.now();

    function spawnParticle(px, py, isRudolph) {
      if (particles.length > 200) return;
      const r = Math.random();
      const kind = isRudolph ? 'spark' : (r < 0.54 ? 'dust' : (r < 0.84 ? 'star' : 'snow'));
      particles.push({
        kind,
        x: px + (Math.random() - 0.5) * 18,
        y: py + (Math.random() - 0.5) * 16,
        vx: -Math.random() * 52 - 14,
        vy: (Math.random() - 0.5) * 20 + (kind === 'snow' ? 18 : 6),
        size: isRudolph ? Math.random() * 2.8 + 1.6 : (kind === 'dust' ? Math.random() * 2.4 + 1.1 : Math.random() * 4.4 + 2.5),
        life: 0,
        maxLife: isRudolph ? Math.random() * 0.5 + 0.3 : Math.random() * 1.0 + 0.55,
        color: isRudolph ? (Math.random() > 0.35 ? '#ff4d4d' : '#fde047') : (kind === 'snow' ? '#e0f2fe' : MAGIC_COLORS[Math.floor(Math.random() * MAGIC_COLORS.length)]),
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 4.5,
      });
    }

    function localToScreen(rx, ry, rw, rh, ang, u, v) {
      const cx = rx + rw * 0.5;
      const cy = ry + rh * 0.5;
      const dx = (u - 0.5) * rw;
      const dy = (v - 0.5) * rh;
      const cos = Math.cos(ang);
      const sin = Math.sin(ang);
      return { x: cx + dx * cos - dy * sin, y: cy + dx * sin + dy * cos };
    }

    function getWaveY(xp, span) {
      const p = xp / Math.max(1, span);
      const amp1 = Math.min(26, viewH * 0.036);
      const amp2 = Math.min(10, viewH * 0.015);
      return baseY + Math.sin(p * Math.PI * 2.4) * amp1 + Math.sin(p * Math.PI * 5.0) * amp2;
    }

    function drawStar(cx, cy, outerR, color, alpha, rot) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rot);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = color;
      ctx.beginPath();
      const innerR = outerR * 0.34;
      for (let k = 0; k < 8; k++) {
        const rad = k % 2 === 0 ? outerR : innerR;
        const ang = (k * Math.PI) / 4;
        const sx = Math.cos(ang) * rad;
        const sy = Math.sin(ang) * rad;
        if (k === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    function frame(now) {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const rigW = rig.offsetWidth || 440;
      const rigH = rig.offsetHeight || (rigW * 250) / 860;
      const span = viewW + rigW + 140;

      if (flying) {
        const speed = viewW < 640 ? 155 : 210;
        x += speed * dt;
        const y = getWaveY(x + rigW, span);
        const yNext = getWaveY(x + rigW + 18, span);
        const pitch = Math.max(-0.22, Math.min(0.22, Math.atan2(yNext - y, 18) * 0.85));
        rig.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${pitch.toFixed(4)}rad)`;

        const sleighEmit = localToScreen(x, y, rigW, rigH, pitch, 0.14, 0.84);
        const rudolphPos = localToScreen(x, y, rigW, rigH, pitch, 0.885, 0.41);
        spawnParticle(sleighEmit.x, sleighEmit.y, false);
        spawnParticle(sleighEmit.x, sleighEmit.y, false);
        if (Math.random() < 0.72) spawnParticle(rudolphPos.x, rudolphPos.y, true);

        if (x > viewW + 80) {
          flying = false;
          pauseTimer = 1.4;
        }
      } else {
        pauseTimer -= dt;
        if (pauseTimer <= 0) {
          x = -rigW - 40;
          baseY = Math.max(22, Math.min(76, viewH * (0.04 + Math.random() * 0.05)));
          flying = true;
        }
      }

      ctx.clearRect(0, 0, viewW, viewH);
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          particles.splice(i, 1);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vRot * dt;

        const prog = p.life / p.maxLife;
        const alpha = Math.sin((1 - prog) * Math.PI * 0.5);
        const scale = 1 - prog * 0.45;

        if (p.kind === 'star') {
          drawStar(p.x, p.y, p.size * scale, p.color, alpha, p.rot);
        } else {
          ctx.globalAlpha = alpha;
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, Math.max(0.6, p.size * scale), 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
      santaFlightRaf = requestAnimationFrame(frame);
    }

    santaFlightRaf = requestAnimationFrame(frame);
  }

  function stopSantaFlight() {
    if (santaFlightRaf) {
      cancelAnimationFrame(santaFlightRaf);
      santaFlightRaf = null;
    }
    const canvas = document.getElementById('xmasSantaTrailCanvas');
    if (canvas) {
      if (canvas._santaResize) {
        window.removeEventListener('resize', canvas._santaResize);
        canvas._santaResize = null;
      }
      const ctx = canvas.getContext('2d');
      if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  }

  function playSantaAudio() {
    if (santaAudioMuted) return;
    if (!santaSleighAudio) {
      santaSleighAudio = new Audio('assets/campanas-trineo.mp3');
      santaSleighAudio.loop = true;
      santaSleighAudio.volume = 0.65;
    }
    santaSleighAudio.currentTime = 0;
    santaSleighAudio.play().catch(() => {});
  }

  function stopSantaAudio() {
    if (!santaSleighAudio) return;
    santaSleighAudio.pause();
    santaSleighAudio.currentTime = 0;
  }

  function showChristmasFinale(entry, allCompleted = false) {
    const overlay = document.getElementById('christmasFinaleOverlay');
    if (!overlay || !entry) return;

    const sub = document.getElementById('christmasFinaleSubtitle');
    const poster = document.getElementById('christmasFinalePoster');
    const title = document.getElementById('christmasFinaleMovieTitle');
    const meta = document.getElementById('christmasFinaleMovieMeta');
    const playBtn = document.getElementById('christmasFinalePlayBtn');
    const audioBtn = document.getElementById('christmasFinaleAudioBtn');
    const confettiWrap = document.getElementById('christmasFinaleConfetti');

    if (audioBtn) {
      audioBtn.textContent = santaAudioMuted ? '🔇 Silencio' : '🔊 Sonido';
      if (!audioBtn.dataset.bound) {
        audioBtn.dataset.bound = '1';
        audioBtn.addEventListener('click', () => {
          santaAudioMuted = !santaAudioMuted;
          audioBtn.textContent = santaAudioMuted ? '🔇 Silencio' : '🔊 Sonido';
          if (santaAudioMuted) {
            stopSantaAudio();
          } else {
            playSantaAudio();
          }
        });
      }
    }

    if (sub) {
      sub.textContent = allCompleted
        ? '¡Completaste las 24 películas del Calendario de Adviento! Disfruta una Navidad mágica en PelisStart.'
        : 'Has descubierto la última casilla de Nochebuena del Calendario de Adviento. ¡Que disfrutes la función!';
    }
    if (poster) {
      poster.src = entry.poster || '';
      poster.alt = entry.title || '';
    }
    if (title) title.textContent = entry.title || '';
    if (meta) meta.textContent = `Día ${entry.day} • ${entry.year} • ★ ${entry.rating}`;
    if (playBtn) playBtn.dataset.movieId = entry.id;

    if (confettiWrap) {
      const colors = ['#ff2e4c', '#ffd43b', '#22ff7a', '#38d6ff', '#ffffff', '#ff8c24'];
      const icons = ['✦', '❄', '★', '●'];
      confettiWrap.innerHTML = Array.from({ length: 28 }, (_, idx) => {
        const left = (idx * 3.5 + Math.random() * 2.5).toFixed(1);
        const delay = (Math.random() * 1.4).toFixed(2);
        const dur = (2.6 + Math.random() * 1.8).toFixed(2);
        const color = colors[idx % colors.length];
        const symbol = icons[idx % icons.length];
        const size = (12 + (idx % 4) * 4);
        return `<span class="xmas-confetti-piece" style="left:${left}%;animation-delay:${delay}s;animation-duration:${dur}s;color:${color};font-size:${size}px;">${symbol}</span>`;
      }).join('');
    }

    overlay.classList.remove('hidden');
    playSantaAudio();
    startSantaFlight();
    startChristmasFireworks();
  }

  function closeChristmasFinale() {
    const overlay = document.getElementById('christmasFinaleOverlay');
    if (!overlay) return;
    overlay.classList.add('hidden');
    stopChristmasFireworks();
    stopSantaFlight();
    stopSantaAudio();
    const confettiWrap = document.getElementById('christmasFinaleConfetti');
    if (confettiWrap) confettiWrap.innerHTML = '';
  }
  function getAdventDateStatus() {
    const now = new Date();
    const month = now.getMonth(); // 11 = diciembre
    const date = now.getDate();
    if (month === 11) {
      return {
        isDecember: true,
        todayDate: date,
        unlockedUpTo: Math.min(24, date),
        daysUntilDec1: 0,
      };
    }
    const targetYear = month < 11 ? now.getFullYear() : now.getFullYear() + 1;
    const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const dec1 = new Date(targetYear, 11, 1);
    const daysUntilDec1 = Math.max(1, Math.round((dec1 - todayMidnight) / 86400000));
    return {
      isDecember: false,
      todayDate: 0,
      unlockedUpTo: 0,
      daysUntilDec1,
    };
  }

  function renderAdventCalendar(justOpenedDay = null) {
    if (!dom.adventGrid) return;
    const { isDecember, todayDate, unlockedUpTo, daysUntilDec1 } = getAdventDateStatus();

    // Garantiza que nunca queden guardadas casillas futuras bloqueadas
    let pruned = false;
    Array.from(state.openedAdventDays).forEach((d) => {
      if (d > unlockedUpTo) {
        state.openedAdventDays.delete(d);
        pruned = true;
      }
    });
    if (pruned) {
      saveJson(STORAGE_KEYS.advent, Array.from(state.openedAdventDays));
    }

    const openedCount = state.openedAdventDays.size;
    if (dom.adventProgressBadge) {
      dom.adventProgressBadge.textContent = `${openedCount} / ${ADVENT_CALENDAR.length} abiertas`;
    }

    const subtitleEl = document.getElementById('adventSubtitle');
    if (subtitleEl) {
      if (!isDecember) {
        subtitleEl.textContent = `🔒 Cada película se desbloquea en su día de diciembre (del 1 al 24). Faltan ${daysUntilDec1} ${daysUntilDec1 === 1 ? 'día' : 'días'} para abrir el Día 1.`;
      } else if (todayDate <= 24) {
        subtitleEl.textContent = `🎄 Hoy es ${todayDate} de diciembre: ya puedes abrir hasta el Día ${unlockedUpTo}. Las demás casillas se desbloquean en su fecha.`;
      } else {
        subtitleEl.textContent = '🎄 ¡Feliz Navidad! Todas las casillas del Calendario de Adviento ya están desbloqueadas.';
      }
    }

    dom.adventGrid.innerHTML = ADVENT_CALENDAR.map((entry) => {
      const isLocked = entry.day > unlockedUpTo;
      const isToday = isDecember && entry.day === todayDate;
      const isOpened = !isLocked && state.openedAdventDays.has(entry.day);
      const isJustOpened = justOpenedDay === entry.day;
      const watched = Boolean(state.progress[entry.id]?.time > 15 || state.history.some((h) => h.id === entry.id));

      if (isLocked) {
        return `
          <button type="button" class="advent-door is-wrapped is-locked" data-advent-day="${entry.day}" aria-disabled="true" aria-label="Día ${entry.day} bloqueado hasta el ${entry.day} de diciembre">
            <span class="advent-ribbon-v" aria-hidden="true"></span>
            <span class="advent-ribbon-h" aria-hidden="true"></span>
            <span class="advent-day-num">${entry.day}</span>
            <span class="advent-day-label">Diciembre</span>
            <span class="advent-door-hint">🔒 ${entry.day} Dic</span>
          </button>`;
      }

      if (!isOpened) {
        return `
          <button type="button" class="advent-door is-wrapped ${isToday ? 'is-today' : ''}" data-advent-day="${entry.day}" aria-label="Abrir día ${entry.day} de diciembre">
            <span class="advent-ribbon-v" aria-hidden="true"></span>
            <span class="advent-ribbon-h" aria-hidden="true"></span>
            ${isToday ? '<span class="advent-today-badge">¡Hoy!</span>' : ''}
            <span class="advent-day-num">${entry.day}</span>
            <span class="advent-day-label">Diciembre</span>
            <span class="advent-door-hint">🎁 Toca para abrir</span>
          </button>`;
      }

      return `
        <button type="button" class="advent-door is-opened ${isToday ? 'is-today' : ''} ${isJustOpened ? 'is-revealing' : ''}" data-advent-day="${entry.day}" aria-label="Ver Día ${entry.day}: ${escapeHtml(entry.title)}">
          <div class="advent-poster-wrap">
            <img src="${escapeHtml(entry.poster)}" alt="${escapeHtml(entry.title)}" loading="lazy" />
            <span class="advent-day-pill">Día ${entry.day}</span>
            ${watched ? '<span class="advent-watched-pill">✓ Vista</span>' : ''}
            <span class="advent-play-overlay" aria-hidden="true">▶ Ver ahora</span>
          </div>
          <div class="advent-card-info">
            <strong class="advent-movie-title">${escapeHtml(entry.title)}</strong>
            <span class="advent-movie-meta">${escapeHtml(entry.year)} • ★ ${escapeHtml(entry.rating)}</span>
          </div>
        </button>`;
    }).join('');
  }

  function openAdventModal() {
    if (!dom.adventModal) return;
    if (dom.mobileMenu) dom.mobileMenu.classList.add('hidden');
    renderAdventCalendar();
    dom.adventModal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
  }

  function closeAdventModal() {
    if (!dom.adventModal) return;
    dom.adventModal.classList.add('hidden');
    if (dom.playerModal.classList.contains('hidden')) {
      document.body.style.overflow = '';
    }
  }

  /* ==================== Welcome / Advent Intro Modal ==================== */
  function markWelcomeSeen() {
    try {
      localStorage.setItem(STORAGE_KEYS.welcomeSeen, new Date().toISOString().slice(0, 10));
    } catch {
      // Ignore storage issues
    }
  }

  function shouldShowWelcomeModal() {
    let lastSeen = '';
    try {
      lastSeen = localStorage.getItem(STORAGE_KEYS.welcomeSeen) || '';
    } catch {
      return true;
    }
    if (!lastSeen) return true;
    // Recordatorio navideño: si es diciembre y no se ha mostrado en diciembre de este año, volver a mostrarlo
    const now = new Date();
    if (now.getMonth() === 11) {
      const dec1ThisYear = `${now.getFullYear()}-12-01`;
      return lastSeen < dec1ThisYear;
    }
    return false;
  }

  function openWelcomeModal() {
    if (!dom.welcomeModal) return;
    dom.welcomeModal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
  }

  function closeWelcomeModal(markAsSeen = true) {
    if (!dom.welcomeModal) return;
    dom.welcomeModal.classList.add('hidden');
    if (markAsSeen) markWelcomeSeen();
    if (
      dom.playerModal.classList.contains('hidden') &&
      dom.adventModal.classList.contains('hidden') &&
      (!dom.legalModal || dom.legalModal.classList.contains('hidden')) &&
      (!dom.apiModal || dom.apiModal.classList.contains('hidden'))
    ) {
      document.body.style.overflow = '';
    }
  }

  function isAgeConfirmed() {
    try {
      return localStorage.getItem(STORAGE_KEYS.ageConfirmed) === '1';
    } catch {
      return false;
    }
  }

  function maybeShowAgeGate() {
    if (isAgeConfirmed() || !dom.ageGateModal) return;
    dom.ageGateModal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
  }

  function confirmAgeGate() {
    try {
      localStorage.setItem(STORAGE_KEYS.ageConfirmed, '1');
    } catch {
      // ignore
    }
    dom.ageGateModal?.classList.add('hidden');
    if (
      dom.playerModal.classList.contains('hidden') &&
      dom.adventModal.classList.contains('hidden') &&
      (!dom.legalModal || dom.legalModal.classList.contains('hidden')) &&
      (!dom.apiModal || dom.apiModal.classList.contains('hidden'))
    ) {
      document.body.style.overflow = '';
    }
  }

  function setLegalLang(lang) {
    if (!dom.legalModal) return;
    const body = dom.legalModal.querySelector('.legal-body');
    const valid = ['es', 'en', 'pt'].includes(lang) ? lang : 'es';
    if (body) {
      body.classList.remove('lang-es', 'lang-en', 'lang-pt');
      body.classList.add(`lang-${valid}`);
    }
    dom.legalModal.querySelectorAll('.legal-lang-btn').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.legalLang === valid);
    });
    try {
      localStorage.setItem(STORAGE_KEYS.legalLang, valid);
    } catch {
      // ignore
    }
  }

  function openLegalModal(section = 'aviso') {
    if (!dom.legalModal) return;
    let savedLang = 'es';
    try {
      savedLang = localStorage.getItem(STORAGE_KEYS.legalLang) || 'es';
    } catch {
      savedLang = 'es';
    }
    setLegalLang(savedLang);
    dom.legalModal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
    const target = dom.legalModal.querySelector(`#legal-${section}`);
    if (target) {
      requestAnimationFrame(() => target.scrollIntoView({ block: 'start', behavior: 'smooth' }));
    }
  }

  function closeLegalModal() {
    if (!dom.legalModal) return;
    dom.legalModal.classList.add('hidden');
    if (
      dom.playerModal.classList.contains('hidden') &&
      dom.adventModal.classList.contains('hidden') &&
      (!dom.apiModal || dom.apiModal.classList.contains('hidden'))
    ) {
      document.body.style.overflow = '';
    }
  }

  function isAnyModalOpen() {
    return (
      !dom.playerModal.classList.contains('hidden') ||
      !dom.adventModal.classList.contains('hidden') ||
      (dom.legalModal && !dom.legalModal.classList.contains('hidden')) ||
      (dom.apiModal && !dom.apiModal.classList.contains('hidden')) ||
      (dom.adminModal && !dom.adminModal.classList.contains('hidden'))
    );
  }

  // Muestra el cartel de bienvenida cuando el backend reporta una versión
  // distinta a la última que este navegador vio (nuevo deploy/actualización).
  async function checkAppVersion() {
    try {
      const res = await fetch('/api/version', { cache: 'no-store' });
      const data = await res.json();
      const version = String(data?.version || '').trim();
      if (!version) return;
      let seen = '';
      try {
        seen = localStorage.getItem(STORAGE_KEYS.appVersion) || '';
      } catch {
        seen = '';
      }
      if (seen === version) return;
      try {
        localStorage.setItem(STORAGE_KEYS.appVersion, version);
      } catch {
        // ignore
      }
      setTimeout(() => {
        if (!isAnyModalOpen()) openWelcomeModal();
      }, 900);
    } catch {
      // Sin conexión al endpoint de versión: no mostrar nada.
    }
  }

  function maybeShowWelcomeModal() {
    if (!shouldShowWelcomeModal()) return;
    // Pequeño retraso para que la bienvenida no tape la carga inicial del catálogo
    setTimeout(() => {
      if (!isAnyModalOpen()) openWelcomeModal();
    }, 900);
  }

  function showToast(message) {
    if (!dom.toastContainer) return;
    const toast = document.createElement('div');
    toast.className = 'toast-item';
    toast.innerHTML = `<span class="toast-dot"></span><span>${escapeHtml(message)}</span>`;
    dom.toastContainer.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = '0';
      setTimeout(() => toast.remove(), 300);
    }, 2600);
  }

  /* ==================== Christmas Snowfall + Colored Stars (60+ FPS Optimized) ==================== */
  function initSnowfall() {
    const canvas = document.getElementById('nieveCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    // Pre-render soft-glow white snowflake sprite
    const sprite = document.createElement('canvas');
    sprite.width = 24;
    sprite.height = 24;
    const sctx = sprite.getContext('2d');
    const grad = sctx.createRadialGradient(12, 12, 1, 12, 12, 11);
    grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
    grad.addColorStop(0.45, 'rgba(255, 255, 255, 0.75)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    sctx.fillStyle = grad;
    sctx.fillRect(0, 0, 24, 24);

    // Pre-render colorful Christmas star sprites (✦ sparkle & ★ star with colored halo)
    const starColors = [
      { core: '#ffe66d', glow: 'rgba(255, 212, 59, 0.55)' },
      { core: '#ff4764', glow: 'rgba(255, 46, 76, 0.55)' },
      { core: '#38ff8c', glow: 'rgba(34, 255, 122, 0.5)' },
      { core: '#52dfff', glow: 'rgba(56, 214, 255, 0.52)' },
      { core: '#ff9d3b', glow: 'rgba(255, 140, 36, 0.52)' },
      { core: '#ff6ad5', glow: 'rgba(255, 71, 194, 0.5)' },
    ];

    const starSprites = [];
    starColors.forEach((palette, idx) => {
      const cnv = document.createElement('canvas');
      cnv.width = 32;
      cnv.height = 32;
      const g = cnv.getContext('2d');

      const halo = g.createRadialGradient(16, 16, 1, 16, 16, 15);
      halo.addColorStop(0, palette.glow);
      halo.addColorStop(0.55, palette.glow.replace(/[\d.]+\)$/, '0.18)'));
      halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
      g.fillStyle = halo;
      g.fillRect(0, 0, 32, 32);

      g.fillStyle = palette.core;
      g.beginPath();
      if (idx % 2 === 0) {
        // 4-point sparkle star ✦
        g.moveTo(16, 4);
        g.quadraticCurveTo(17.8, 14.2, 28, 16);
        g.quadraticCurveTo(17.8, 17.8, 16, 28);
        g.quadraticCurveTo(14.2, 17.8, 4, 16);
        g.quadraticCurveTo(14.2, 14.2, 16, 4);
      } else {
        // 5-point Christmas star ★
        const outer = 10.5;
        const inner = 4.6;
        for (let p = 0; p < 10; p++) {
          const r = p % 2 === 0 ? outer : inner;
          const a = -Math.PI / 2 + (p * Math.PI) / 5;
          const px = 16 + Math.cos(a) * r;
          const py = 16 + Math.sin(a) * r;
          if (p === 0) g.moveTo(px, py);
          else g.lineTo(px, py);
        }
      }
      g.closePath();
      g.fill();

      // White-hot sparkle core
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.arc(16, 16, 1.9, 0, Math.PI * 2);
      g.fill();

      starSprites.push(cnv);
    });

    let ancho = window.innerWidth;
    let alto = window.innerHeight;
    let copos = [];

    function crearCopo(randomY = false) {
      const isStar = Math.random() < 0.24;
      return {
        isStar,
        tex: isStar ? starSprites[Math.floor(Math.random() * starSprites.length)] : sprite,
        x: Math.random() * ancho,
        y: randomY ? Math.random() * alto : -14 - Math.random() * 40,
        radio: isStar ? Math.random() * 2.2 + 2.4 : Math.random() * 2.8 + 1.0,
        velocidadY: isStar ? Math.random() * 1.6 + 0.85 : Math.random() * 1.9 + 0.9,
        velocidadX: Math.random() * 0.9 - 0.45,
        opacidad: isStar ? Math.random() * 0.35 + 0.62 : Math.random() * 0.55 + 0.35,
        oscilacionVel: Math.random() * 0.025 + 0.008,
        oscilacionAmplitud: Math.random() * 14 + 4,
        angulo: Math.random() * Math.PI * 2,
      };
    }

    function redimensionar() {
      ancho = window.innerWidth;
      alto = window.innerHeight;
      canvas.width = ancho;
      canvas.height = alto;
      const targetCount = Math.min(210, Math.max(75, Math.floor(ancho / 7.5)));
      copos = Array.from({ length: targetCount }, () => crearCopo(true));
    }

    window.addEventListener('resize', redimensionar);
    redimensionar();

    let lastTime = performance.now();
    let snowPaused = false;
    let snowRafId = 0;

    function pauseSnow() {
      snowPaused = true;
      if (snowRafId) {
        cancelAnimationFrame(snowRafId);
        snowRafId = 0;
      }
      ctx.clearRect(0, 0, ancho, alto);
    }

    function resumeSnow() {
      if (!snowPaused) return;
      snowPaused = false;
      lastTime = performance.now();
      snowRafId = requestAnimationFrame(animarNieve);
    }

    window.__snowfall = { pause: pauseSnow, resume: resumeSnow };

    function animarNieve(now) {
      if (snowPaused) {
        snowRafId = 0;
        return;
      }
      snowRafId = requestAnimationFrame(animarNieve);
      const dt = Math.min(0.05, (now - lastTime) / 1000) * 60;
      lastTime = now;

      ctx.clearRect(0, 0, ancho, alto);

      for (let i = 0; i < copos.length; i++) {
        const c = copos[i];
        const size = c.isStar ? c.radio * 4.2 : c.radio * 3.2;

        ctx.globalAlpha = c.isStar
          ? c.opacidad * (0.78 + 0.22 * Math.sin(c.angulo * 2.4))
          : c.opacidad;
        ctx.drawImage(c.tex, c.x - size * 0.5, c.y - size * 0.5, size, size);

        c.y += c.velocidadY * dt;
        c.angulo += c.oscilacionVel * dt;
        c.x += (c.velocidadX + Math.sin(c.angulo) * (c.oscilacionAmplitud * 0.035)) * dt;

          if (c.y > alto + 16 || c.x < -20 || c.x > ancho + 20) {
            copos[i] = crearCopo(false);
          }
        }

        ctx.globalAlpha = 1;
      }

      snowRafId = requestAnimationFrame(animarNieve);
    }

    async function loadTopPlayedFeed(shouldRender = true) {
      const items = await fetchTopPlayed(18);
      if (!Array.isArray(items)) return;
      state.topPlayedItems = items;
      for (const item of items) {
        if (!CATALOG.some((c) => c.id === item.id)) {
          state.customItemsById.set(item.id, item);
        }
      }
      if (shouldRender) {
        renderCatalog();
      }
    }

    /* ==================== Superadmin Stats Panel ==================== */
    const ADMIN_EVENT_LABELS = {
      page_view: 'Visita',
      search: 'Búsqueda',
      media_view: 'Vista de título',
      provider_select: 'Proveedor',
      play: 'Reproducción',
      section_view: 'Sección',
      advent_open: 'Adviento',
      advent_reset: 'Reset Adviento',
    };

    function saveAdminModalState(tab = 'stats') {
      try {
        localStorage.setItem(STORAGE_KEYS.adminModal, JSON.stringify({ open: true, tab }));
      } catch {
        // storage unavailable; persistence is best-effort
      }
    }

    function clearAdminModalState() {
      try {
        localStorage.removeItem(STORAGE_KEYS.adminModal);
      } catch {
        // ignore
      }
    }

    function getAdminModalState() {
      try {
        return JSON.parse(localStorage.getItem(STORAGE_KEYS.adminModal) || 'null');
      } catch {
        return null;
      }
    }

    function openAdminModal() {
      if (!dom.adminModal) return;
      if (dom.mobileMenu) dom.mobileMenu.classList.add('hidden');
      dom.adminModal.classList.remove('hidden');
      document.body.style.overflow = 'hidden';
      saveAdminModalState(state.adminTab || 'stats');
      syncAdminModalState();
      if (getAdminState().admin) loadAdminDashboard();
    }

    function closeAdminModal() {
      if (!dom.adminModal) return;
      clearAdminModalState();
      dom.adminModal.classList.add('hidden');
      if (
        dom.playerModal.classList.contains('hidden') &&
        dom.adventModal.classList.contains('hidden') &&
        (dom.apiModal && dom.apiModal.classList.contains('hidden')) &&
        (dom.welcomeModal && dom.welcomeModal.classList.contains('hidden'))
      ) {
        document.body.style.overflow = '';
      }
    }

    function syncAdminModalState() {
      const { admin, user } = getAdminState();
      dom.adminLoginView?.classList.toggle('hidden', Boolean(admin));
      dom.adminDashboardView?.classList.toggle('hidden', !admin);
      if (admin && user?.email) {
        if (dom.adminUserEmail) dom.adminUserEmail.textContent = user.email;
      }
    }

    function renderAdminStatList(el, rows, emptyText = 'Sin datos aún') {
      if (!el) return;
      if (!Array.isArray(rows) || rows.length === 0) {
        el.innerHTML = `<li class="empty-note">${escapeHtml(emptyText)}</li>`;
        return;
      }
      el.innerHTML = rows
        .map((r) => {
          const label = r.label || r.stat_key || '';
          const count = Number(r.count) || 0;
          return `<li><span class="stat-label" title="${escapeHtml(label)}">${escapeHtml(label)}</span><span class="stat-count">${count}</span></li>`;
        })
        .join('');
    }

    function statRows(stats, prefix, limit = 10) {
      return (stats || [])
        .filter((s) => String(s.stat_key || '').startsWith(prefix))
        .sort((a, b) => (Number(b.count) || 0) - (Number(a.count) || 0))
        .slice(0, limit)
        .map((s) => ({ label: s.label || s.stat_key, count: s.count, key: s.stat_key }));
    }

    function renderAdminWeeklyChart(days) {
      if (!dom.adminWeeklyChart) return;
      if (!Array.isArray(days) || days.length === 0) {
        dom.adminWeeklyChart.innerHTML = `<span class="empty-note">Sin datos todavía</span>`;
        return;
      }
      const maxVisits = Math.max(1, ...days.map((d) => d.visits + d.plays));
      dom.adminWeeklyChart.innerHTML = days
        .map((d) => {
          const total = d.visits + d.plays;
          const h = Math.max(4, Math.round((total / maxVisits) * 120));
          const label = new Date(`${d.date}T12:00:00`).toLocaleDateString('es-MX', { weekday: 'short', day: 'numeric' });
          return `<div class="admin-bar-col" title="${d.date}: ${d.visits} visitas · ${d.plays} plays · ${d.sessions} sesiones">
            <div class="admin-bar-stack">
              <div class="admin-bar admin-bar-plays" style="height:${Math.max(2, Math.round((d.plays / maxVisits) * 120))}px"></div>
              <div class="admin-bar admin-bar-visits" style="height:${Math.max(2, Math.round((d.visits / maxVisits) * 120))}px"></div>
            </div>
            <span class="admin-bar-lbl">${escapeHtml(label)}</span>
            <span class="admin-bar-val">${total}</span>
          </div>`;
        })
        .join('');
    }

    async function openAdminTitleDetail(mediaId, fallbackTitle = '') {
      if (!dom.adminTitleDetailPanel || !mediaId) return;
      dom.adminTitleDetailPanel.classList.remove('hidden');
      if (dom.adminTitleDetailName) dom.adminTitleDetailName.textContent = fallbackTitle || mediaId;
      if (dom.adminTitleDetailBody) {
        dom.adminTitleDetailBody.innerHTML = `<span class="empty-note">Cargando…</span>`;
      }
      try {
        const t = await adminGetTitleStats(mediaId);
        if (dom.adminTitleDetailName) {
          dom.adminTitleDetailName.textContent = t.title || fallbackTitle || mediaId;
        }
        const maxDay = Math.max(1, ...(t.playsByDay || []).map((d) => d.count));
        const dayBars = (t.playsByDay || [])
          .map((d) => {
            const h = Math.max(3, Math.round((d.count / maxDay) * 60));
            return `<div class="admin-day-bar" title="${d.date}: ${d.count} plays">
              <div class="admin-day-fill" style="height:${h}px"></div>
              <span>${d.date.slice(5)}</span>
            </div>`;
          })
          .join('');
        if (dom.adminTitleDetailBody) {
          dom.adminTitleDetailBody.innerHTML = `
            <div class="admin-title-kpis">
              <div class="admin-kpi-mini"><strong>${t.totalPlaysStat || t.plays}</strong><span>Reproducciones</span></div>
              <div class="admin-kpi-mini"><strong>${t.watchMinutes} min</strong><span>Tiempo visto</span></div>
              <div class="admin-kpi-mini"><strong>${t.views}</strong><span>Veces abierto</span></div>
              <div class="admin-kpi-mini"><strong>${t.clicks}</strong><span>Clicks en tarjeta</span></div>
              <div class="admin-kpi-mini"><strong>${t.uniqueSessions}</strong><span>Sesiones únicas</span></div>
              <div class="admin-kpi-mini"><strong>${t.rating || '—'}</strong><span>Rating</span></div>
            </div>
            <p class="admin-note">Primera vez visto: ${escapeHtml(t.firstSeen ? new Date(t.firstSeen).toLocaleString('es-MX', { hour12: false }) : '—')} ·
            Última vez: ${escapeHtml(t.lastPlayedAt ? new Date(t.lastPlayedAt).toLocaleString('es-MX', { hour12: false }) : '—')}</p>
            <h4 class="admin-subhead">Reproducciones por día</h4>
            <div class="admin-day-chart">${dayBars || '<span class="empty-note">Sin plays registrados</span>'}</div>`;
        }
      } catch (err) {
        if (dom.adminTitleDetailBody) {
          dom.adminTitleDetailBody.innerHTML = `<span class="empty-note">Error: ${escapeHtml(err?.message || 'no se pudo cargar')}</span>`;
        }
      }
    }

    async function loadAdminDashboard() {
      renderAdminRequests();
      try {
        const [overview, today, weekly, users7d, insights, comparison] = await Promise.all([
          adminGetOverview(),
          adminGetTodayActivity(),
          adminGetWeeklyActivity(7),
          adminGetUniqueSessions(7),
          adminGetSessionInsights(7),
          adminGetPeriodComparison(),
        ]);
        const stats = overview.stats || [];

        if (dom.adminKpiEvents) dom.adminKpiEvents.textContent = today.events;
        if (dom.adminKpiSessions) dom.adminKpiSessions.textContent = today.sessions;
        if (dom.adminKpiPlays) dom.adminKpiPlays.textContent = today.plays;
        if (dom.adminKpiSearches) dom.adminKpiSearches.textContent = today.searches;
        const topSearch = statRows(stats, 'search:', 1)[0];
        const topMedia = statRows(stats, 'media_view:', 1)[0];
        if (dom.adminKpiTopSearch) dom.adminKpiTopSearch.textContent = topSearch?.label || '—';
        if (dom.adminKpiTopMedia) dom.adminKpiTopMedia.textContent = topMedia?.label || '—';
        if (dom.adminKpiUsers7d) dom.adminKpiUsers7d.textContent = users7d;
        if (dom.adminKpiBounce) dom.adminKpiBounce.textContent = `${insights.bounceRate}%`;
        if (dom.adminKpiDepth) dom.adminKpiDepth.textContent = insights.avgEvents;
        if (dom.adminComparisonNote) {
          const sign = comparison.deltaPct === null ? '' : comparison.deltaPct >= 0 ? ' ▲' : ' ▼';
          const color = comparison.deltaPct === null ? '' : comparison.deltaPct >= 0 ? 'color:#86efac' : 'color:#fca5a5';
          dom.adminComparisonNote.innerHTML =
            `Eventos últimos 7 días: <strong>${comparison.current}</strong> ` +
            `(semana anterior: ${comparison.previous}${comparison.deltaPct === null ? '' : ` · <span style="${color}">${Math.abs(comparison.deltaPct)}%${sign}</span>`})`;
        }

        renderAdminStatList(dom.adminTopDevices, statRows(stats, 'device:', 8).map((r) => ({ ...r, label: r.label === 'movil' ? 'Móvil' : r.label === 'tablet' ? 'Tablet' : r.label === 'desktop' ? 'Desktop' : r.label })), 'Sin datos');
        renderAdminStatList(dom.adminTopBrowsers, statRows(stats, 'browser:', 8), 'Sin datos');
        renderAdminStatList(dom.adminTopOs, statRows(stats, 'os:', 8), 'Sin datos');
        renderAdminStatList(dom.adminTopLangs, statRows(stats, 'lang:', 8), 'Sin datos');
        renderAdminStatList(dom.adminTopCountries, statRows(stats, 'country:', 15), 'Sin datos');
        renderAdminStatList(dom.adminTopCities, statRows(stats, 'city:', 15), 'Sin datos');

        // Contenido: búsquedas vacías, minutos vistos, clicks, horarios, tráfico y salud de providers.
        const watchRows = statRows(stats, 'watch:', 12).map((r) => ({
          ...r,
          label: `${r.label} · ~${Math.round((Number(r.count) || 0) * 30 / 60)} min`,
        }));
        renderAdminStatList(dom.adminEmptySearches, statRows(stats, 'search_empty:', 12), 'Toda búsqueda encuentra contenido');
        renderAdminStatList(dom.adminTopWatch, watchRows, 'Sin reproducciones aún');
        renderAdminStatList(dom.adminTopClicks, statRows(stats, 'card_click:', 12), 'Sin clicks aún');
        renderAdminStatList(
          dom.adminPeakHours,
          statRows(stats, 'hour:', 24)
            .sort((a, b) => String(a.label).localeCompare(String(b.label)))
            .map((r) => ({ ...r, label: r.label })),
          'Sin visitas aún'
        );
        renderAdminStatList(dom.adminReferrers, statRows(stats, 'referrer:', 12), 'Sin datos (tráfico directo)');
        renderAdminStatList(dom.adminProviderErrors, statRows(stats, 'provider_error:', 12), 'Sin errores registrados');
        renderAdminStatList(dom.adminProviderUses, statRows(stats, 'provider_use:', 12), 'Sin datos');

        renderAdminWeeklyChart(weekly);
        renderAdminStatList(dom.adminTopSearches, statRows(stats, 'search:', 12), 'Nadie ha buscado todavía');

        // Títulos más vistos: media_view stats + play stats, clickable for detail.
        const mediaViewRows = statRows(stats, 'media_view:', 12).map((r) => ({
          ...r,
          mediaId: String(r.key || '').replace(/^media_view:/, ''),
        }));
        const playRows = (overview.topPlays || []).map((p) => ({
          label: p.title || p.media_id,
          count: p.total_plays,
          mediaId: p.media_id,
        }));
        const mergedMedia = [...mediaViewRows, ...playRows]
          .reduce((acc, r) => {
            const found = acc.find((x) => x.mediaId === r.mediaId);
            if (found) {
              found.count += Number(r.count) || 0;
              if (!found.label && r.label) found.label = r.label;
            } else {
              acc.push({ ...r, count: Number(r.count) || 0 });
            }
            return acc;
          }, [])
          .sort((a, b) => b.count - a.count)
          .slice(0, 12);

        if (dom.adminTopMedia) {
          if (!mergedMedia.length) {
            dom.adminTopMedia.innerHTML = `<li class="empty-note">Sin reproducciones aún</li>`;
          } else {
            dom.adminTopMedia.innerHTML = mergedMedia
              .map(
                (r) =>
                  `<li class="admin-media-item" data-media-id="${escapeHtml(r.mediaId)}" title="Ver detalle de ${escapeHtml(r.label)}">
                    <span class="stat-label">${escapeHtml(r.label)}</span><span class="stat-count">${r.count}</span>
                  </li>`
              )
              .join('');
            dom.adminTopMedia.querySelectorAll('.admin-media-item').forEach((li) => {
              li.addEventListener('click', () => {
                const id = li.dataset.mediaId;
                const label = li.querySelector('.stat-label')?.textContent || '';
                openAdminTitleDetail(id, label);
              });
            });
          }
        }

        renderAdminStatList(
          dom.adminTopProviders,
          statRows(stats, 'provider_play:', 8).concat(statRows(stats, 'provider_select:', 8))
            .reduce((acc, r) => {
              const found = acc.find((x) => x.label === r.label);
              if (found) found.count += Number(r.count) || 0;
              else acc.push({ ...r, count: Number(r.count) || 0 });
              return acc;
            }, [])
            .sort((a, b) => b.count - a.count)
            .slice(0, 12),
          'Sin datos de proveedores'
        );
        renderAdminStatList(
          dom.adminDailyVisits,
          statRows(stats, 'page_view:', 14).sort((a, b) => String(b.label).localeCompare(String(a.label))),
          'Sin visitas registradas'
        );

        await loadAdminEvents();
      } catch (err) {
        showToast(`Error cargando estadísticas: ${err?.message || err}`);
      }
    }

    async function loadAdminEvents() {
      if (!dom.adminEventsBody) return;
      dom.adminEventsBody.innerHTML = `<tr><td colspan="4" class="empty-note">Cargando…</td></tr>`;
      try {
        const eventType = dom.adminEventTypeFilter?.value || '';
        const events = await adminListEvents({ eventType, limit: 100 });
        if (!events.length) {
          dom.adminEventsBody.innerHTML = `<tr><td colspan="4" class="empty-note">No hay eventos con esos filtros.</td></tr>`;
          return;
        }
        dom.adminEventsBody.innerHTML = events
          .map((ev) => {
            const loc = [ev.city, ev.region, ev.country_code].filter(Boolean).join(', ');
            const detail =
              ev.query || ev.title || ev.provider || ev.section ||
              (ev.meta && Object.keys(ev.meta).length ? JSON.stringify(ev.meta).slice(0, 80) : '');
            const detailText = loc ? `${loc} · ${detail}` : detail;
            const when = ev.created_at ? new Date(ev.created_at).toLocaleString('es-MX', { hour12: false }) : '';
            return `<tr>
              <td>${escapeHtml(when)}</td>
              <td class="ev-type">${escapeHtml(ADMIN_EVENT_LABELS[ev.event_type] || ev.event_type)}</td>
              <td class="ev-detail" title="${escapeHtml(detailText)}">${escapeHtml(detailText)}</td>
              <td class="ev-session">${escapeHtml(String(ev.session_id || '').slice(0, 8))}</td>
            </tr>`;
          })
          .join('');
      } catch (err) {
        dom.adminEventsBody.innerHTML = `<tr><td colspan="4" class="empty-note">Error: ${escapeHtml(err?.message || 'no se pudieron cargar los eventos')}</td></tr>`;
      }
    }

    function switchAdminTab(tab) {
      const isRequests = tab === 'requests';
      state.adminTab = isRequests ? 'requests' : 'stats';
      if (dom.adminModal && !dom.adminModal.classList.contains('hidden')) {
        saveAdminModalState(state.adminTab);
      }
      dom.adminTabStats?.classList.toggle('hidden', isRequests);
      dom.adminTabRequests?.classList.toggle('hidden', !isRequests);
      dom.adminTabStatsBtn?.classList.toggle('active', !isRequests);
      dom.adminTabRequestsBtn?.classList.toggle('active', isRequests);
      if (isRequests) renderAdminRequests();
    }

    const ADMIN_REQUESTS_PER_PAGE = 10;

    function adminRequestsPageCount() {
      return Math.max(1, Math.ceil((state.adminRequestsCache?.length || 0) / ADMIN_REQUESTS_PER_PAGE));
    }

    function renderAdminRequestsPage() {
      const rows = state.adminRequestsCache || [];
      const pages = adminRequestsPageCount();
      state.adminRequestsPage = Math.min(Math.max(1, state.adminRequestsPage), pages);
      const start = (state.adminRequestsPage - 1) * ADMIN_REQUESTS_PER_PAGE;
      const slice = rows.slice(start, start + ADMIN_REQUESTS_PER_PAGE);
      if (dom.adminRequestsBody) {
        if (!rows.length) {
          dom.adminRequestsBody.innerHTML = '<tr><td colspan="5" class="empty-note">No hay solicitudes pendientes.</td></tr>';
        } else {
          dom.adminRequestsBody.innerHTML = slice.map((u) => {
            const when = u.created_at ? new Date(u.created_at).toLocaleString('es-MX', { hour12: false }) : '';
            return `<tr>
            <td>${escapeHtml(u.email || '')}</td>
            <td>${escapeHtml(u.username || '—')}</td>
            <td>${escapeHtml(u.display_name || '—')}</td>
            <td>${escapeHtml(when)}</td>
            <td><button type="button" class="btn btn-play btn-sm admin-approve-btn" data-user-id="${escapeHtml(u.user_id)}">Aprobar</button></td>
          </tr>`;
          }).join('');
          dom.adminRequestsBody.querySelectorAll('.admin-approve-btn').forEach((btn) => {
            btn.addEventListener('click', () => approveAdminRequest(btn.dataset.userId, btn));
          });
        }
      }
      if (dom.adminRequestsPageInfo) {
        dom.adminRequestsPageInfo.textContent = rows.length
          ? `Página ${state.adminRequestsPage} de ${pages} · ${rows.length} solicitudes`
          : '';
      }
      if (dom.adminRequestsPrev) dom.adminRequestsPrev.disabled = state.adminRequestsPage <= 1;
      if (dom.adminRequestsNext) dom.adminRequestsNext.disabled = state.adminRequestsPage >= pages;
    }

    function goAdminRequestsPage(delta) {
      state.adminRequestsPage += delta;
      renderAdminRequestsPage();
    }

    async function renderAdminRequests() {
      if (!dom.adminRequestsBody) return;
      try {
        const rows = await adminListPendingUsers();
        state.adminRequestsCache = Array.isArray(rows) ? rows : [];
        state.adminRequestsPage = 1;
        const count = state.adminRequestsCache.length;
        if (dom.adminRequestsBadge) {
          dom.adminRequestsBadge.textContent = String(count);
          dom.adminRequestsBadge.classList.toggle('hidden', count === 0);
        }
        renderAdminRequestsPage();
      } catch (err) {
        dom.adminRequestsBody.innerHTML = `<tr><td colspan="5" class="empty-note">Error: ${escapeHtml(err?.message || 'no se pudieron cargar')}</td></tr>`;
      }
    }

    async function approveAdminRequest(userId, btn) {
      if (!userId) return;
      if (btn) btn.disabled = true;
      try {
        await adminSetUserApproved(userId, true);
        showToast('Cuenta aprobada');
        await renderAdminRequests();
      } catch (err) {
        if (btn) btn.disabled = false;
        showToast(`Error: ${err?.message || err}`, 'error');
      }
    }

    function bindAdminEvents() {
      if (!dom.adminBtn) return;
      dom.adminBtn.addEventListener('click', openAdminModal);
      dom.mobileAdminBtn?.addEventListener('click', openAdminModal);
      if (dom.closeAdminModalBtn) dom.closeAdminModalBtn.addEventListener('click', closeAdminModal);
      if (dom.adminModalBackdrop) dom.adminModalBackdrop.addEventListener('click', closeAdminModal);

      if (dom.adminLoginForm) {
        dom.adminLoginForm.addEventListener('submit', async (e) => {
          e.preventDefault();
          if (dom.adminLoginBtn) dom.adminLoginBtn.disabled = true;
          if (dom.adminLoginFeedback) {
            dom.adminLoginFeedback.classList.add('hidden');
            dom.adminLoginFeedback.textContent = '';
          }
          try {
            await adminSignIn(dom.adminEmailInput.value, dom.adminPasswordInput.value);
            syncAdminModalState();
            loadAdminDashboard();
            showToast('Acceso de administrador concedido');
          } catch (err) {
            if (dom.adminLoginFeedback) {
              dom.adminLoginFeedback.classList.remove('hidden');
              dom.adminLoginFeedback.textContent = `❌ ${err?.message || 'No se pudo iniciar sesión.'}`;
            }
          } finally {
            if (dom.adminLoginBtn) dom.adminLoginBtn.disabled = false;
          }
        });
      }

      if (dom.adminLogoutBtn) {
        dom.adminLogoutBtn.addEventListener('click', async () => {
          await adminSignOut();
          syncAdminModalState();
          showToast('Sesión de administrador cerrada');
        });
      }

      if (dom.adminRefreshBtn) {
        dom.adminRefreshBtn.addEventListener('click', () => {
          loadAdminDashboard();
          showToast('Estadísticas actualizadas');
        });
      }

      if (dom.adminExportCsvBtn) {
        dom.adminExportCsvBtn.addEventListener('click', async () => {
          try {
            const eventType = dom.adminEventTypeFilter?.value || '';
            const events = await adminListEvents({ eventType, limit: 500 });
            if (!events.length) {
              showToast('No hay eventos para exportar');
              return;
            }
            const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
            const header = ['created_at', 'event_type', 'session_id', 'media_id', 'media_type', 'title', 'query', 'provider', 'section', 'device_type', 'browser', 'os', 'screen', 'lang', 'tz', 'country_code', 'country', 'region', 'city'];
            const lines = [header.join(',')];
            for (const ev of events) {
              lines.push(
                [
                  ev.created_at, ev.event_type, ev.session_id, ev.media_id, ev.media_type,
                  ev.title, ev.query, ev.provider, ev.section, ev.device_type, ev.browser,
                  ev.os, ev.screen, ev.lang, ev.tz, ev.country_code, ev.country, ev.region, ev.city,
                ].map(esc).join(',')
              );
            }
            const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `pelisstart-eventos-${new Date().toISOString().slice(0, 10)}.csv`;
            a.click();
            URL.revokeObjectURL(url);
            showToast(`CSV exportado (${events.length} eventos)`);
          } catch (err) {
            showToast(`Error exportando: ${err?.message || err}`);
          }
        });
      }

      if (dom.adminEventTypeFilter) {
        dom.adminEventTypeFilter.addEventListener('change', loadAdminEvents);
      }

      if (dom.adminTitleDetailClose) {
        dom.adminTitleDetailClose.addEventListener('click', () => {
          dom.adminTitleDetailPanel?.classList.add('hidden');
        });
      }

      dom.adminTabStatsBtn?.addEventListener('click', () => switchAdminTab('stats'));
      dom.adminTabRequestsBtn?.addEventListener('click', () => switchAdminTab('requests'));
      dom.adminRequestsRefreshBtn?.addEventListener('click', renderAdminRequests);
      dom.adminRequestsPrev?.addEventListener('click', () => goAdminRequestsPage(-1));
      dom.adminRequestsNext?.addEventListener('click', () => goAdminRequestsPage(1));

    }

    async function initAdminPanel() {
      try {
        const state = await initAdminAuth((auth) => {
          if (dom.adminModal && !dom.adminModal.classList.contains('hidden')) {
            syncAdminModalState();
            if (auth?.admin) loadAdminDashboard();
          }
        });
        if (state?.admin) {
          syncAdminModalState();
          const saved = getAdminModalState();
          if (saved?.open && isAdminViewer()) {
            openAdminModal();
            if (saved.tab === 'requests') switchAdminTab('requests');
          }
        }
      } catch {
        // Admin panel is optional; ignore init failures
      }
    }

    /* ==================== Init ==================== */
    function init() {
      maybeShowAgeGate();
      updateFavBadge();
      bindEvents();
      initSnowfall();
      initStats();
      initAdminPanel();
      bindAuthEvents();
      bindProfilesEvents();
      initUserAuth().then(() => {
        if (state.auth?.user) return;
        pullDeviceSync().then((res) => {
          if (res?.enabled && res.hasRemote && !res.adopted) {
            scheduleDeviceSync(buildDeviceSyncPayload);
          }
        });
      });
      loadProviders();
      loadApiConfig();
      renderHero();
      startHeroRotation();
      renderCategoryRail();
      renderCatalog();
      loadDiscoverFeed(false);
      loadTopPlayedFeed(true);
      initWatchParty();
      const hadPartyInvite = Boolean(pendingPartyJoinCode);
      if (pendingPartyJoinCode) {
        partyInviteCode = pendingPartyJoinCode;
        dom.partyJoinInput.value = pendingPartyJoinCode;
        pendingPartyJoinCode = null;
        openPartyModal();
      }
      if (!hadPartyInvite) restorePlaybackSession();
      maybeShowWelcomeModal();
      if (localStorage.getItem(STORAGE_KEYS.braveTipDismissed) && dom.braveTip) {
        dom.braveTip.classList.add('hidden');
      }
      checkAppVersion();
      startPlaybackHeartbeat();
    }

    // Watch-time heartbeat: ~1 evento cada 30s mientras el video realmente avanza.
    function startPlaybackHeartbeat() {
      setInterval(() => {
        const item = state.modal?.item;
        if (!item || !dom.playerModal || dom.playerModal.classList.contains('hidden')) return;
        if (Date.now() - (state.lastPlaybackTick || 0) > 15000) return;
        const bucket = Math.floor(Date.now() / 30000);
        trackEvent('play_heartbeat', {
          media_id: item.id,
          media_type: item.type === 'serial' ? 'serial' : 'movie',
          title: item.title || item.id,
          provider: state.modal.provider || state.defaultProvider || 'auto',
          meta: { season: state.modal.season || 1, episode: state.modal.episode || 1 },
        }, `hb:${item.id}:${bucket}`);
      }, 30000);
    }

    init();
  }) ();

import { Image } from 'expo-image';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  BackHandler,
  Easing,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import WebViewImport from 'react-native-webview';

import { ChristmasGarland } from '../components/ChristmasGarland';
import { downloadManager, type DownloadItem } from '../services/downloadManager';
import { buildEmbedUrl, useApp } from '../state/store';
import { SegmentedControl } from '../components/ui';
import { colors } from '../theme';
import type { EmbedApi, EpisodeInfo, PlayerMode, Provider } from '../types';
import { formatSeconds, isCatalogItem } from '../utils';

const WebView = WebViewImport as any;
type WebViewInstance = any;

const BLOCKED_AD_KEYWORDS = [
  'adsterra', 'popads', 'popcash', 'propellerads', 'clickadu', 'exoclick',
  'monetag', 'hilltopads', 'richpush', 'pushground', 'adcash', 'evadav',
  'admaven', 'juicyads', 'trafficjunky', 'zeroredirect', 'bet365', '1xbet',
  'casino', 'porn', 'stripchat', 'cam4', 'livejasmin', 'onclick', 'alwingulla',
  'deloton', 'syndication', 'doubleclick', 'googleadservices', 'adservice',
  'yandex', 'taboola', 'outbrain', 'mgid', 'revcontent', 'onclickalgo',
  'cpmgate', 'highperformancegate', 'effectivecpmgate', 'wpadmngr', 'whomeeho',
  'serving-sys', 'adform', 'smartadserver', 'adnxs'
];

const DOWNLOAD_DOMAINS = [
  '1fichier.',
  'mega.nz',
  'mediafire.com',
  'drive.google.com',
  'fireload.com',
  'qiwi.',
  'gofile.io',
  'dropgalaxy.',
  'streamtape.',
  'turbobit.',
  'rapidgator.',
  'uptobox.',
  'terabox.',
  'pixeldrain.',
  'krakenfiles.',
];

function isDownloadUrl(url?: string): boolean {
  if (!url) return false;
  const u = url.toLowerCase();
  if (u.includes('.mp4') || u.includes('.mkv') || u.includes('.avi') || u.includes('.zip') || u.includes('.rar')) return true;
  return DOWNLOAD_DOMAINS.some((d) => u.includes(d));
}

const EMBED_API_OPTIONS: { value: EmbedApi; label: string }[] = [
  { value: 'playlatinsrc', label: 'PlayLatinSRC' },
  { value: 'embed69', label: 'Embed69' },
  { value: 'bingeapi', label: 'BingeAPI' },
  { value: 'embedmaster', label: 'EmbedMaster' },
  { value: 'vidsrc', label: 'VidSrc' },
  { value: 'vidfast', label: 'VidFast' },
  { value: 'vidcore', label: 'VidCore' },
  { value: 'vidlink', label: 'VidLink' },
  { value: '2embed', label: '2Embed' },
];

const EMBED_API_LABELS: Record<EmbedApi, string> = Object.fromEntries(
  EMBED_API_OPTIONS.map((o) => [o.value, o.label])
) as Record<EmbedApi, string>;

const EMBED_BASE_DOMAINS = [
  'playlatinsrc.co',
  'embed69.org',
  'bingeapi.st',
  'bingeapi.com',
  'embedmaster.link',
  'embedmaster.com',
  'vidsrc.sh',
  'vidsrc.',
  'player.vidfast.vc',
  'vidfast.vc',
  'vidcore.io',
  'vidlink.pro',
  '2embed.cc',
  '2embed.skin',
];

function isEmbedBaseUrl(url: string): boolean {
  const u = url.toLowerCase();
  return EMBED_BASE_DOMAINS.some((d) => u.includes(d));
}

const ADBLOCK_INJECTED_JS = `
(function() {
  try {
    // Este script anti-ads solo aplica a los embeds propios de PlayLatinSRC/Embed69;
    // los demás providers gestionan su propio player y no deben ser modificados.
    var __host = window.location.hostname || '';
    if (__host.indexOf('playlatinsrc.co') === -1 && __host.indexOf('embed69.org') === -1) return;
    function isDownloadPath() {
      return (window.location.href || '').indexOf('/download/') !== -1;
    }

    function isDownloadHost(url) {
      if (!url) return false;
      var u = String(url).toLowerCase();
      return (
        u.indexOf('1fichier.') !== -1 ||
        u.indexOf('mega.nz') !== -1 ||
        u.indexOf('mediafire.com') !== -1 ||
        u.indexOf('drive.google.com') !== -1 ||
        u.indexOf('fireload.com') !== -1 ||
        u.indexOf('qiwi.') !== -1 ||
        u.indexOf('gofile.io') !== -1 ||
        u.indexOf('dropgalaxy.') !== -1 ||
        u.indexOf('streamtape.') !== -1 ||
        u.indexOf('turbobit.') !== -1 ||
        u.indexOf('rapidgator.') !== -1 ||
        u.indexOf('uptobox.') !== -1 ||
        u.indexOf('terabox.') !== -1 ||
        u.indexOf('pixeldrain.') !== -1 ||
        u.indexOf('krakenfiles.') !== -1 ||
        u.indexOf('.mp4') !== -1 ||
        u.indexOf('.mkv') !== -1 ||
        u.indexOf('.zip') !== -1 ||
        u.indexOf('.rar') !== -1
      );
    }

    function sendDownloadUrl(url) {
      if (!url) return;
      try {
        window.ReactNativeWebView.postMessage(JSON.stringify({
          type: 'pelisstart:download_url',
          url: String(url)
        }));
      } catch(e) {}
    }

    function logDebug(msg) {
      try {
        window.ReactNativeWebView.postMessage(JSON.stringify({
          type: 'pelisstart:debug',
          log: String(msg)
        }));
      } catch(e) {}
    }

    function forcePlayVideo() {
      if (isDownloadPath()) return;
      try {
        var videos = document.querySelectorAll('video');
        for (var i = 0; i < videos.length; i++) {
          try {
            if (videos[i].paused) {
              videos[i].play();
              return;
            }
          } catch(e) {}
        }
        var playBtns = document.querySelectorAll(
          '.jw-display-icon-container, .vjs-big-play-button, .play-button, button[aria-label*="Play" i], button[title*="Play" i], .jw-icon-playback, .vjs-play-control, .plyr__control--overlaid, #play, .play'
        );
        for (var j = 0; j < playBtns.length; j++) {
          try {
            playBtns[j].click();
            return;
          } catch(e) {}
        }
        window.postMessage({ type: 'playlatinsrc:command', command: 'play' }, '*');
      } catch(e) {}
    }

    // 1. Bloqueo de window.open para ads, pero retransmitir enlaces de descarga
    window.open = function(url) {
      if (isDownloadPath() || isDownloadHost(url)) {
        if (url) {
          sendDownloadUrl(url);
        }
        return null;
      }
      console.log('[AdBlock] Bloqueado window.open - iniciando reproductor directamente');
      setTimeout(forcePlayVideo, 20);
      return null;
    };
    window.alert = function() {};
    window.confirm = function() { return false; };
    window.prompt = function() { return null; };

    // 2. Sandboxing automático de iframes secundarios (solo si no es descarga)
    function sandboxChildIframes() {
      if (isDownloadPath()) return;
      try {
        // Embed69 se niega a reproducir dentro de iframes con sandbox
        if (location.hostname.indexOf('embed69.org') !== -1) return;
        var iframes = document.querySelectorAll('iframe');
        for (var i = 0; i < iframes.length; i++) {
          var ifr = iframes[i];
          var src = ifr.getAttribute('src') || '';
          if (src.indexOf('embed69.org') !== -1) continue;
          if (!ifr.hasAttribute('sandbox')) {
            ifr.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms allow-presentation');
          }
        }
      } catch(e) {}
    }
    sandboxChildIframes();
    setInterval(sandboxChildIframes, 500);

    // 3. Estilo global para eliminar capas invisibles de trampa de clic (clickjacks)
    if (!isDownloadPath()) {
      var style = document.createElement('style');
      style.innerHTML = \`
        div[style*="z-index: 2147483647"], div[style*="z-index: 999999"],
        div[style*="position: fixed"][style*="inset: 0"],
        a[target="_blank"][style*="position: fixed"],
        a[target="_blank"][style*="position: absolute"] {
          display: none !important;
          pointer-events: none !important;
          visibility: hidden !important;
          opacity: 0 !important;
          width: 0 !important;
          height: 0 !important;
        }
      \`;
      (document.head || document.documentElement).appendChild(style);
    }

    // 4. Limpiador proactivo de capas de trampa transparentes
    function stripClickTraps() {
      if (isDownloadPath()) return;
      try {
        var traps = document.querySelectorAll('a[target="_blank"], div[class*="overlay"]:not([class*="jw"]):not([class*="vjs"]), div[id*="overlay"]:not([id*="jw"])');
        for (var i = 0; i < traps.length; i++) {
          var el = traps[i];
          var rect = el.getBoundingClientRect();
          if (rect.width > 120 && rect.height > 120) {
            el.style.setProperty('pointer-events', 'none', 'important');
            el.style.setProperty('display', 'none', 'important');
          }
        }
      } catch(e) {}
    }
    stripClickTraps();
    setInterval(stripClickTraps, 600);

    // 5. Interceptar clics en enlaces y botones de descarga
    document.addEventListener('click', function(e) {
      // A. Comprobar si se tocó un botón de descarga (.dl-btn o con data-dl en Base64)
      var curr = e.target;
      var dlBtn = null;
      while (curr && curr !== document.body) {
        if (curr.getAttribute && curr.getAttribute('data-dl')) { dlBtn = curr; break; }
        if (curr.classList && curr.classList.contains('dl-btn')) { dlBtn = curr; break; }
        curr = curr.parentElement;
      }

      if (dlBtn) {
        var b64 = dlBtn.getAttribute('data-dl');
        if (b64) {
          try {
            var decodedUrl = atob(b64);
            logDebug('Servidor detectado: ' + decodedUrl.substring(0, 40) + '...');
            e.preventDefault();
            e.stopPropagation();
            sendDownloadUrl(decodedUrl);
            return false;
          } catch(err) {
            logDebug('Error atob: ' + err.message);
          }
        }
      }

      // B. Si se tocó un enlace tradicional
      var el = e.target;
      while (el && el.tagName !== 'A' && el !== document.body) {
        el = el.parentElement;
      }
      if (el && el.tagName === 'A') {
        var rawHref = el.getAttribute('href') || el.href || '';
        var href = rawHref.trim().toLowerCase();
        var target = el.getAttribute('target') || '';

        // Si es la página de descarga o apunta a un host de descarga conocido
        if (isDownloadPath() || isDownloadHost(rawHref)) {
          if (rawHref && !href.startsWith('javascript:') && !href.startsWith('#')) {
            e.preventDefault();
            e.stopPropagation();
            sendDownloadUrl(el.href || rawHref);
            return false;
          }
          return;
        }

        if (
          target === '_blank' ||
          href.startsWith('intent:') ||
          href.startsWith('market:') ||
          href.startsWith('itms:') ||
          (!href.includes('playlatinsrc.co') && !href.includes('embed69.org') && (href.startsWith('http') || href.startsWith('//')))
        ) {
          e.preventDefault();
          e.stopPropagation();
          try {
            el.style.setProperty('pointer-events', 'none', 'important');
            el.remove();
          } catch(err) {}
          setTimeout(forcePlayVideo, 10);
          return false;
        }
      }
    }, true);
  } catch(e) {}
  true;
})();
`;

interface Telemetry {
  visible: boolean;
  state: string;
  source: string;
  time: string;
}

interface Props {
  onPlayOffline?: (download: DownloadItem) => void;
}

export function PlayerModal({ onPlayOffline }: Props = {}) {
  const {
    state,
    closePlayer,
    patchModal,
    toggleFavorite,
    recordHistory,
    savePlaybackProgress,
    setDefaultProvider,
    showToast,
  } = useApp();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const webRef = useRef<WebViewInstance>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [telemetry, setTelemetry] = useState<Telemetry>({ visible: false, state: '', source: '', time: '' });
  const [dlHeight, setDlHeight] = useState<number | null>(null);
  const [seasonInput, setSeasonInput] = useState('1');
  const [episodeInput, setEpisodeInput] = useState('1');
  const [showSettings, setShowSettings] = useState(false);
  const [downloadItem, setDownloadItem] = useState<DownloadItem | null>(null);

  const modal = state.modal;
  const rawItem = modal.item;
  const isOpen = rawItem !== null;
  const lastItemRef = useRef(rawItem);
  if (rawItem) {
    lastItemRef.current = rawItem;
  }
  const item = rawItem || lastItemRef.current;
  const isSeries = item?.type === 'serial';
  const isPlayLatin = modal.embedApi === 'playlatinsrc';
  const embedUrl = useMemo(() => (isOpen ? buildEmbedUrl(modal) : ''), [isOpen, modal]);

  const [isRendered, setIsRendered] = useState(isOpen);
  const slideAnim = useRef(new Animated.Value(height || 800)).current;
  const [videoLoading, setVideoLoading] = useState(true);
  const loaderAnim = useRef(new Animated.Value(1)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (isOpen) {
      setIsRendered(true);
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 210,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();

      setVideoLoading(true);
      loaderAnim.setValue(1);
      const loop = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.15,
            duration: 800,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 800,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
        ])
      );
      loop.start();
      return () => loop.stop();
    }
  }, [isOpen, embedUrl, loaderAnim, pulseAnim, slideAnim]);

  useEffect(() => {
    if (!videoLoading) return;
    const timer = setTimeout(() => {
      Animated.timing(loaderAnim, {
        toValue: 0,
        duration: 350,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start(() => setVideoLoading(false));
    }, 4500);
    return () => clearTimeout(timer);
  }, [videoLoading, loaderAnim]);

  const handleClose = useCallback(() => {
    if (webRef.current) {
      try {
        webRef.current.injectJavaScript('document.body.innerHTML=""; window.location.replace("about:blank"); true;');
      } catch (e) {}
    }
    Animated.timing(slideAnim, {
      toValue: height || 800,
      duration: 175,
      easing: Easing.in(Easing.cubic),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) {
        setIsRendered(false);
        closePlayer();
      }
    });
  }, [closePlayer, height, slideAnim]);

  useEffect(() => {
    if (!isOpen) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      handleClose();
      return true;
    });
    return () => sub.remove();
  }, [isOpen, handleClose]);

  const currentSeason = Number(modal.season) || 1;
  const currentEp = Number(modal.episode) || 1;
  const activeSeason = modal.activeSeason || currentSeason;

  useEffect(() => {
    if (!item) return;
    const s = isSeries ? currentSeason : undefined;
    const e = isSeries ? currentEp : undefined;
    setDownloadItem(downloadManager.getDownload(item.id, s, e));
    const unsub = downloadManager.subscribe(() => {
      setDownloadItem(downloadManager.getDownload(item.id, s, e));
    });
    return () => unsub();
  }, [item, isSeries, currentSeason, currentEp]);

  if (!isRendered && !isOpen) return null;
  if (!item) return null;

  const meta = modal.meta;
  const isCuratedLocal = isCatalogItem(item.id);
  const useTmdb = Boolean(meta && (!isCuratedLocal || (meta.sources || []).includes('TMDB')));
  const displayTitle = useTmdb && meta?.title ? meta.title : item.title;
  const displaySynopsis = useTmdb && meta?.synopsis ? meta.synopsis : item.synopsis || 'Reproducción integrada desde PlayLatinSRC.';
  const poster = item.poster || meta?.poster || '';
  const isFav = state.favorites.has(item.id);
  const savedProg = state.progress[item.id];
  const canResume = Boolean(savedProg && savedProg.time > 15);

  const refresh = () => setReloadKey((k) => k + 1);

  const handleMessage = (event: { nativeEvent: { data: string } }) => {
    let data: Record<string, unknown>;
    try {
      data = JSON.parse(event.nativeEvent.data);
    } catch {
      return;
    }
    if (!data || typeof data !== 'object') return;

    if (data.type === 'pelisstart:download_url' && data.url) {
      const dlUrl = String(data.url);
      Linking.openURL(dlUrl).catch(() => {
        Alert.alert('Descarga', `No se pudo abrir el servidor: ${dlUrl}`);
      });
      showToast('🚀 Abriendo servidor de descarga...');
      return;
    }

    if (data.type === 'pelisstart:debug') {
      console.log('[WebView Debug]', data.log);
      showToast(`🔍 ${String(data.log)}`);
      return;
    }

    if (data.playlatinsrcDlEmbed && data.height && modal.mode === 'download') {
      setDlHeight(Math.max(360, Number(data.height)));
      return;
    }

    const msgType = String(data.type || data.event || '');
    if (!msgType.startsWith('playlatinsrc:')) return;
    setTelemetry((t) => ({ ...t, visible: true }));

    if (msgType === 'playlatinsrc:ready') setTelemetry((t) => ({ ...t, state: 'Reproductor listo' }));
    else if (msgType === 'playlatinsrc:play') setTelemetry((t) => ({ ...t, state: 'Reproduciendo' }));
    else if (msgType === 'playlatinsrc:pause') setTelemetry((t) => ({ ...t, state: 'En pausa' }));
    else if (msgType === 'playlatinsrc:sourceused') {
      const src = String(data.source || data.server || data.version || '');
      if (src) setTelemetry((t) => ({ ...t, source: `Fuente: ${src}` }));
    } else if (msgType === 'playlatinsrc:timeupdate') {
      const cur = Number(data.currentTime ?? data.time ?? 0);
      const dur = Number(data.duration ?? 0);
      if (cur > 0) {
        setTelemetry((t) => ({
          ...t,
          time: dur > 0 ? `${formatSeconds(cur)} / ${formatSeconds(dur)}` : formatSeconds(cur),
        }));
        if (Math.floor(cur) % 5 === 0 && item) {
          savePlaybackProgress(item.id, cur, dur);
        }
      }
    } else if (msgType === 'playlatinsrc:error') {
      setTelemetry((t) => ({ ...t, state: 'Error en fuente actual — prueba otro servidor' }));
    } else if (msgType === 'playlatinsrc:close') {
      handleClose();
    }
  };

  const seekTo = (seconds: number) => {
    webRef.current?.injectJavaScript(
      `window.postMessage(${JSON.stringify({ type: 'playlatinsrc:command', command: 'seek', args: [seconds] })},'*');true;`
    );
    setTelemetry((t) => ({ ...t, visible: true, state: `Saltando a ${formatSeconds(seconds)}...` }));
  };

  const handleDownloadPress = async () => {
    if (!item) return;

    if (downloadItem?.status === 'completed') {
      handleClose();
      onPlayOffline?.(downloadItem);
      return;
    }

    if (downloadItem?.status === 'downloading') {
      await downloadManager.pauseDownload(downloadItem.id);
      showToast('⏸ Descarga pausada');
      return;
    }

    if (downloadItem?.status === 'paused') {
      await downloadManager.resumeDownload(downloadItem.id);
      showToast('▶ Descarga reanudada');
      return;
    }

    if (isSeries) {
      Alert.alert(
        'Descarga de Series',
        'Las series son proporcionadas por los servidores únicamente para transmisión online en vivo dentro del reproductor.\n\nPara películas, puedes descargar mediante el Modo Descargas.',
        [{ text: 'Entendido' }]
      );
      return;
    }

    // Si es película, activar el Modo Descargas
    patchModal({ mode: 'download', embedApi: 'playlatinsrc' });
    refresh();
    setVideoLoading(true);
    showToast('📥 Abriendo servidores de descarga...');
  };

  const handleDeleteDownload = () => {
    if (!downloadItem && !item) return;
    const curSeason = isSeries ? currentSeason : undefined;
    const curEp = isSeries ? currentEp : undefined;
    const target = downloadItem || downloadManager.getDownload(item.id, curSeason, curEp);
    const allSeriesDownloads = isSeries ? downloadManager.getDownloadsForMedia(item.id) : [];

    if (!target && allSeriesDownloads.length === 0) return;

    if (isSeries && allSeriesDownloads.length > 1) {
      Alert.alert(
        'Eliminar descargas',
        `¿Qué deseas eliminar de "${item.title}"?`,
        [
          { text: 'Cancelar', style: 'cancel' },
          ...(target
            ? [
                {
                  text: `Eliminar ${target.title}`,
                  style: 'destructive' as const,
                  onPress: async () => {
                    await downloadManager.deleteDownload(target.id);
                    setDownloadItem(null);
                    showToast(`🗑️ ${target.title} eliminado`);
                  },
                },
              ]
            : []),
          {
            text: 'Eliminar todos los episodios',
            style: 'destructive' as const,
            onPress: async () => {
              for (const d of allSeriesDownloads) {
                await downloadManager.deleteDownload(d.id);
              }
              setDownloadItem(null);
              showToast('🗑️ Todos los episodios eliminados');
            },
          },
        ]
      );
      return;
    }

    const toDelete = target || allSeriesDownloads[0];
    if (!toDelete) return;

    Alert.alert(
      'Eliminar descarga',
      `¿Deseas eliminar "${toDelete.title}" del teléfono para liberar espacio?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: async () => {
            await downloadManager.deleteDownload(toDelete.id);
            setDownloadItem(null);
            showToast('🗑️ Descarga eliminada correctamente');
          },
        },
      ]
    );
  };

  const selectEpisode = (season: number, episode: number) => {
    patchModal({
      mode: 'standard',
      season,
      episode,
      episodeSelected: true,
      activeSeason: season,
    });
    setSeasonInput(String(season));
    setEpisodeInput(String(episode));
    if (item) recordHistory(item, { season, episode });
    refresh();
  };

  const goToPrevEpisode = () => {
    if (currentEp > 1) {
      selectEpisode(currentSeason, currentEp - 1);
    } else if (currentSeason > 1) {
      selectEpisode(currentSeason - 1, 1);
    }
  };

  const goToNextEpisode = () => {
    selectEpisode(currentSeason, currentEp + 1);
  };

  const applyCustom = () => {
    const s = Math.max(1, Number(seasonInput) || 1);
    const e = Math.max(1, Number(episodeInput) || 1);
    selectEpisode(s, e);
  };

  const playEpisode = (ep: EpisodeInfo) => {
    selectEpisode(ep.season, ep.episode);
  };

  const metaParts: string[] = [];
  if (item.rating) metaParts.push(`★ ${item.rating}`);
  if (item.year) metaParts.push(String(item.year));
  if (item.duration) metaParts.push(item.duration || '');
  if (item.categories?.length) {
    metaParts.push(item.categories.filter((c) => c !== 'Tendencias').join(', '));
  }

  const ratingChips: { label: string; gold?: boolean }[] = [];
  if (meta?.imdbRating) ratingChips.push({ label: `IMDb ★ ${meta.imdbRating}`, gold: true });
  if (meta?.rottenTomatoes) ratingChips.push({ label: `🍅 ${meta.rottenTomatoes}` });
  if (meta?.metacritic) ratingChips.push({ label: `Metacritic ${meta.metacritic}` });
  if (meta?.rated) ratingChips.push({ label: meta.rated });
  if (meta?.awards && meta.awards !== 'N/A') ratingChips.push({ label: `🏆 ${meta.awards}` });

  const creditParts: string[] = [];
  if (meta?.director?.length) creditParts.push(`Dirección: ${meta.director.slice(0, 3).join(', ')}`);
  if (meta?.cast?.length) creditParts.push(`Reparto: ${meta.cast.slice(0, 6).join(', ')}`);
  if (meta?.country) creditParts.push(`País: ${meta.country}`);

  const showModeGroup = isPlayLatin && !isSeries;
  const showDownload = isPlayLatin && !isSeries;
  const showCustomBar = modal.mode !== 'download' && (isPlayLatin || isSeries);
  const showProvider = isPlayLatin && modal.mode !== 'download';
  const showEpisodePicker = Boolean(isSeries);
  const applyVisible = Boolean(isSeries);

  const uniqueProviders = (() => {
    const seen = new Set<string>();
    const list: Provider[] = [];
    for (const p of state.providers || []) {
      if (!p?.id || seen.has(p.id)) continue;
      seen.add(p.id);
      list.push(p);
    }
    return list;
  })();

  const viewportH = Math.round(Math.min(width * 0.62, 320));
  const downloadViewportH = Math.max(560, Math.round(height * 0.74));

  const seasonsList = modal.episodesData?.seasons?.length
    ? modal.episodesData.seasons
    : [1, 2, 3, 4, 5];

  const episodesInActiveSeason = modal.episodesData?.episodesBySeason?.[activeSeason] || [];
  const watchedList = (item && state.watchedEpisodes[item.id]) || [];

  return (
    <Animated.View
      style={[
        styles.root,
        {
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          zIndex: 50,
          paddingTop: insets.top,
          transform: [{ translateY: slideAnim }],
        },
      ]}
      pointerEvents={isOpen ? 'auto' : 'none'}
    >
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 24 }} keyboardShouldPersistTaps="handled">
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <View style={styles.typeBadge}>
              <Text style={styles.typeBadgeText}>{isSeries ? 'Serie' : 'Película'}</Text>
            </View>
            <Text style={styles.modalTitle} numberOfLines={2}>
              {displayTitle}
            </Text>
          </View>
          <View style={styles.headerBtns}>
            <Pressable
              style={({ pressed }) => [
                styles.downloadBtn,
                downloadItem?.status === 'completed' && styles.downloadBtnDone,
                pressed && { opacity: 0.8 },
              ]}
              onPress={handleDownloadPress}
            >
              <Text
                style={[
                  styles.downloadBtnText,
                  downloadItem?.status === 'completed' && styles.downloadBtnTextDone,
                ]}
              >
                {downloadItem?.status === 'completed'
                  ? '✓ Descargada'
                  : downloadItem?.status === 'downloading'
                  ? `⏳ ${Math.round(downloadItem.progress * 100)}%`
                  : downloadItem?.status === 'paused'
                  ? '⏸ Reanudar'
                  : '📥 Descargar'}
              </Text>
            </Pressable>
            {downloadItem ? (
              <Pressable
                style={({ pressed }) => [styles.deleteDlBtnTop, pressed && { opacity: 0.7 }]}
                onPress={handleDeleteDownload}
                hitSlop={8}
              >
                <Text style={styles.deleteDlBtnTopText}>🗑️</Text>
              </Pressable>
            ) : null}
            <Pressable
              style={({ pressed }) => [
                styles.smallBtn,
                isFav && styles.smallBtnActive,
                pressed && { opacity: 0.8 },
              ]}
              onPress={() => toggleFavorite(item.id, item)}
            >
              <Text style={styles.smallBtnText}>{isFav ? '♥ En Mi Lista' : '🤍 Guardar'}</Text>
            </Pressable>
            <Pressable
              style={({ pressed }) => [
                styles.closeBtn,
                pressed && { opacity: 0.7, transform: [{ scale: 0.94 }] },
              ]}
              onPress={handleClose}
              hitSlop={12}
            >
              <Text style={styles.closeBtnText}>✕</Text>
            </Pressable>
          </View>
        </View>

        {/* Banner informativo en Modo Descargas */}
        {modal.mode === 'download' ? (
          <View style={styles.downloadModeHeader}>
            <View style={{ flex: 1, marginRight: 8 }}>
              <Text style={styles.downloadModeTitle}>📥 Servidores de Descarga</Text>
              <Text style={styles.downloadModeSub}>
                Completa la casilla de verificación abajo para ver los enlaces a Mega, 1fichier, Mediafire, etc.
              </Text>
            </View>
            <Pressable
              style={({ pressed }) => [styles.backToPlayerBtn, pressed && { opacity: 0.8 }]}
              onPress={() => {
                patchModal({ mode: 'standard' });
                refresh();
              }}
            >
              <Text style={styles.backToPlayerBtnText}>🎬 Volver</Text>
            </Pressable>
          </View>
        ) : null}

        {/* Viewport de video (DIRECTAMENTE ARRIBA CON PROTECCIÓN BRAVE ANTI-ADS) */}
        <View
          style={[
            styles.viewport,
            modal.mode === 'download'
              ? { height: Math.max(downloadViewportH, dlHeight || 0) }
              : { height: viewportH },
          ]}
        >
            {embedUrl ? (
              <WebView
                key={`${embedUrl}-${reloadKey}`}
                ref={webRef}
                source={{ uri: embedUrl }}
                style={styles.webview}
                javaScriptEnabled
                domStorageEnabled
                thirdPartyCookiesEnabled
                allowsFullscreenVideo
                mediaPlaybackRequiresUserAction={false}
                mixedContentMode="compatibility"
                setSupportMultipleWindows={true}
                javaScriptCanOpenWindowsAutomatically={true}
                injectedJavaScriptBeforeContentLoaded={ADBLOCK_INJECTED_JS}
                onOpenWindow={(syntheticEvent: any) => {
                  const targetUrl = syntheticEvent?.nativeEvent?.targetUrl;
                  if (targetUrl) {
                    if (modal.mode === 'download' || isDownloadUrl(targetUrl)) {
                      Linking.openURL(targetUrl).catch(() => {});
                      showToast('🚀 Abriendo servidor de descarga...');
                    }
                  }
                  syntheticEvent.preventDefault();
                }}
                onShouldStartLoadWithRequest={(request: any) => {
                  const url = (request.url || '').toLowerCase();

                  // 1. Permitir esquemas seguros y streams
                  if (
                    url.startsWith('about:') ||
                    url.startsWith('blob:') ||
                    url.startsWith('data:')
                  ) {
                    return true;
                  }

                  // 2. Bloquear cualquier esquema no web inmediatamente
                  if (
                    url.startsWith('intent:') ||
                    url.startsWith('market:') ||
                    url.startsWith('itms:') ||
                    url.startsWith('whatsapp:') ||
                    url.startsWith('tel:') ||
                    url.startsWith('mailto:')
                  ) {
                    return false;
                  }

                  // En Modo Descargas: si se intenta abrir cualquier servidor externo o enlace de descarga
                  if (modal.mode === 'download') {
                    const isInternal =
                      isEmbedBaseUrl(url) ||
                      url.includes('cloudflare.com') ||
                      url.includes('challenges.cloudflare.com');

                    if (!isInternal || isDownloadUrl(url)) {
                      Linking.openURL(request.url).catch(() => {});
                      showToast('🚀 Abriendo servidor de descarga...');
                      return false;
                    }
                    return true;
                  }

                  // Si se detecta un servidor de descarga incluso fuera del modo de descargas
                  if (isDownloadUrl(url)) {
                    Linking.openURL(request.url).catch(() => {});
                    showToast('🚀 Abriendo servidor de descarga...');
                    return false;
                  }

                  // 3. Whitelist estricta de dominios autorizados de video
                  const isAllowedHost =
                    isEmbedBaseUrl(url) ||
                    url.includes('youtube.com') ||
                    url.includes('googlevideo.com') ||
                    url.includes('ytimg.com') ||
                    url.includes('google.com') ||
                    url.includes('dropload.io') ||
                    url.includes('unlimplay.com') ||
                    url.includes('supervideo.tv') ||
                    url.includes('streamwish.') ||
                    url.includes('filelions.') ||
                    url.includes('vidhide.') ||
                    url.includes('streamtape.') ||
                    url.includes('mixdrop.') ||
                    url.includes('fembed.') ||
                    url.includes('feurl.') ||
                    url.includes('.m3u8') ||
                    url.includes('.mp4');

                  // Si NO es un servidor de video permitido, es publicidad/redirección: BLOQUEAR
                  if (!isAllowedHost) {
                    return false;
                  }

                  // Si el usuario hizo clic en un enlace y este intenta navegar fuera del reproductor base, bloquear:
                  if (request.navigationType === 'click') {
                    const isBaseEmbed = isEmbedBaseUrl(url);
                    if (!isBaseEmbed) {
                      return false;
                    }
                  }

                  return true;
                }}
                onMessage={handleMessage}
                onLoadStart={() => {
                  setVideoLoading(true);
                  loaderAnim.setValue(1);
                }}
                onLoadEnd={() => {
                  Animated.timing(loaderAnim, {
                    toValue: 0,
                    duration: 350,
                    easing: Easing.out(Easing.cubic),
                    useNativeDriver: true,
                  }).start(() => setVideoLoading(false));
                }}
                startInLoadingState={false}
              />
            ) : (
              <View style={styles.loadingBox}>
                <Text style={styles.loadingText}>No hay fuente disponible</Text>
              </View>
            )}

            {/* Loading Navideño con póster difuminado y guirnalda */}
            {videoLoading ? (
              <Animated.View style={[styles.christmasLoader, { opacity: loaderAnim }]} pointerEvents="none">
                {poster ? (
                  <Image source={{ uri: poster }} style={StyleSheet.absoluteFill} contentFit="cover" blurRadius={16} />
                ) : null}
                <View style={styles.loaderDimmer} />
                <ChristmasGarland count={8} />
                <View style={styles.loaderContent}>
                  <Animated.View style={[styles.treeBadge, { transform: [{ scale: pulseAnim }] }]}>
                    <Text style={styles.treeBadgeIcon}>🎄</Text>
                  </Animated.View>
                  <ActivityIndicator size="large" color="#ef4444" style={{ marginTop: 10, marginBottom: 4 }} />
                  <Text style={styles.loaderTitle} numberOfLines={1}>
                    {displayTitle}
                  </Text>
                  <Text style={styles.loaderSub}>
                    ❄️ Sintonizando transmisión navideña... ❄️
                  </Text>
                </View>
              </Animated.View>
            ) : null}
          </View>

          {/* Banner de versión descargada disponible si ya está completada */}
          {downloadItem?.status === 'completed' ? (
            <View style={styles.offlineReadyBanner}>
              <View style={{ flex: 1, marginRight: 10 }}>
                <Text style={styles.offlineReadyTitle}>⚡ Versión descargada lista</Text>
                <Text style={styles.offlineReadySub}>Disponible en tu teléfono para ver sin internet, sin cortes ni anuncios.</Text>
              </View>
              <View style={styles.bannerActions}>
                <Pressable
                  style={({ pressed }) => [styles.offlinePlayBtn, pressed && { opacity: 0.8 }]}
                  onPress={() => {
                    handleClose();
                    onPlayOffline?.(downloadItem);
                  }}
                >
                  <Text style={styles.offlinePlayBtnText}>▶ Ver Offline</Text>
                </Pressable>
                <Pressable
                  style={({ pressed }) => [styles.offlineDeleteBtn, pressed && { opacity: 0.8 }]}
                  onPress={handleDeleteDownload}
                  hitSlop={8}
                >
                  <Text style={styles.offlineDeleteBtnText}>🗑️ Eliminar</Text>
                </Pressable>
              </View>
            </View>
          ) : null}

          {/* Telemetría */}
          {telemetry.visible ? (
            <View style={styles.telemetry}>
              <View style={styles.telemetryPill}>
                <Text style={styles.telemetryPillText}>{telemetry.state || 'Reproductor conectado'}</Text>
              </View>
              {telemetry.source ? <Text style={styles.telemetryText}>{telemetry.source}</Text> : null}
              {telemetry.time ? <Text style={styles.telemetryTime}>{telemetry.time}</Text> : null}
            </View>
          ) : null}

          {/* Botones de acción rápida (Reanudar / Tráiler) */}
          {canResume || modal.trailerYt ? (
            <View style={styles.quickActions}>
              {canResume ? (
                <Pressable style={styles.actionBtn} onPress={() => savedProg && seekTo(savedProg.time)}>
                  <Text style={styles.actionBtnText}>▶ Reanudar ({formatSeconds(savedProg!.time)})</Text>
                </Pressable>
              ) : null}
              {modal.trailerYt ? (
                <Pressable
                  style={styles.actionBtn}
                  onPress={() =>
                    patchModal({ mode: modal.mode === 'trailer' ? 'standard' : 'trailer' })
                  }
                >
                  <Text style={styles.actionBtnText}>
                    {modal.mode === 'trailer' ? '🎬 Volver al reproductor' : '🎞️ Ver tráiler'}
                  </Text>
                </Pressable>
              ) : null}
            </View>
          ) : null}

          {/* NAVEGACIÓN Y LISTA DE EPISODIOS EXTERNA (EXCLUSIVA PARA SERIES) */}
          {isSeries ? (
            <View style={styles.episodesSection}>
              {/* Barra rápida de navegación de episodios */}
              <View style={styles.episodeQuickNav}>
                <Pressable
                  style={[styles.quickNavBtn, currentEp <= 1 && styles.quickNavBtnDisabled]}
                  disabled={currentEp <= 1}
                  onPress={goToPrevEpisode}
                >
                  <Text style={[styles.quickNavBtnText, currentEp <= 1 && styles.quickNavBtnTextDisabled]}>
                    ◀ Ep. Anterior
                  </Text>
                </Pressable>

                <View style={styles.currentEpBadge}>
                  <Text style={styles.currentEpBadgeLabel}>Episodio actual:</Text>
                  <Text style={styles.currentEpBadgeText}>
                    Temp {currentSeason} · Ep {currentEp}
                  </Text>
                </View>

                <Pressable style={styles.quickNavBtn} onPress={goToNextEpisode}>
                  <Text style={styles.quickNavBtnText}>Ep. Siguiente ▶</Text>
                </Pressable>
              </View>

              {/* Selector de Temporadas */}
              <View style={styles.seasonsHeader}>
                <View style={styles.epTitleRow}>
                  <Text style={styles.episodesTitle}>Lista de Episodios (Externa)</Text>
                  <Text style={styles.adFreeBadge}>🛡️ Sin anuncios</Text>
                </View>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 6 }}
                  nestedScrollEnabled={true}
                >
                  {seasonsList.map((s) => (
                    <Pressable
                      key={s}
                      style={[styles.seasonTab, activeSeason === s && styles.seasonTabActive]}
                      onPress={() => patchModal({ activeSeason: s })}
                    >
                      <Text style={[styles.seasonTabText, activeSeason === s && styles.seasonTabTextActive]}>
                        Temp {s}
                      </Text>
                    </Pressable>
                  ))}
                </ScrollView>
              </View>

              {/* Lista o Cuadrícula de Episodios */}
              {episodesInActiveSeason.length > 0 ? (
                <View style={styles.episodesList}>
                  {episodesInActiveSeason.map((ep) => {
                    const isCurrent =
                      currentSeason === ep.season && currentEp === ep.episode;
                    const isWatched = watchedList.includes(`${ep.season}x${ep.episode}`);
                    return (
                      <Pressable
                        key={`${ep.season}x${ep.episode}`}
                        style={[styles.epCard, isCurrent && styles.epCardActive]}
                        onPress={() => playEpisode(ep)}
                      >
                        {ep.still ? (
                          <Image source={{ uri: ep.still }} style={styles.epThumb} contentFit="cover" />
                        ) : (
                          <View style={[styles.epThumb, styles.epThumbFallback]}>
                            <Text style={styles.epThumbText}>
                              T{ep.season}·E{ep.episode}
                            </Text>
                          </View>
                        )}
                        <View style={styles.epInfo}>
                          <View style={styles.epRowTop}>
                            <Text style={[styles.epTitle, isCurrent && styles.epTitleActive]} numberOfLines={1}>
                              {ep.episode}. {ep.title || `Episodio ${ep.episode}`}
                            </Text>
                            {isCurrent ? (
                              <View style={styles.nowPlayingPill}>
                                <Text style={styles.nowPlayingText}>Reproduciendo</Text>
                              </View>
                            ) : null}
                          </View>
                          <Text style={styles.epSub} numberOfLines={2}>
                            {ep.overview || ep.airdate || `Temporada ${ep.season}`}
                          </Text>
                          {isWatched ? <Text style={styles.epWatched}>✓ Visto</Text> : null}
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              ) : (
                <View style={styles.quickEpGridWrap}>
                  <Text style={styles.quickEpGridHelp}>
                    Toca el episodio que deseas reproducir (sin lidiar con menús internos):
                  </Text>
                  <View style={styles.quickEpGrid}>
                    {Array.from({ length: 24 }, (_, i) => i + 1).map((epNum) => {
                      const isCurrent = currentSeason === activeSeason && currentEp === epNum;
                      const isWatched = watchedList.includes(`${activeSeason}x${epNum}`);
                      return (
                        <Pressable
                          key={epNum}
                          style={[styles.quickEpBtn, isCurrent && styles.quickEpBtnActive]}
                          onPress={() => selectEpisode(activeSeason, epNum)}
                        >
                          <Text style={[styles.quickEpBtnText, isCurrent && styles.quickEpBtnTextActive]}>
                            Ep {epNum}
                          </Text>
                          {isWatched ? <Text style={styles.quickEpWatchedDot}>✓</Text> : null}
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              )}

              {/* Salto manual exacto Temp / Ep */}
              <View style={styles.manualJumpBox}>
                <Text style={styles.manualJumpLabel}>O salta directamente a cualquier número:</Text>
                <View style={styles.episodePicker}>
                  <Text style={styles.controlLabel}>Temp</Text>
                  <TextInput
                    style={styles.numInput}
                    value={seasonInput}
                    onChangeText={setSeasonInput}
                    keyboardType="number-pad"
                    selectTextOnFocus
                  />
                  <Text style={styles.controlLabel}>Ep</Text>
                  <TextInput
                    style={styles.numInput}
                    value={episodeInput}
                    onChangeText={setEpisodeInput}
                    keyboardType="number-pad"
                    selectTextOnFocus
                  />
                  <Pressable style={styles.applyBtn} onPress={applyCustom}>
                    <Text style={styles.applyBtnText}>Cargar</Text>
                  </Pressable>
                </View>
              </View>
            </View>
          ) : null}

          {/* Opciones del reproductor y servidores (Colapsables de forma limpia) */}
          <View style={styles.settingsSection}>
            <Pressable
              style={styles.settingsToggle}
              onPress={() => setShowSettings(!showSettings)}
            >
              <Text style={styles.settingsToggleText}>
                ⚙️ Opciones del Reproductor y Servidores {showSettings ? '▲' : '▼'}
              </Text>
              <Text style={styles.settingsToggleSub}>
                {EMBED_API_LABELS[modal.embedApi] || modal.embedApi}
                {modal.provider ? ` · ${modal.provider}` : ' · Automático'}
              </Text>
            </Pressable>

            {showSettings ? (
              <View style={styles.controls}>
                <View style={styles.controlGroup}>
                  <Text style={styles.controlLabel}>API Reproductor:</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} nestedScrollEnabled={true}>
                    <SegmentedControl<EmbedApi>
                      value={modal.embedApi}
                      onChange={(v) => {
                        patchModal({ embedApi: v, mode: modal.mode === 'download' || modal.mode === 'trailer' ? 'standard' : modal.mode });
                        refresh();
                      }}
                      options={EMBED_API_OPTIONS}
                    />
                  </ScrollView>
                </View>

                {showModeGroup ? (
                  <View style={styles.controlGroup}>
                    <Text style={styles.controlLabel}>Modo:</Text>
                    <SegmentedControl<PlayerMode>
                      value={modal.mode === 'download' ? 'download' : 'standard'}
                      onChange={(v) => {
                        patchModal({ mode: v });
                        refresh();
                      }}
                      options={[
                        { value: 'standard', label: 'Estándar' },
                        { value: 'download', label: 'Descargas', hidden: !showDownload },
                      ]}
                    />
                  </View>
                ) : null}

                {showProvider ? (
                  <View style={{ flex: 1 }}>
                    <Text style={styles.controlLabel}>Servidor de video:</Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }} nestedScrollEnabled={true}>
                      <Pressable
                        style={[styles.chip, modal.provider === '' && styles.chipActive]}
                        onPress={() => {
                          patchModal({ provider: '' });
                          setDefaultProvider('');
                          refresh();
                        }}
                      >
                        <Text style={[styles.chipText, modal.provider === '' && styles.chipTextActive]}>
                          Automático
                        </Text>
                      </Pressable>
                      {uniqueProviders.map((p: Provider) => (
                        <Pressable
                          key={p.id}
                          style={[styles.chip, modal.provider === p.id && styles.chipActive]}
                          onPress={() => {
                            patchModal({ provider: p.id });
                            setDefaultProvider(p.id);
                            refresh();
                          }}
                        >
                          <Text style={[styles.chipText, modal.provider === p.id && styles.chipTextActive]}>
                            {p.name || p.id}
                          </Text>
                        </Pressable>
                      ))}
                    </ScrollView>
                  </View>
                ) : null}
              </View>
            ) : null}
          </View>

          {/* Detalles */}
          <View style={styles.details}>
            {poster ? (
              <Image source={{ uri: poster }} style={styles.modalPoster} contentFit="cover" transition={150} />
            ) : null}
            <View style={styles.detailsInfo}>
              <Text style={styles.metaRow}>{metaParts.join(' · ')}</Text>
              {ratingChips.length ? (
                <View style={styles.ratingsRow}>
                  {ratingChips.map((c, i) => (
                    <View key={i} style={[styles.ratingChip, c.gold && styles.ratingChipGold]}>
                      <Text style={styles.ratingChipText}>{c.label}</Text>
                    </View>
                  ))}
                  {(meta?.sources || []).length ? (
                    <View style={styles.sourceTagInline}>
                      <Text style={styles.sourceTagText}>{(meta?.sources || []).join(' · ')}</Text>
                    </View>
                  ) : null}
                </View>
              ) : null}
              <Text style={styles.synopsis}>{displaySynopsis}</Text>
              {creditParts.length ? <Text style={styles.credits}>{creditParts.join('  ·  ')}</Text> : null}
            </View>
          </View>
        </ScrollView>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 10,
    gap: 10,
  },
  headerLeft: { flex: 1, gap: 6 },
  typeBadge: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(229,9,20,0.9)',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  typeBadgeText: { color: '#fff', fontSize: 11, fontWeight: '800' },
  modalTitle: { color: colors.text, fontSize: 18, fontWeight: '800', lineHeight: 22 },
  headerBtns: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  smallBtn: {
    backgroundColor: colors.surface,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: colors.border,
  },
  smallBtnActive: { backgroundColor: 'rgba(229,9,20,0.3)', borderColor: colors.accent },
  smallBtnText: { color: colors.text, fontSize: 12, fontWeight: '700' },
  downloadBtn: {
    backgroundColor: 'rgba(34,197,94,0.12)',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: 'rgba(34,197,94,0.35)',
  },
  downloadBtnDone: {
    backgroundColor: 'rgba(34,197,94,0.25)',
    borderColor: '#22c55e',
  },
  downloadBtnText: {
    color: '#86efac',
    fontSize: 12,
    fontWeight: '700',
  },
  downloadBtnTextDone: {
    color: '#4ade80',
    fontWeight: '800',
  },
  deleteDlBtnTop: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: 'rgba(239,68,68,0.15)',
    borderWidth: 1,
    borderColor: 'rgba(239,68,68,0.4)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteDlBtnTopText: {
    fontSize: 16,
  },
  bannerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  offlineReadyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(34,197,94,0.15)',
    borderWidth: 1,
    borderColor: 'rgba(34,197,94,0.4)',
    borderRadius: 10,
    marginHorizontal: 16,
    marginTop: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  offlineReadyTitle: {
    color: '#86efac',
    fontSize: 13,
    fontWeight: '800',
  },
  offlineReadySub: {
    color: '#d1fae5',
    fontSize: 11,
    marginTop: 2,
  },
  offlinePlayBtn: {
    backgroundColor: '#16a34a',
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  offlinePlayBtnText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '800',
  },
  offlineDeleteBtn: {
    backgroundColor: 'rgba(239,68,68,0.18)',
    borderWidth: 1,
    borderColor: 'rgba(239,68,68,0.4)',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  offlineDeleteBtnText: {
    color: '#fca5a5',
    fontSize: 12,
    fontWeight: '800',
  },
  downloadModeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(34,197,94,0.18)',
    borderWidth: 1,
    borderColor: 'rgba(34,197,94,0.4)',
    borderRadius: 10,
    marginHorizontal: 16,
    marginBottom: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  downloadModeTitle: {
    color: '#86efac',
    fontSize: 14,
    fontWeight: '800',
  },
  downloadModeSub: {
    color: '#d1fae5',
    fontSize: 11,
    marginTop: 2,
    lineHeight: 15,
  },
  backToPlayerBtn: {
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.25)',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  backToPlayerBtnText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700',
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  closeBtnText: { color: colors.text, fontSize: 16, fontWeight: '800' },
  quickActions: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, marginTop: 10, flexWrap: 'wrap' },
  actionBtn: {
    backgroundColor: 'rgba(56,214,255,0.12)',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: 'rgba(56,214,255,0.35)',
  },
  actionBtnText: { color: '#7dd3fc', fontSize: 12, fontWeight: '700' },
  controls: { paddingHorizontal: 14, paddingBottom: 14, gap: 10, paddingTop: 4 },
  controlGroup: { gap: 6 },
  controlLabel: { color: colors.textMuted, fontSize: 12, fontWeight: '700' },
  episodePicker: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  numInput: {
    width: 58,
    backgroundColor: colors.surface,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    color: colors.text,
    paddingHorizontal: 8,
    paddingVertical: 7,
    fontSize: 14,
    textAlign: 'center',
  },
  applyBtn: {
    backgroundColor: colors.accent,
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  applyBtnText: { color: '#fff', fontSize: 12, fontWeight: '800' },
  chip: {
    backgroundColor: colors.surface,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipText: { color: colors.textMuted, fontSize: 12, fontWeight: '700' },
  chipTextActive: { color: '#fff' },
  viewport: {
    marginHorizontal: 16,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#000',
    borderWidth: 1,
    borderColor: colors.glassBorder,
  },
  webview: { flex: 1, backgroundColor: '#000' },
  loadingBox: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0b0f1a',
  },
  loadingText: { color: colors.textMuted, fontSize: 13 },
  christmasLoader: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#0a0f1d',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 20,
    overflow: 'hidden',
  },
  loaderDimmer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(10, 15, 29, 0.88)',
  },
  loaderContent: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    marginTop: 4,
  },
  treeBadge: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(22, 101, 52, 0.4)',
    borderWidth: 1.5,
    borderColor: '#22c55e',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#22c55e',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 10,
    elevation: 6,
  },
  treeBadgeIcon: {
    fontSize: 24,
  },
  loaderTitle: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '800',
    marginTop: 6,
    textAlign: 'center',
    maxWidth: '90%',
  },
  loaderSub: {
    color: '#94a3b8',
    fontSize: 11,
    fontWeight: '600',
    marginTop: 4,
    textAlign: 'center',
  },
  telemetry: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 8,
    flexWrap: 'wrap',
  },
  telemetryPill: {
    backgroundColor: 'rgba(34,197,94,0.15)',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: 'rgba(34,197,94,0.4)',
  },
  telemetryPillText: { color: '#86efac', fontSize: 11, fontWeight: '700' },
  telemetryText: { color: colors.textMuted, fontSize: 11, flexShrink: 1 },
  telemetryTime: { color: colors.gold, fontSize: 11, fontWeight: '700', marginLeft: 'auto' },
  episodesSection: {
    marginHorizontal: 16,
    marginTop: 14,
    backgroundColor: 'rgba(15,23,42,0.65)',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    padding: 14,
    gap: 12,
  },
  episodeQuickNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surface,
    borderRadius: 10,
    padding: 8,
    borderWidth: 1,
    borderColor: colors.border,
  },
  quickNavBtn: {
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: colors.border,
  },
  quickNavBtnDisabled: {
    opacity: 0.35,
  },
  quickNavBtnText: {
    color: colors.text,
    fontSize: 12,
    fontWeight: '800',
  },
  quickNavBtnTextDisabled: {
    color: colors.textMuted,
  },
  currentEpBadge: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  currentEpBadgeLabel: {
    color: colors.textMuted,
    fontSize: 10,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  currentEpBadgeText: {
    color: colors.accent,
    fontSize: 14,
    fontWeight: '900',
  },
  seasonsHeader: {
    gap: 8,
  },
  epTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  adFreeBadge: {
    color: '#86efac',
    fontSize: 11,
    fontWeight: '700',
    backgroundColor: 'rgba(34,197,94,0.15)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  episodesTitle: { color: colors.text, fontSize: 15, fontWeight: '800' },
  seasonTab: {
    backgroundColor: colors.surface,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: colors.border,
  },
  seasonTabActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  seasonTabText: { color: colors.textMuted, fontSize: 12, fontWeight: '700' },
  seasonTabTextActive: { color: '#fff' },
  episodesList: {
    gap: 8,
  },
  epRowTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  epTitleActive: {
    color: colors.accent,
    fontWeight: '800',
  },
  nowPlayingPill: {
    backgroundColor: 'rgba(229,9,20,0.2)',
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderWidth: 1,
    borderColor: colors.accent,
  },
  nowPlayingText: {
    color: colors.accent,
    fontSize: 9,
    fontWeight: '800',
  },
  quickEpGridWrap: {
    gap: 8,
  },
  quickEpGridHelp: {
    color: colors.textMuted,
    fontSize: 12,
  },
  quickEpGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  quickEpBtn: {
    width: 58,
    height: 38,
    borderRadius: 8,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  quickEpBtnActive: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  quickEpBtnText: {
    color: colors.text,
    fontSize: 12,
    fontWeight: '700',
  },
  quickEpBtnTextActive: {
    color: '#fff',
    fontWeight: '900',
  },
  quickEpWatchedDot: {
    position: 'absolute',
    top: 2,
    right: 4,
    color: '#86efac',
    fontSize: 8,
    fontWeight: '900',
  },
  manualJumpBox: {
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: colors.glassBorder,
    gap: 6,
  },
  manualJumpLabel: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: '600',
  },
  settingsSection: {
    marginHorizontal: 16,
    marginTop: 12,
    borderRadius: 12,
    backgroundColor: 'rgba(15,23,42,0.4)',
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  settingsToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  settingsToggleText: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '700',
  },
  settingsToggleSub: {
    color: colors.textMuted,
    fontSize: 11,
  },
  epCard: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
    alignItems: 'center',
  },
  epCardActive: { borderColor: colors.accent, backgroundColor: 'rgba(229,9,20,0.12)' },
  epThumb: { width: 96, height: 60 },
  epThumbFallback: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceAlt },
  epThumbText: { color: colors.textMuted, fontSize: 10, fontWeight: '700' },
  epInfo: { flex: 1, padding: 10, gap: 3 },
  epTitle: { color: colors.text, fontSize: 13, fontWeight: '700' },
  epSub: { color: colors.textMuted, fontSize: 11, lineHeight: 15 },
  epWatched: { color: '#86efac', fontSize: 10, fontWeight: '700', marginTop: 2 },
  details: {
    flexDirection: 'row',
    gap: 14,
    marginHorizontal: 16,
    marginTop: 16,
    alignItems: 'flex-start',
  },
  modalPoster: { width: 92, height: 138, borderRadius: 10, backgroundColor: colors.surface },
  detailsInfo: { flex: 1, gap: 8 },
  metaRow: { color: colors.textMuted, fontSize: 12, fontWeight: '600' },
  ratingsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' },
  ratingChip: {
    backgroundColor: colors.surface,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: colors.border,
  },
  ratingChipGold: { borderColor: colors.gold, backgroundColor: 'rgba(250,204,21,0.1)' },
  ratingChipText: { color: colors.text, fontSize: 11, fontWeight: '700' },
  sourceTagInline: {
    backgroundColor: 'rgba(56,214,255,0.12)',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: 'rgba(56,214,255,0.3)',
  },
  sourceTagText: { color: '#7dd3fc', fontSize: 10, fontWeight: '700' },
  synopsis: { color: '#cbd5e1', fontSize: 13, lineHeight: 19 },
  credits: { color: colors.textMuted, fontSize: 11, lineHeight: 16 },
});

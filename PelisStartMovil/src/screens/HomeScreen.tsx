import { Image } from 'expo-image';
import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { buildCatalogBlocks, type CatalogBlock } from '../catalogView';
import { CarouselRow } from '../components/CarouselRow';
import { CategoryPills } from '../components/CategoryPills';
import { HeroSpotlight } from '../components/HeroSpotlight';
import { MediaCard } from '../components/MediaCard';
import { PaginationBar } from '../components/PaginationBar';
import { EmptyState, LoadingState } from '../components/ui';
import { ChristmasGarland } from '../components/ChristmasGarland';
import { ButtonSnowCap, SearchSnowCap } from '../components/ChristmasDecorations';
import { DownloadsScreen } from './DownloadsScreen';
import { useNetworkStatus } from '../hooks/useNetworkStatus';
import { downloadManager, type DownloadItem } from '../services/downloadManager';
import { useApp } from '../state/store';
import { colors } from '../theme';
import type { MediaItem } from '../types';

export const HomeScreen = React.memo(function HomeScreen({
  onOpenMenu,
  onOpenAdvent,
  onPlayOffline,
}: {
  onOpenMenu: () => void;
  onOpenAdvent: () => void;
  onOpenApi: () => void;
  onPlayOffline: (download: DownloadItem) => void;
}) {
  const { state, set, showToast, loadDiscoverFeed, triggerRemoteSearch, openPlayer, toggleFavorite } =
    useApp();
  const { isOnline } = useNetworkStatus();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const cols = Math.max(3, Math.min(6, Math.round((width - 32 + 10) / 128)));
  const cardW = (width - 32 - (cols - 1) * 10) / cols;

  const blocks = useMemo(
    () => buildCatalogBlocks(state),
    [
      state.section,
      state.category,
      state.sort,
      state.searchQuery,
      state.sourceFilter,
      state.page,
      state.discoverKind,
      state.history,
      state.topPlayedItems,
      state.discoverItems,
      state.remoteResults,
      state.isLoadingDiscover,
      state.discoverSearchOnly,
      state.customItemsById,
    ]
  );
  const query = state.searchQuery.trim();
  const hideHero = Boolean(query) || state.section === 'favorites' || state.section === 'discover';

  // Carga del discover feed al cambiar sección/categoría/fuente/página
  const discoverDeps = `${state.section}|${state.category}|${state.sourceFilter}|${state.page}|${state.discoverKind}`;
  const firstDiscover = useRef(true);
  useEffect(() => {
    if (!state.hydrated) return;
    if (state.section === 'favorites') return;
    const showSpinner = !firstDiscover.current;
    firstDiscover.current = false;
    void loadDiscoverFeed(showSpinner);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.hydrated, discoverDeps]);

  // Búsqueda remota con debounce
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      void triggerRemoteSearch(state.searchQuery);
    }, 380);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.searchQuery]);

  const goToPage = useCallback((page: number) => {
    // Para secciones que no son 'favorites', el efecto de discoverDeps recarga el feed.
    set({ page });
  }, [set]);

  const selectCategory = useCallback((category: string) => {
    set({ category, page: 1 });
  }, [set]);

  const onSeeAll = useCallback((category: string) => {
    set({ category, page: 1 });
  }, [set]);

  const handleOpen = useCallback(
    (item: MediaItem) => {
      const isDownloaded = downloadManager.isMediaDownloaded(item.id);
      const dl = downloadManager.getDownload(item.id);

      if (!isOnline) {
        if (isDownloaded && dl && dl.status === 'completed') {
          const allDownloads = downloadManager.getDownloadsForMedia(item.id);
          if (allDownloads.length > 1) {
            Alert.alert(
              item.title,
              'Elige qué episodio descargado deseas reproducir:',
              [
                ...allDownloads.slice(0, 5).map((ep) => ({
                  text: ep.title,
                  onPress: () => onPlayOffline(ep),
                })),
                { text: 'Cancelar', style: 'cancel' },
              ]
            );
            return;
          }

          onPlayOffline(dl);
          return;
        }

        if (dl && (dl.status === 'downloading' || dl.status === 'paused')) {
          showToast(`⏳ La descarga está al ${Math.round(dl.progress * 100)}%. Conéctate para completarla.`);
          return;
        }

        showToast('⚠️ Sin conexión a internet. Descarga este título previamente para verlo offline.');
        return;
      }

      openPlayer(item);
    },
    [isOnline, onPlayOffline, openPlayer, showToast]
  );

  const handleFav = useCallback((item: MediaItem) => {
    toggleFavorite(item.id, item);
  }, [toggleFavorite]);

  const isFav = useCallback((id: string) => {
    return state.favorites.has(id);
  }, [state.favorites]);

  const progressOf = useCallback((id: string) => {
    return state.progress[id];
  }, [state.progress]);

  const openDirect = (id: string, type: 'movie' | 'serial' | null) => {
    openPlayer({
      id,
      title: `Título (${id})`,
      type: type || 'movie',
      year: '',
      rating: '',
      duration: type === 'serial' ? 'Serie' : 'Película',
      categories: [],
      poster: '',
      synopsis: `Cargado directamente mediante identificador ${id}.`,
      isDirect: true,
    });
  };

  const renderBlock = (block: CatalogBlock) => {
    switch (block.kind) {
      case 'carousel':
        return (
          <CarouselRow
            key={block.key}
            title={block.title}
            items={block.items}
            sourceBadge={block.sourceBadge}
            ranked={block.ranked}
            seeAllCategory={block.seeAll}
            onSeeAll={onSeeAll}
            onOpen={handleOpen}
            onFav={handleFav}
            isFav={isFav}
            progressOf={progressOf}
          />
        );
      case 'grid':
        return (
          <View key={block.key} style={styles.gridBlock}>
            <View style={styles.gridHeader}>
              <Text style={styles.gridTitle}>{block.title}</Text>
              <Text style={styles.gridCount}>{block.countText}</Text>
            </View>
            <View style={styles.grid}>
              {block.items.map((item, idx) => (
                <View
                  key={item.id}
                  style={{
                    width: cardW,
                    marginRight: idx % cols === cols - 1 ? 0 : 10,
                    marginBottom: 12,
                  }}
                >
                  <MediaCard
                    item={item}
                    width={cardW}
                    isFav={state.favorites.has(item.id)}
                    progress={state.progress[item.id]}
                    onPress={handleOpen}
                    onFav={handleFav}
                  />
                </View>
              ))}
            </View>
            {block.pagination ? (
              <PaginationBar current={block.pagination.page} total={block.pagination.total} onPage={goToPage} />
            ) : null}
          </View>
        );
      case 'empty':
        return <EmptyState key={block.key} title={block.title} message={block.message} />;
      case 'loading':
        return <LoadingState key={block.key} message={block.message} />;
      case 'direct':
        return (
          <View key={block.key} style={styles.directBlock}>
            <Text style={styles.gridTitle}>Reproducción directa por ID de {block.isTmdb ? 'TMDB' : 'IMDb'}</Text>
            <Text style={styles.gridCount}>{block.id}</Text>
            <Text style={styles.directText}>
              PlayLatinSRC acepta tanto IDs de IMDb (tt...) como IDs numéricos de TMDB.
            </Text>
            <View style={styles.directActions}>
              {block.type !== 'serial' ? (
                <Pressable style={styles.directBtnPrimary} onPress={() => openDirect(block.id, 'movie')}>
                  <Text style={styles.directBtnPrimaryText}>Abrir como Película</Text>
                </Pressable>
              ) : null}
              {block.type !== 'movie' ? (
                <Pressable style={styles.directBtn} onPress={() => openDirect(block.id, 'serial')}>
                  <Text style={styles.directBtnText}>Abrir como Serie</Text>
                </Pressable>
              ) : null}
            </View>
          </View>
        );
    }
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      {/* Guirnalda de foquitos navideños en el Header */}
      <ChristmasGarland count={11} />

      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <Pressable
            style={styles.brandRow}
            onPress={() => {
              set({ section: 'all', category: 'Todas', page: 1, searchQuery: '' });
            }}
          >
            <Image
              source={require('../../assets/brand-logo.png')}
              style={styles.brandLogo}
              contentFit="cover"
            />
            <Text style={styles.brand}>
              Pelis<Text style={styles.brandAccent}>Start</Text>
            </Text>
          </Pressable>
          <View style={styles.headerActions}>
            <Pressable style={styles.adventBtn} onPress={onOpenAdvent}>
              <ButtonSnowCap />
              <Text style={styles.adventIcon}>🎁</Text>
              <Text style={styles.adventLabel}>Adviento</Text>
            </Pressable>
            <Pressable
              style={({ pressed }) => [styles.menuBtn, pressed && { opacity: 0.7 }]}
              onPress={onOpenMenu}
              hitSlop={10}
            >
              <Text style={styles.menuIcon}>☰</Text>
            </Pressable>
          </View>
        </View>
        <View style={styles.searchWrap}>
          <SearchSnowCap />
          <Text style={styles.searchIcon}>🔍</Text>
          <TextInput
            style={styles.searchInput}
            placeholder="Buscar película o serie..."
            placeholderTextColor={colors.textMuted}
            value={state.searchQuery}
            onChangeText={(v) => set({ searchQuery: v })}
            autoCorrect={false}
            returnKeyType="search"
          />
          {state.searchQuery ? (
            <Pressable
              onPress={() => {
                set({ searchQuery: '', remoteResults: [], remoteSources: [], isSearchingRemote: false });
              }}
              hitSlop={8}
            >
              <Text style={styles.clearBtn}>✕</Text>
            </Pressable>
          ) : null}
        </View>
      </View>

      {/* Banner de aviso offline si no hay conexión */}
      {!isOnline ? (
        <View style={styles.offlineBanner}>
          <Text style={styles.offlineBannerText}>
            📡 Modo Sin Conexión · Mostrando descargas locales
          </Text>
        </View>
      ) : null}

      {/* Si la sección activa es 'downloads', mostrar el gestor de descargas */}
      {state.section === 'downloads' ? (
        <DownloadsScreen
          onPlayOffline={onPlayOffline}
          onExploreCatalog={() => set({ section: 'all', page: 1, category: 'Todas' })}
        />
      ) : (
        /* Catálogo y contenido principal con scroll completo */
        <ScrollView
          style={styles.catalog}
          contentContainerStyle={{ paddingBottom: 40 }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          nestedScrollEnabled={true}
        >
          {!hideHero && state.section === 'all' ? <HeroSpotlight /> : null}

          {/* Pills de sección rápidas */}
          {!query ? (
            <View style={styles.categoryPillsWrap}>
              <CategoryPills value={state.category} onChange={selectCategory} />
            </View>
          ) : null}

          {blocks.map(renderBlock)}

          {/* Footer al final del contenido */}
          <View style={styles.footer}>
            <Text style={styles.footerBrand}>
              Pelis<Text style={styles.brandAccent}>Start</Text>
            </Text>
            <Text style={styles.footerTag}>• Edición Especial de Navidad ❄️</Text>
          </View>
        </ScrollView>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  categoryPillsWrap: {
    marginVertical: 8,
  },
  header: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 10,
    backgroundColor: 'rgba(11,15,26,0.92)',
    borderBottomWidth: 1,
    borderBottomColor: colors.glassBorder,
    gap: 10,
  },
  headerTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  brandLogo: {
    width: 32,
    height: 32,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.glassBorder,
  },
  brand: { color: colors.text, fontSize: 22, fontWeight: '900', letterSpacing: 0.5 },
  brandAccent: { color: colors.accent },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  adventBtn: {
    position: 'relative',
    overflow: 'visible',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(22,163,74,0.18)',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: 'rgba(34,197,94,0.4)',
  },
  adventIcon: { fontSize: 14 },
  adventLabel: { color: '#86efac', fontSize: 12, fontWeight: '800' },
  menuBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  menuIcon: { color: colors.text, fontSize: 18, fontWeight: '800' },
  searchWrap: {
    position: 'relative',
    overflow: 'visible',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 12,
    height: 44,
    gap: 8,
  },
  searchIcon: { fontSize: 14 },
  searchInput: { flex: 1, color: colors.text, fontSize: 14, paddingVertical: 0 },
  clearBtn: { color: colors.textMuted, fontSize: 14, fontWeight: '700', paddingHorizontal: 4 },
  catalog: { flex: 1 },
  gridBlock: { marginTop: 8 },
  gridHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    marginBottom: 12,
    gap: 8,
  },
  gridTitle: { color: colors.text, fontSize: 18, fontWeight: '800', flexShrink: 1 },
  gridCount: { color: colors.textMuted, fontSize: 12, fontWeight: '600' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 16 },
  directBlock: {
    margin: 16,
    backgroundColor: colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 20,
    gap: 10,
  },
  directText: { color: colors.textMuted, fontSize: 13, lineHeight: 19 },
  directActions: { flexDirection: 'row', gap: 10, flexWrap: 'wrap', marginTop: 4 },
  directBtnPrimary: {
    backgroundColor: colors.accent,
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 11,
  },
  directBtnPrimaryText: { color: '#fff', fontSize: 13, fontWeight: '800' },
  directBtn: {
    backgroundColor: colors.surfaceAlt,
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderWidth: 1,
    borderColor: colors.border,
  },
  directBtnText: { color: colors.text, fontSize: 13, fontWeight: '700' },
  footer: {
    alignItems: 'center',
    paddingVertical: 18,
    borderTopWidth: 1,
    borderTopColor: colors.glassBorder,
    gap: 4,
  },
  footerBrand: { color: colors.text, fontSize: 16, fontWeight: '800' },
  footerTag: { color: colors.textMuted, fontSize: 12 },
  offlineBanner: {
    backgroundColor: '#16a34a',
    paddingVertical: 7,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  offlineBannerText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
});

import { CATALOG, CATEGORIES } from './data/catalog';
import type { AppState } from './state/store';
import type { MediaItem, SortMode } from './types';
import { normalizeText, parseDirectIdInput } from './utils';

export type CatalogBlock =
  | { kind: 'carousel'; key: string; title: string; items: MediaItem[]; sourceBadge?: string; ranked?: boolean; seeAll?: string | null }
  | { kind: 'grid'; key: string; title: string; countText: string; items: MediaItem[]; pagination?: { page: number; total: number } }
  | { kind: 'empty'; key: string; title: string; message: string }
  | { kind: 'loading'; key: string; message: string }
  | { kind: 'direct'; key: string; id: string; type: 'movie' | 'serial' | null; isTmdb?: boolean };

export function sortItemsWith(items: MediaItem[], sort: SortMode): MediaItem[] {
  const arr = [...items];
  if (sort === 'year_desc') {
    arr.sort((a, b) => (Number(b.year) || 0) - (Number(a.year) || 0));
  } else if (sort === 'rating_desc') {
    arr.sort((a, b) => (parseFloat(String(b.rating)) || 0) - (parseFloat(String(a.rating)) || 0));
  } else if (sort === 'title_asc') {
    arr.sort((a, b) => String(a.title).localeCompare(String(b.title), 'es'));
  }
  return arr;
}

function findItemById(s: AppState, id: string): MediaItem | null {
  return (
    CATALOG.find((item) => item.id === id) ||
    s.customItemsById.get(id) ||
    s.topPlayedItems.find((item) => item.id === id) ||
    s.discoverItems.find((item) => item.id === id) ||
    s.history.find((h) => h.id === id) ||
    s.remoteResults.find((r) => r.id === id) ||
    null
  );
}

export function buildCatalogBlocks(s: AppState): CatalogBlock[] {
  const sortItems = (items: MediaItem[]) => sortItemsWith(items, s.sort);
  const query = s.searchQuery.trim();
  const isBrowseHome = s.section === 'all' && s.category === 'Todas' && !query;
  const blocks: CatalogBlock[] = [];

  if (isBrowseHome) {
    if (s.history.length > 0) {
      blocks.push({ kind: 'carousel', key: 'history', title: 'Seguir viendo', items: s.history });
    }
    if (s.topPlayedItems.length > 0) {
      blocks.push({
        kind: 'carousel',
        key: 'community-top',
        title: '🏆 Top más vistas en PelisStart',
        items: s.topPlayedItems,
        sourceBadge: 'Comunidad',
        ranked: true,
      });
    }

    if (s.sourceFilter !== 'all' && s.sourceFilter !== 'local') {
      if (s.isLoadingDiscover) {
        blocks.push({ kind: 'loading', key: 'live-loading', message: `Cargando títulos desde ${s.sourceFilter}...` });
        return blocks;
      }
      if (s.discoverSearchOnly) {
        blocks.push({
          kind: 'empty',
          key: 'search-only',
          title: `Fuente seleccionada: ${s.sourceFilter}`,
          message: `Esta API funciona por búsqueda directa. Escribe el título de una película o serie en el buscador para consultarla en ${s.sourceFilter}.`,
        });
        return blocks;
      }
      const liveItems = sortItems(s.discoverItems);
      if (liveItems.length > 0) {
        blocks.push({
          kind: 'grid',
          key: 'live-grid',
          title: `Catálogo en vivo · ${s.sourceFilter}`,
          countText: `${liveItems.length} títulos`,
          items: liveItems,
        });
      } else {
        blocks.push({
          kind: 'empty',
          key: 'live-empty',
          title: `Sin resultados de ${s.sourceFilter}`,
          message: 'Verifica que la API esté configurada o cambia el filtro a Todas las APIs.',
        });
      }
      return blocks;
    }

    if (s.sourceFilter !== 'local' && s.discoverItems.length > 0) {
      blocks.push({
        kind: 'carousel',
        key: 'live-discover',
        title: 'Tendencias en vivo',
        items: sortItems(s.discoverItems.slice(0, 30)),
        sourceBadge: s.discoverSources.join(' · ') || undefined,
      });
    }

    for (const cat of CATEGORIES.filter((c) => c.id !== 'Todas')) {
      const items = sortItems(CATALOG.filter((item) => (item.categories || []).includes(cat.id)));
      if (items.length > 0) {
        blocks.push({
          kind: 'carousel',
          key: `cat-${cat.id}`,
          title: cat.label,
          items,
          seeAll: cat.id,
        });
      }
    }
    return blocks;
  }

  // Live Discover Grid View
  if (s.section === 'discover' && !query) {
    if (s.isLoadingDiscover) {
      blocks.push({ kind: 'loading', key: 'disc-loading', message: `Cargando página ${s.page} desde APIs conectadas...` });
      return blocks;
    }
    const items = sortItems(s.discoverItems);
    const title =
      (s.discoverKind === 'top' ? 'Mejor valoradas en vivo' : 'Tendencias globales en vivo') +
      (s.category !== 'Todas' ? ` · ${s.category}` : '');
    if (items.length) {
      blocks.push({
        kind: 'grid',
        key: 'disc-grid',
        title,
        countText: `Página ${s.page} de ${s.totalPages} · ${items.length} títulos`,
        items,
        pagination: { page: s.page, total: s.totalPages },
      });
    } else {
      blocks.push({
        kind: 'empty',
        key: 'disc-empty',
        title: 'No se pudieron cargar resultados en vivo',
        message: 'Verifica tu conexión a internet o revisa la configuración de APIs.',
      });
    }
    return blocks;
  }

  // Filtered / Search / Favorites Grid View
  const isApiGridView = !query && s.section !== 'favorites';
  const isExternalSourceOnly = s.sourceFilter !== 'all' && s.sourceFilter !== 'local';
  if (isApiGridView && s.isLoadingDiscover) {
    blocks.push({
      kind: 'loading',
      key: 'grid-loading',
      message: `Cargando página ${s.page} de ${s.category === 'Todas' ? 'catálogo' : s.category}...`,
    });
    return blocks;
  }

  let localPool = CATALOG;
  if (
    isApiGridView &&
    (isExternalSourceOnly || s.page > 1 || s.category !== 'Todas' || s.section === 'movie' || s.section === 'serial')
  ) {
    if (s.sourceFilter === 'all' && s.page === 1) {
      const merged = new Map<string, MediaItem>();
      s.discoverItems.forEach((item) => merged.set(item.id, item));
      CATALOG.forEach((item) => {
        if (!merged.has(item.id)) merged.set(item.id, item);
      });
      localPool = Array.from(merged.values());
    } else {
      localPool = s.discoverItems;
    }
  } else if (isExternalSourceOnly && query) {
    localPool = [];
  }

  if (s.section === 'movie') {
    localPool = localPool.filter((i) => i.type === 'movie');
  } else if (s.section === 'serial') {
    localPool = localPool.filter((i) => i.type === 'serial');
  } else if (s.section === 'favorites') {
    localPool = Array.from(s.favorites)
      .map((id) => findItemById(s, id))
      .filter(Boolean) as MediaItem[];
  }

  if (s.category !== 'Todas') {
    localPool = localPool.filter((i) => (i.categories || []).includes(s.category));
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

  let effectiveTotalPages = s.totalPages;
  let displayPool = localPool;
  if (s.section === 'favorites') {
    const perPage = 24;
    effectiveTotalPages = Math.max(1, Math.ceil(localPool.length / perPage));
    const safePage = Math.min(s.page, effectiveTotalPages);
    displayPool = localPool.slice((safePage - 1) * perPage, safePage * perPage);
  }

  let headingTitle = 'Resultados';
  if (!query) {
    if (s.section === 'favorites') headingTitle = 'Mi Lista';
    else if (s.section === 'movie')
      headingTitle = s.category === 'Todas' ? 'Todas las Películas' : `Películas · ${s.category}`;
    else if (s.section === 'serial')
      headingTitle = s.category === 'Todas' ? 'Todas las Series' : `Series · ${s.category}`;
    else headingTitle = s.category === 'Todas' ? 'Todo el catálogo' : s.category;
  } else {
    headingTitle = `En el catálogo local para "${query}"`;
  }

  const directId = query ? parseDirectIdInput(query) : null;
  if (directId) {
    blocks.push({ kind: 'direct', key: 'direct-id', id: directId.id, type: directId.type, isTmdb: directId.isTmdb });
  }

  if (displayPool.length > 0) {
    const countText =
      !query && effectiveTotalPages > 1
        ? `Página ${s.page} de ${effectiveTotalPages} · ${displayPool.length} título${displayPool.length === 1 ? '' : 's'}`
        : `${displayPool.length} título${displayPool.length === 1 ? '' : 's'}`;
    blocks.push({
      kind: 'grid',
      key: 'main-grid',
      title: headingTitle,
      countText,
      items: displayPool,
      pagination: !query && effectiveTotalPages > 1 ? { page: Math.min(s.page, effectiveTotalPages), total: effectiveTotalPages } : undefined,
    });
  } else if (!query) {
    blocks.push({
      kind: 'empty',
      key: 'grid-empty',
      title: s.section === 'favorites' ? 'Tu lista está vacía' : 'No hay títulos en esta categoría',
      message:
        s.section === 'favorites'
          ? 'Guarda películas o series tocando el corazón de cualquier tarjeta para verlas aquí.'
          : 'Prueba cambiando de categoría o limpiando los filtros.',
    });
  }

  // Resultados remotos al buscar
  if (query) {
    if (s.isSearchingRemote) {
      blocks.push({
        kind: 'loading',
        key: 'remote-loading',
        message: 'Buscando en IMDb, Cinemeta, TVmaze y APIs conectadas...',
      });
    } else {
      const localIds = new Set(localPool.map((i) => i.id));
      const extraRemote = s.remoteResults.filter((r) => !localIds.has(r.id));
      if (extraRemote.length > 0) {
        blocks.push({
          kind: 'grid',
          key: 'remote-grid',
          title: 'Resultados globales',
          countText: `${extraRemote.length} encontrados${s.remoteSources.length ? ` · ${s.remoteSources.join(' · ')}` : ''}`,
          items: extraRemote,
        });
      } else if (localPool.length === 0 && !directId) {
        blocks.push({
          kind: 'empty',
          key: 'search-empty',
          title: `No encontramos resultados para "${query}"`,
          message: 'Intenta con el título original en inglés o español, o pega directamente el ID de IMDb (tt0108778) o TMDB.',
        });
      }
    }
  }

  return blocks;
}

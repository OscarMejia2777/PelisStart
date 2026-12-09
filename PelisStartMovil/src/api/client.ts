import type { ApiIntegrations, EpisodesData, MediaItem, MetaInfo, Provider } from '../types';

const API_BASE =
  process.env.EXPO_PUBLIC_API_URL?.replace(/\/+$/, '') || 'http://localhost:8124';

async function apiGet<T>(path: string, timeoutMs = 10000): Promise<T | null> {
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), timeoutMs);
    const res = await fetch(`${API_BASE}${path}`, { signal: ctrl.signal });
    clearTimeout(t);
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export interface DiscoverResponse {
  ok?: boolean;
  page?: number;
  totalPages?: number;
  sources?: string[];
  results?: MediaItem[];
  searchOnly?: boolean;
}

export interface SearchResponse {
  results?: MediaItem[];
  sources?: string[];
}

export interface MetaResponse {
  meta?: MetaInfo;
}

export interface ProvidersResponse {
  providers?: Provider[];
}

export interface TopPlayedResponse {
  items?: MediaItem[];
}

export interface ConfigResponse {
  integrations?: ApiIntegrations;
}

export const api = {
  base: API_BASE,
  discover: (params: Record<string, string>) => {
    const qs = new URLSearchParams(params).toString();
    return apiGet<DiscoverResponse>(`/api/discover?${qs}`, 20000);
  },
  search: (q: string, source: string) =>
    apiGet<SearchResponse>(
      `/api/search?q=${encodeURIComponent(q)}&source=${encodeURIComponent(source)}`,
      20000
    ),
  meta: (type: string, id: string) =>
    apiGet<MetaResponse>(`/api/meta?type=${encodeURIComponent(type)}&id=${encodeURIComponent(id)}`),
  episodes: (id: string) => apiGet<EpisodesData & { sources?: string[] }>(`/api/episodes?id=${encodeURIComponent(id)}`),
  providers: () => apiGet<ProvidersResponse>('/api/providers'),
  topPlayed: (limit = 18) => apiGet<TopPlayedResponse>(`/api/top-played?limit=${limit}`),
  config: () => apiGet<ConfigResponse>('/api/config'),
};

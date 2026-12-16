export type MediaType = 'movie' | 'serial';

export interface MediaItem {
  id: string;
  title: string;
  type: MediaType;
  year?: string | number;
  rating?: string;
  duration?: string;
  featured?: boolean;
  categories?: string[];
  poster?: string;
  backdrop?: string;
  synopsis?: string;
  imdbId?: string;
  tmdbId?: string;
  trailerYt?: string;
  source?: string;
  sources?: string[] | null;
  totalPlays?: number;
  isDirect?: boolean;
  [key: string]: unknown;
}

export interface AdventEntry extends MediaItem {
  day: number;
}

export interface HistoryEntry extends MediaItem {
  lastSeason?: number;
  lastEpisode?: number;
  watchedEpisodes?: string[];
  ts?: number;
}

export interface ProgressEntry {
  time: number;
  duration: number;
  updatedAt: number;
}

export interface EpisodeInfo {
  season: number;
  episode: number;
  title?: string;
  overview?: string;
  airdate?: string;
  still?: string;
}

export interface EpisodesData {
  seasons: number[];
  episodesBySeason: Record<number, EpisodeInfo[]>;
  sources?: string[];
}

export interface Provider {
  id: string;
  name?: string;
}

export interface MetaInfo {
  tmdbId?: string;
  title?: string;
  synopsis?: string;
  poster?: string;
  trailerYt?: string;
  imdbRating?: string;
  rottenTomatoes?: string;
  metacritic?: string;
  rated?: string;
  awards?: string;
  director?: string[];
  cast?: string[];
  country?: string;
  sources?: string[];
}

export type EmbedApi =
  | 'playlatinsrc'
  | 'embed69'
  | 'bingeapi'
  | 'embedmaster'
  | 'vidsrc'
  | 'vidfast'
  | 'vidcore'
  | 'vidlink'
  | '2embed';
export type PlayerMode = 'standard' | 'download' | 'trailer';
export type Section = 'all' | 'movie' | 'serial' | 'discover' | 'favorites' | 'downloads';
export type SortMode = 'featured' | 'year_desc' | 'rating_desc' | 'title_asc';
export type DiscoverKind = 'trending' | 'top';

export interface ModalState {
  item: MediaItem | null;
  mode: PlayerMode;
  embedApi: EmbedApi;
  lang: string;
  season: number;
  episode: number;
  episodeSelected: boolean;
  provider: string;
  tmdbId: string;
  trailerYt: string;
  episodesData: EpisodesData | null;
  activeSeason: number;
  meta?: MetaInfo | null;
}

export interface ApiIntegrations {
  tmdb?: { configured: boolean; masked?: string };
  omdb?: { configured: boolean; masked?: string };
  rapidapi?: { configured: boolean; masked?: string; host?: string };
  [key: string]: unknown;
}

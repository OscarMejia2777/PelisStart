import type { MediaItem } from './types';
import { ADVENT_CALENDAR, CATALOG } from './data/catalog';

export function formatSeconds(sec: number): string {
  const s = Math.max(0, Math.floor(Number(sec) || 0));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return hrs > 0 ? `${hrs}:${pad(mins)}:${pad(rem)}` : `${mins}:${pad(rem)}`;
}

export function normalizeText(str: unknown): string {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function getItemSourcesLabel(item: MediaItem): string {
  if (Array.isArray(item.sources) && item.sources.length) return item.sources.join(' · ');
  if (item.source) return item.source;
  return 'Catálogo';
}

export function parseDirectIdInput(raw: string): { id: string; type: 'movie' | 'serial' | null; isTmdb?: boolean } | null {
  const trimmed = raw.trim();
  const urlMatch = trimmed.match(/playlatinsrc\.co\/(?:custom\/)?(movie|serial)\/(tt\d{5,10}|\d{1,10})/i);
  if (urlMatch) {
    return { id: urlMatch[2].toLowerCase(), type: urlMatch[1].toLowerCase() as 'movie' | 'serial' };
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

export function getAdventDateStatus() {
  const now = new Date();
  const month = now.getMonth(); // 11 = diciembre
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

export function isCatalogItem(id: string): boolean {
  return CATALOG.some((c) => c.id === id);
}

export function isAdventItem(id: string) {
  return ADVENT_CALENDAR.find((a) => a.id === id) || null;
}

import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';

import type { MediaItem } from '../types';

export interface DownloadItem {
  id: string; // unique download key (e.g. movie_id or serial_id_s1_e1)
  mediaId: string;
  title: string;
  poster: string;
  duration?: string;
  year?: string | number;
  type: 'movie' | 'serial';
  season?: number;
  episode?: number;
  localUri: string;
  remoteUrl: string;
  status: 'downloading' | 'completed' | 'paused' | 'error';
  progress: number; // 0 to 1
  totalBytes: number;
  downloadedBytes: number;
  createdAt: number;
  completedAt?: number;
}

const STORAGE_KEY = 'pelisstart_downloads_v2';
const DOWNLOAD_DIR = `${FileSystem.documentDirectory}downloads/`;

type DownloadListener = (downloads: DownloadItem[]) => void;

class DownloadManagerService {
  private downloads: Map<string, DownloadItem> = new Map();
  private activeResumables: Map<string, FileSystem.DownloadResumable> = new Map();
  private listeners: Set<DownloadListener> = new Set();
  private initialized = false;

  async init() {
    if (this.initialized) return;
    this.initialized = true;

    try {
      // 1. Asegurar directorio de descargas
      const dirInfo = await FileSystem.getInfoAsync(DOWNLOAD_DIR);
      if (!dirInfo.exists) {
        await FileSystem.makeDirectoryAsync(DOWNLOAD_DIR, { intermediates: true });
      }

      // 2. Cargar lista guardada en AsyncStorage
      const raw = await AsyncStorage.getItem(STORAGE_KEY);
      if (raw) {
        const list: DownloadItem[] = JSON.parse(raw);
        for (const item of list) {
          // Verificar si el archivo realmente existe en el teléfono y es un video real (> 1 MB)
          if (item.status === 'completed') {
            const fileInfo = await FileSystem.getInfoAsync(item.localUri);
            const size = (fileInfo as any).size || 0;
            if (!fileInfo.exists || size < 1024 * 1024) {
              // Si el archivo no existe o pesa menos de 1 MB (ej. página HTML errónea de 6 KB), purgarlo
              try {
                await FileSystem.deleteAsync(item.localUri, { idempotent: true });
              } catch {}
              item.status = 'error';
            }
          } else if (item.status === 'downloading') {
            item.status = 'paused';
          }
          if (item.status !== 'error') {
            this.downloads.set(item.id, item);
          }
        }
      }
    } catch (e) {
      console.warn('[DownloadManager] Error en init:', e);
    }
    this.notify();
  }

  subscribe(listener: DownloadListener): () => void {
    this.listeners.add(listener);
    listener(this.getAll());
    return () => this.listeners.delete(listener);
  }

  private notify() {
    const list = this.getAll();
    this.saveToStorage(list);
    this.listeners.forEach((fn) => {
      try {
        fn(list);
      } catch {}
    });
  }

  private saveToStorage(list: DownloadItem[]) {
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(list)).catch(() => {});
  }

  getAll(): DownloadItem[] {
    return Array.from(this.downloads.values()).sort((a, b) => b.createdAt - a.createdAt);
  }

  getDownloadsForMedia(mediaId: string): DownloadItem[] {
    return Array.from(this.downloads.values())
      .filter(
        (d) =>
          d.mediaId === mediaId ||
          d.id === mediaId ||
          d.id.startsWith(`${mediaId}_`) ||
          d.mediaId.toLowerCase() === mediaId.toLowerCase()
      )
      .sort((a, b) => {
        if (a.season && b.season && a.season !== b.season) return a.season - b.season;
        if (a.episode && b.episode) return a.episode - b.episode;
        return a.createdAt - b.createdAt;
      });
  }

  getDownload(mediaId: string, season?: number, episode?: number): DownloadItem | null {
    if (season !== undefined && episode !== undefined) {
      const key = this.buildKey(mediaId, season, episode);
      return this.downloads.get(key) || null;
    }
    const direct = this.downloads.get(mediaId);
    if (direct) return direct;

    const episodes = this.getDownloadsForMedia(mediaId);
    if (episodes.length > 0) {
      return episodes[0];
    }
    return null;
  }

  isDownloaded(mediaId: string, season?: number, episode?: number): boolean {
    const item = this.getDownload(mediaId, season, episode);
    return Boolean(item && item.status === 'completed');
  }

  isMediaDownloaded(mediaId: string): boolean {
    const downloads = this.getDownloadsForMedia(mediaId);
    return downloads.some((d) => d.status === 'completed');
  }

  buildKey(mediaId: string, season?: number, episode?: number): string {
    if (season && episode) return `${mediaId}_s${season}_e${episode}`;
    return mediaId;
  }

  async startDownload(
    media: MediaItem,
    remoteUrl: string,
    season?: number,
    episode?: number
  ): Promise<DownloadItem> {
    await this.init();
    const id = this.buildKey(media.id, season, episode);
    const filename = `${id.replace(/[^a-zA-Z0-9_-]/g, '_')}.mp4`;
    const localUri = `${DOWNLOAD_DIR}${filename}`;

    const downloadItem: DownloadItem = {
      id,
      mediaId: media.id,
      title: season && episode ? `${media.title} (T${season}:E${episode})` : media.title,
      poster: media.poster || '',
      duration: media.duration,
      year: media.year,
      type: media.type,
      season,
      episode,
      localUri,
      remoteUrl,
      status: 'downloading',
      progress: 0.01,
      totalBytes: 0,
      downloadedBytes: 0,
      createdAt: Date.now(),
    };

    this.downloads.set(id, downloadItem);
    this.notify();

    const progressCallback = (data: FileSystem.DownloadProgressData) => {
      const current = this.downloads.get(id);
      if (!current || current.status !== 'downloading') return;
      const total = data.totalBytesExpectedToWrite || 0;
      const written = data.totalBytesWritten || 0;
      const progress = total > 0 ? Math.min(1, written / total) : 0;
      current.progress = progress;
      current.totalBytes = total;
      current.downloadedBytes = written;
      this.notify();
    };

    const resumable = FileSystem.createDownloadResumable(
      remoteUrl,
      localUri,
      {},
      progressCallback
    );
    this.activeResumables.set(id, resumable);

    resumable
      .downloadAsync()
      .then(async (result) => {
        const item = this.downloads.get(id);
        if (item) {
          let fileSizeBytes = 0;
          let isValidVideo = false;
          try {
            if (result?.uri) {
              const info = await FileSystem.getInfoAsync(result.uri);
              fileSizeBytes = (info as any).size || 0;
              // Un video o película real pesa al menos 1 MB. Si pesa pocos KB, es un HTML web de reproductor.
              isValidVideo = fileSizeBytes >= 1024 * 1024;
            }
          } catch {}

          if (!isValidVideo) {
            console.warn(`[DownloadManager] Archivo no válido para ${id}: solo ${fileSizeBytes} bytes.`);
            item.status = 'error';
            this.activeResumables.delete(id);
            if (result?.uri) {
              try {
                await FileSystem.deleteAsync(result.uri, { idempotent: true });
              } catch {}
            }
            this.notify();
            return;
          }

          item.status = 'completed';
          item.progress = 1;
          item.completedAt = Date.now();
          item.downloadedBytes = fileSizeBytes;
          if (result?.uri) item.localUri = result.uri;
          this.activeResumables.delete(id);
          this.notify();
        }
      })
      .catch((err) => {
        console.warn(`[DownloadManager] Error descargando ${id}:`, err);
        const item = this.downloads.get(id);
        if (item && item.status !== 'paused') {
          item.status = 'error';
          this.activeResumables.delete(id);
          this.notify();
        }
      });

    return downloadItem;
  }

  async pauseDownload(id: string) {
    const resumable = this.activeResumables.get(id);
    const item = this.downloads.get(id);
    if (resumable && item) {
      try {
        await resumable.pauseAsync();
        item.status = 'paused';
        this.notify();
      } catch (e) {
        console.warn('[DownloadManager] Error al pausar:', e);
      }
    }
  }

  async resumeDownload(id: string) {
    const resumable = this.activeResumables.get(id);
    const item = this.downloads.get(id);
    if (resumable && item) {
      try {
        item.status = 'downloading';
        this.notify();
        await resumable.resumeAsync();
      } catch (e) {
        console.warn('[DownloadManager] Error al reanudar:', e);
      }
    }
  }

  async deleteDownload(id: string) {
    const item = this.downloads.get(id);
    const resumable = this.activeResumables.get(id);
    if (resumable) {
      try {
        await resumable.pauseAsync();
      } catch {}
      this.activeResumables.delete(id);
    }

    if (item?.localUri) {
      try {
        await FileSystem.deleteAsync(item.localUri, { idempotent: true });
      } catch {}
    }

    this.downloads.delete(id);
    this.notify();
  }

  async getDiskSpace(): Promise<{ freeMB: number; totalMB: number }> {
    try {
      const free = await FileSystem.getFreeDiskStorageAsync();
      const total = await FileSystem.getTotalDiskCapacityAsync();
      return {
        freeMB: Math.round(free / (1024 * 1024)),
        totalMB: Math.round(total / (1024 * 1024)),
      };
    } catch {
      return { freeMB: 0, totalMB: 0 };
    }
  }
}

export const downloadManager = new DownloadManagerService();

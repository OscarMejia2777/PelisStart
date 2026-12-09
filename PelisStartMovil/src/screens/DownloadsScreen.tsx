import { Image } from 'expo-image';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { downloadManager, type DownloadItem } from '../services/downloadManager';
import { colors } from '../theme';

interface Props {
  onPlayOffline: (download: DownloadItem) => void;
  onExploreCatalog: () => void;
}

export function DownloadsScreen({ onPlayOffline, onExploreCatalog }: Props) {
  const [downloads, setDownloads] = useState<DownloadItem[]>([]);
  const [diskSpace, setDiskSpace] = useState<{ freeMB: number; totalMB: number }>({ freeMB: 0, totalMB: 0 });

  useEffect(() => {
    downloadManager.init().then(() => {
      setDownloads(downloadManager.getAll());
    });
    downloadManager.getDiskSpace().then(setDiskSpace);

    const unsub = downloadManager.subscribe((list) => {
      setDownloads(list);
    });
    return () => unsub();
  }, []);

  const totalUsedMB = downloads.reduce((acc, it) => acc + Math.round((it.downloadedBytes || 0) / (1024 * 1024)), 0);

  const formatSize = (bytes: number) => {
    if (!bytes) return '0 MB';
    const mb = bytes / (1024 * 1024);
    if (mb >= 1024) return `${(mb / 1024).toFixed(1)} GB`;
    return `${Math.round(mb)} MB`;
  };

  const completed = downloads.filter((d) => d.status === 'completed');
  const active = downloads.filter((d) => d.status !== 'completed');

  const handleDelete = (item: DownloadItem) => {
    Alert.alert(
      'Eliminar descarga',
      `¿Deseas eliminar "${item.title}" para liberar espacio en tu teléfono?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: () => downloadManager.deleteDownload(item.id),
        },
      ]
    );
  };

  const handleDownloadDemo = async () => {
    const demoMedia = {
      id: 'demo_pelisstart_hd',
      title: 'PelisStart: Corto Navideño HD (Prueba Offline)',
      type: 'movie' as const,
      duration: '10m',
      year: 2024,
      categories: ['Animación'],
      poster: 'https://m.media-amazon.com/images/M/MV5BNTc0YmQxMjEtODI5MC00NjFiLTlkMWUtOGQ5NjFmYWUyZGJhXkEyXkFqcGc@._V1_UX500_.jpg',
      synopsis: 'Video de prueba de alta definición (10 MB) para verificar la reproducción local sin conexión a internet.',
    };
    await downloadManager.startDownload(
      demoMedia,
      'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4'
    );
  };

  return (
    <View style={styles.container}>
      {/* Resumen de espacio en disco */}
      <View style={styles.storageCard}>
        <View style={styles.storageRow}>
          <Text style={styles.storageLabel}>Espacio ocupado por PelisStart:</Text>
          <Text style={styles.storageValue}>{totalUsedMB >= 1024 ? `${(totalUsedMB / 1024).toFixed(2)} GB` : `${totalUsedMB} MB`}</Text>
        </View>
        <View style={styles.storageRow}>
          <Text style={styles.storageLabelMuted}>Disponible en tu teléfono:</Text>
          <Text style={styles.storageValueMuted}>{Math.round(diskSpace.freeMB / 1024)} GB libres</Text>
        </View>
        <Pressable style={styles.demoBtn} onPress={handleDownloadDemo}>
          <Text style={styles.demoBtnText}>🎬 Probar descarga con Video Demo HD (10 MB)</Text>
        </Pressable>
      </View>

      {/* Si no hay descargas */}
      {downloads.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyIcon}>📥</Text>
          <Text style={styles.emptyTitle}>No tienes descargas</Text>
          <Text style={styles.emptySub}>
            Descarga películas y episodios para disfrutarlos en cualquier momento sin conexión a internet ni gastar datos.
          </Text>
          <Pressable style={styles.exploreBtn} onPress={onExploreCatalog}>
            <Text style={styles.exploreBtnText}>Explorar catálogo</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          data={downloads}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => {
            const isDownloading = item.status === 'downloading';
            const isPaused = item.status === 'paused';
            const isDone = item.status === 'completed';

            return (
              <View style={styles.card}>
                {item.poster ? (
                  <Image source={{ uri: item.poster }} style={styles.thumb} contentFit="cover" />
                ) : (
                  <View style={[styles.thumb, styles.thumbFallback]}>
                    <Text style={styles.thumbFallbackText}>🎬</Text>
                  </View>
                )}

                <View style={styles.info}>
                  <Text style={styles.itemTitle} numberOfLines={2}>
                    {item.title}
                  </Text>
                  <Text style={styles.itemMeta}>
                    {isDone ? `Listo para ver · ${formatSize(item.downloadedBytes)}` : `${Math.round(item.progress * 100)}% de ${formatSize(item.totalBytes)}`}
                  </Text>

                  {/* Barra de progreso para descargas activas */}
                  {!isDone ? (
                    <View style={styles.progressWrap}>
                      <View style={[styles.progressTrack, { width: `${Math.round(item.progress * 100)}%` }]} />
                    </View>
                  ) : null}

                  {/* Acciones */}
                  <View style={styles.actionsRow}>
                    {isDone ? (
                      <Pressable style={styles.playBtn} onPress={() => onPlayOffline(item)}>
                        <Text style={styles.playBtnText}>▶ Ver Offline</Text>
                      </Pressable>
                    ) : isDownloading ? (
                      <Pressable style={styles.actionSmallBtn} onPress={() => downloadManager.pauseDownload(item.id)}>
                        <Text style={styles.actionSmallBtnText}>⏸ Pausar</Text>
                      </Pressable>
                    ) : isPaused ? (
                      <Pressable style={styles.actionSmallBtn} onPress={() => downloadManager.resumeDownload(item.id)}>
                        <Text style={styles.actionSmallBtnText}>▶ Reanudar</Text>
                      </Pressable>
                    ) : null}

                    <Pressable
                      style={styles.deleteBtn}
                      onPress={() => handleDelete(item)}
                      hitSlop={8}
                    >
                      <Text style={styles.deleteBtnText}>🗑️</Text>
                    </Pressable>
                  </View>
                </View>
              </View>
            );
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  storageCard: {
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    padding: 12,
    marginBottom: 16,
    gap: 4,
  },
  storageRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  storageLabel: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '700',
  },
  storageValue: {
    color: '#38bdf8',
    fontSize: 13,
    fontWeight: '800',
  },
  storageLabelMuted: {
    color: colors.textMuted,
    fontSize: 12,
  },
  storageValueMuted: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '600',
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingTop: 60,
  },
  emptyIcon: {
    fontSize: 54,
    marginBottom: 16,
  },
  emptyTitle: {
    color: '#fff',
    fontSize: 20,
    fontWeight: '800',
    marginBottom: 8,
  },
  emptySub: {
    color: colors.textMuted,
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 24,
  },
  exploreBtn: {
    backgroundColor: colors.accent,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 10,
  },
  exploreBtnText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '800',
  },
  demoBtn: {
    marginTop: 8,
    backgroundColor: 'rgba(34, 197, 94, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(34, 197, 94, 0.4)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
  },
  demoBtnText: {
    color: '#86efac',
    fontSize: 12,
    fontWeight: '800',
  },
  list: {
    paddingBottom: 40,
    gap: 12,
  },
  card: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 10,
    gap: 12,
    alignItems: 'center',
  },
  thumb: {
    width: 70,
    height: 100,
    borderRadius: 8,
    backgroundColor: colors.surfaceAlt,
  },
  thumbFallback: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbFallbackText: {
    fontSize: 24,
  },
  info: {
    flex: 1,
    justifyContent: 'center',
  },
  itemTitle: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '800',
    marginBottom: 4,
  },
  itemMeta: {
    color: colors.textMuted,
    fontSize: 12,
    marginBottom: 8,
  },
  progressWrap: {
    height: 5,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 3,
    overflow: 'hidden',
    marginBottom: 10,
  },
  progressTrack: {
    height: '100%',
    backgroundColor: '#38bdf8',
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  playBtn: {
    backgroundColor: '#22c55e',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 8,
  },
  playBtnText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '800',
  },
  actionSmallBtn: {
    backgroundColor: 'rgba(255,255,255,0.1)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  actionSmallBtnText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '700',
  },
  deleteBtn: {
    padding: 6,
    marginLeft: 'auto',
  },
  deleteBtnText: {
    fontSize: 18,
  },
});

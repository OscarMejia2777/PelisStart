import { Image } from 'expo-image';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { CardSnowCap } from './ChristmasDecorations';
import { downloadManager } from '../services/downloadManager';
import { colors } from '../theme';
import type { MediaItem, ProgressEntry } from '../types';
import { formatSeconds, getItemSourcesLabel } from '../utils';

interface Props {
  item: MediaItem;
  width: number;
  rankIdx?: number | null;
  isFav: boolean;
  progress?: ProgressEntry;
  onPress: (item: MediaItem) => void;
  onFav: (item: MediaItem) => void;
}

export const MediaCard = React.memo(function MediaCard({ item, width, rankIdx, isFav, progress, onPress, onFav }: Props) {
  const isSeries = item.type === 'serial';
  const sourceLabel = getItemSourcesLabel(item);
  const sourceClass =
    sourceLabel.includes('TMDB') ? 'tmdb' : sourceLabel === 'Catálogo' ? 'local' : 'other';
  const hasRank = Number.isInteger(rankIdx) && (rankIdx as number) > 0;
  const playsCount = Number(item.totalPlays) || 0;
  const isDownloaded = downloadManager.isMediaDownloaded(item.id);
  const savedTime = progress && progress.time > 15 ? progress.time : 0;
  const metaRight = savedTime
    ? `⏱ ${formatSeconds(savedTime)}`
    : item.duration || (isSeries ? 'Serie' : 'Película');
  const progressPct =
    savedTime && progress && progress.duration > 0
      ? Math.min(100, (savedTime / progress.duration) * 100)
      : 0;

  return (
    <Pressable
      style={({ pressed }) => [styles.card, { width, opacity: pressed ? 0.85 : 1 }]}
      onPress={() => onPress(item)}
    >
      <View style={styles.posterBox}>
        <CardSnowCap />
        {item.poster ? (
          <Image source={{ uri: String(item.poster) }} style={styles.poster} contentFit="cover" transition={150} />
        ) : (
          <View style={[styles.poster, styles.posterFallback]}>
            <Text style={styles.posterFallbackText} numberOfLines={3}>
              {item.title}
            </Text>
          </View>
        )}
        {hasRank ? (
          <View style={styles.rankPill}>
            <Text style={styles.rankText}>#{rankIdx}</Text>
          </View>
        ) : null}
        <View style={styles.badges}>
          <View style={[styles.badge, isSeries && styles.badgeSeries]}>
            <Text style={styles.badgeText}>{isSeries ? 'Serie' : 'Película'}</Text>
          </View>
          {item.rating ? (
            <View style={styles.badgeRating}>
              <Text style={styles.badgeText}>★ {item.rating}</Text>
            </View>
          ) : null}
          {isDownloaded ? (
            <View style={styles.badgeDownloaded}>
              <Text style={styles.badgeDownloadedText}>⚡ Offline</Text>
            </View>
          ) : null}
        </View>
        {playsCount > 0 && hasRank ? (
          <View style={styles.playsPill}>
            <Text style={styles.playsText}>🔥 {playsCount} {playsCount === 1 ? 'vista' : 'vistas'}</Text>
          </View>
        ) : null}
        <View
          style={[
            styles.sourceBadge,
            sourceClass === 'tmdb' && styles.sourceTmdb,
            sourceClass === 'local' && styles.sourceLocal,
          ]}
        >
          <Text style={styles.sourceText} numberOfLines={1}>
            {sourceLabel}
          </Text>
        </View>
        <Pressable
          style={[styles.favBtn, isFav && styles.favBtnActive]}
          onPress={(e) => {
            e.stopPropagation?.();
            onFav(item);
          }}
          hitSlop={8}
        >
          <Text style={styles.favIcon}>{isFav ? '♥' : '🤍'}</Text>
        </Pressable>
        <View style={styles.playOverlay} pointerEvents="none">
          <View style={styles.playCircle}>
            <Text style={styles.playIcon}>▶</Text>
          </View>
        </View>
        {progressPct > 0 ? (
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${progressPct}%` }]} />
          </View>
        ) : null}
      </View>
      <View style={styles.body}>
        <Text style={styles.title} numberOfLines={2}>
          {item.title}
        </Text>
        <View style={styles.metaRow}>
          <Text style={styles.metaText}>{item.year || '—'}</Text>
          <Text style={styles.metaText}>{metaRight}</Text>
        </View>
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  card: { marginBottom: 12, marginTop: 6 },
  posterBox: {
    aspectRatio: 2 / 3,
    borderRadius: 12,
    overflow: 'visible',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.glassBorder,
  },
  poster: { width: '100%', height: '100%', borderRadius: 11 },
  posterFallback: { alignItems: 'center', justifyContent: 'center', padding: 10 },
  posterFallbackText: { color: colors.textMuted, fontSize: 12, textAlign: 'center', fontWeight: '600' },
  rankPill: {
    position: 'absolute',
    top: 6,
    left: 6,
    backgroundColor: 'rgba(0,0,0,0.72)',
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  rankText: { color: colors.gold, fontSize: 12, fontWeight: '800' },
  badges: { position: 'absolute', top: 6, left: 34, flexDirection: 'row', gap: 4 },
  badge: {
    backgroundColor: 'rgba(229,9,20,0.9)',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  badgeSeries: { backgroundColor: 'rgba(22,163,74,0.9)' },
  badgeRating: { backgroundColor: 'rgba(0,0,0,0.65)', borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
  badgeDownloaded: { backgroundColor: '#16a34a', borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
  badgeDownloadedText: { color: '#ffffff', fontSize: 10, fontWeight: '800' },
  badgeText: { color: '#fff', fontSize: 10, fontWeight: '700' },
  playsPill: {
    position: 'absolute',
    bottom: 26,
    left: 6,
    backgroundColor: 'rgba(0,0,0,0.72)',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  playsText: { color: '#fdba74', fontSize: 10, fontWeight: '700' },
  sourceBadge: {
    position: 'absolute',
    bottom: 6,
    left: 6,
    backgroundColor: 'rgba(0,0,0,0.6)',
    borderRadius: 5,
    paddingHorizontal: 5,
    paddingVertical: 1,
    maxWidth: '70%',
  },
  sourceTmdb: { backgroundColor: 'rgba(1,120,171,0.85)' },
  sourceLocal: { backgroundColor: 'rgba(22,163,74,0.85)' },
  sourceText: { color: '#e2e8f0', fontSize: 9, fontWeight: '600' },
  favBtn: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  favBtnActive: { backgroundColor: 'rgba(229,9,20,0.85)' },
  favIcon: { fontSize: 15 },
  playOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.25)',
  },
  playCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(229,9,20,0.9)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  playIcon: { color: '#fff', fontSize: 16, marginLeft: 2 },
  progressTrack: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 4,
    backgroundColor: 'rgba(255,255,255,0.25)',
  },
  progressFill: { height: '100%', backgroundColor: colors.accent },
  body: { paddingTop: 8 },
  title: { color: colors.text, fontSize: 13, fontWeight: '700', lineHeight: 17 },
  metaRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 3 },
  metaText: { color: colors.textMuted, fontSize: 11 },
});

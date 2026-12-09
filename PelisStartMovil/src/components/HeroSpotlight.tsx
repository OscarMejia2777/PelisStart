import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useRef } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { ButtonSnowCap } from './ChristmasDecorations';
import { useApp } from '../state/store';
import { colors } from '../theme';
import type { MediaItem } from '../types';

export function HeroSpotlight() {
  const { heroItems, state, set, openPlayer, toggleFavorite } = useApp();
  const { height } = useWindowDimensions();
  const heroHeight = Math.min(470, Math.max(360, height * 0.52));
  const index = state.heroIndex % Math.max(1, heroItems.length);
  const item: MediaItem | undefined = heroItems[index];
  const stateRef = useRef(state);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    const timer = setInterval(() => {
      const s = stateRef.current;
      if (s.modal.item) return;
      const count = heroItems.length || 1;
      set({ heroIndex: ((s.heroIndex % count) + 1) % count });
    }, 7500);
    return () => clearInterval(timer);
  }, [heroItems.length, set]);

  if (!item) return null;

  const bg = item.backdrop || item.poster;
  const isFav = state.favorites.has(item.id);
  const isSeries = item.type === 'serial';

  return (
    <View style={[styles.hero, { height: heroHeight }]}>
      {bg ? (
        <Image source={{ uri: String(bg) }} style={StyleSheet.absoluteFill} contentFit="cover" transition={300} />
      ) : null}
      <LinearGradient
        colors={['rgba(11,15,26,0.25)', 'rgba(11,15,26,0.55)', colors.bg]}
        style={StyleSheet.absoluteFill}
      />
      <View style={styles.content}>
        <View style={styles.metaTop}>
          <View style={styles.pillAccent}>
            <Text style={styles.pillAccentText}>Destacado</Text>
          </View>
          <View style={styles.pill}>
            <Text style={styles.pillText}>{isSeries ? 'Serie' : 'Película'}</Text>
          </View>
          <View style={styles.pill}>
            <Text style={styles.pillText}>Latino · Castellano · Sub</Text>
          </View>
        </View>
        <Text style={styles.title} numberOfLines={3}>
          {item.title}
        </Text>
        <View style={styles.stats}>
          <Text style={styles.statRating}>★ {item.rating || 'Destacado'}</Text>
          <Text style={styles.statDot}>•</Text>
          <Text style={styles.stat}>{item.year || ''}</Text>
          <Text style={styles.statDot}>•</Text>
          <Text style={styles.stat}>{item.duration || ''}</Text>
          <Text style={styles.statDot}>•</Text>
          <Text style={[styles.stat, { flexShrink: 1 }]} numberOfLines={1}>
            {(item.categories || []).filter((c) => c !== 'Tendencias').join(' · ')}
          </Text>
        </View>
        <Text style={styles.synopsis} numberOfLines={4}>
          {item.synopsis || ''}
        </Text>
        <View style={styles.actions}>
          <Pressable style={styles.btnPlay} onPress={() => openPlayer(item)}>
            <ButtonSnowCap />
            <Text style={styles.btnPlayIcon}>▶</Text>
            <Text style={styles.btnPlayText}>Reproducir ahora</Text>
          </Pressable>
          <Pressable
            style={[styles.btnGlass, isFav && styles.btnGlassActive]}
            onPress={() => toggleFavorite(item.id, item)}
          >
            <ButtonSnowCap />
            <Text style={styles.btnGlassText}>{isFav ? '♥ En Mi Lista' : '🤍 Mi Lista'}</Text>
          </Pressable>
        </View>
        <View style={styles.dots}>
          {heroItems.map((_, idx) => (
            <Pressable
              key={idx}
              onPress={() => set({ heroIndex: idx })}
              style={[styles.dot, idx === index && styles.dotActive]}
            />
          ))}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { justifyContent: 'flex-end' },
  content: { paddingHorizontal: 20, paddingBottom: 28, gap: 10 },
  metaTop: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  pill: {
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
  },
  pillAccent: {
    backgroundColor: colors.accent,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  pillText: { color: '#fff', fontSize: 11, fontWeight: '600' },
  pillAccentText: { color: '#fff', fontSize: 11, fontWeight: '800' },
  title: {
    color: '#fff',
    fontSize: 30,
    fontWeight: '900',
    lineHeight: 34,
    textShadowColor: 'rgba(0,0,0,0.6)',
    textShadowRadius: 8,
  },
  stats: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  statRating: { color: colors.gold, fontSize: 14, fontWeight: '800' },
  stat: { color: '#e2e8f0', fontSize: 13, fontWeight: '600' },
  statDot: { color: '#94a3b8' },
  synopsis: { color: '#cbd5e1', fontSize: 14, lineHeight: 20 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 4 },
  btnPlay: {
    position: 'relative',
    overflow: 'visible',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.accent,
    borderRadius: 10,
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  btnPlayIcon: { color: '#fff', fontSize: 14 },
  btnPlayText: { color: '#fff', fontSize: 15, fontWeight: '800' },
  btnGlass: {
    position: 'relative',
    overflow: 'visible',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 10,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  btnGlassActive: { backgroundColor: 'rgba(229,9,20,0.35)', borderColor: colors.accent },
  btnGlassText: { color: '#fff', fontSize: 14, fontWeight: '700' },
  dots: { flexDirection: 'row', gap: 6, marginTop: 6 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.35)' },
  dotActive: { backgroundColor: '#fff', width: 22 },
});

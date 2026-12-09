import { Image } from 'expo-image';
import React from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ADVENT_CALENDAR } from '../data/catalog';
import { getAdventStatus, useApp } from '../state/store';
import { colors } from '../theme';

export function AdventModal() {
  const { state, closeAdvent, resetAdvent, openAdventDay } = useApp();
  const insets = useSafeAreaInsets();
  const { isDecember, todayDate, unlockedUpTo, daysUntilDec1 } = getAdventStatus();
  const openedCount = state.openedAdventDays.size;

  let subtitle = '';
  if (!isDecember) {
    subtitle = `🔒 Cada película se desbloquea en su día de diciembre (del 1 al 24). Faltan ${daysUntilDec1} ${daysUntilDec1 === 1 ? 'día' : 'días'} para abrir el Día 1.`;
  } else if (todayDate <= 24) {
    subtitle = `🎄 Hoy es ${todayDate} de diciembre: ya puedes abrir hasta el Día ${unlockedUpTo}. Las demás casillas se desbloquean en su fecha.`;
  } else {
    subtitle = '🎄 ¡Feliz Navidad! Todas las casillas del Calendario de Adviento ya están desbloqueadas.';
  }

  return (
    <Modal visible={state.adventOpen} animationType="slide" onRequestClose={closeAdvent} statusBarTranslucent>
      <View style={[styles.root, { paddingTop: insets.top }]}>
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Text style={styles.title}>🎄 Calendario de Adviento</Text>
            <View style={styles.progressPill}>
              <Text style={styles.progressText}>
                {openedCount} / {ADVENT_CALENDAR.length} abiertas
              </Text>
            </View>
          </View>
          <View style={styles.headerBtns}>
            <Pressable style={styles.resetBtn} onPress={resetAdvent}>
              <Text style={styles.resetText}>Envolver</Text>
            </Pressable>
            <Pressable style={styles.closeBtn} onPress={closeAdvent} hitSlop={8}>
              <Text style={styles.closeText}>✕</Text>
            </Pressable>
          </View>
        </View>

        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 24 }}>
          <Text style={styles.subtitle}>{subtitle}</Text>
          <View style={styles.grid}>
            {ADVENT_CALENDAR.map((entry) => {
              const isLocked = entry.day > unlockedUpTo;
              const isToday = isDecember && entry.day === todayDate;
              const isOpened = !isLocked && state.openedAdventDays.has(entry.day);
              const watched = Boolean(
                state.progress[entry.id]?.time > 15 || state.history.some((h) => h.id === entry.id)
              );

              if (isLocked) {
                return (
                  <View key={entry.day} style={[styles.door, styles.doorLocked]}>
                    <Text style={styles.doorNum}>{entry.day}</Text>
                    <Text style={styles.doorLabel}>Diciembre</Text>
                    <Text style={styles.doorHint}>🔒 {entry.day} Dic</Text>
                  </View>
                );
              }

              if (!isOpened) {
                return (
                  <Pressable
                    key={entry.day}
                    style={[styles.door, styles.doorWrapped, isToday && styles.doorToday]}
                    onPress={() => openAdventDay(entry.day)}
                  >
                    {isToday ? (
                      <View style={styles.todayBadge}>
                        <Text style={styles.todayBadgeText}>¡Hoy!</Text>
                      </View>
                    ) : null}
                    <Text style={styles.doorNum}>{entry.day}</Text>
                    <Text style={styles.doorLabel}>Diciembre</Text>
                    <Text style={styles.doorHint}>🎁 Toca para abrir</Text>
                  </Pressable>
                );
              }

              return (
                <Pressable
                  key={entry.day}
                  style={[styles.door, styles.doorOpened, isToday && styles.doorToday]}
                  onPress={() => openAdventDay(entry.day)}
                >
                  {entry.poster ? (
                    <Image source={{ uri: entry.poster }} style={styles.doorPoster} contentFit="cover" transition={120} />
                  ) : null}
                  <View style={styles.doorPill}>
                    <Text style={styles.doorPillText}>Día {entry.day}</Text>
                  </View>
                  {watched ? (
                    <View style={styles.watchedPill}>
                      <Text style={styles.watchedText}>✓ Vista</Text>
                    </View>
                  ) : null}
                  <View style={styles.playOverlay} pointerEvents="none">
                    <Text style={styles.playOverlayText}>▶ Ver ahora</Text>
                  </View>
                  <Text style={styles.doorTitle} numberOfLines={2}>
                    {entry.title}
                  </Text>
                  <Text style={styles.doorMeta}>
                    {entry.year} • ★ {entry.rating}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </ScrollView>
      </View>
    </Modal>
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
  title: { color: colors.text, fontSize: 20, fontWeight: '800' },
  progressPill: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(22,163,74,0.15)',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: 'rgba(34,197,94,0.4)',
  },
  progressText: { color: '#86efac', fontSize: 11, fontWeight: '800' },
  headerBtns: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  resetBtn: {
    backgroundColor: colors.surface,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: colors.border,
  },
  resetText: { color: colors.text, fontSize: 12, fontWeight: '700' },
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
  closeText: { color: colors.text, fontSize: 16, fontWeight: '800' },
  subtitle: { color: colors.textMuted, fontSize: 13, lineHeight: 19, marginBottom: 16 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  door: {
    width: '23.5%',
    aspectRatio: 0.72,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 6,
    borderWidth: 1,
    overflow: 'hidden',
  },
  doorLocked: { backgroundColor: colors.surface, borderColor: colors.border, opacity: 0.75 },
  doorWrapped: {
    backgroundColor: '#14532d',
    borderColor: 'rgba(250,204,21,0.45)',
  },
  doorToday: { borderColor: colors.gold, borderWidth: 2 },
  doorOpened: { backgroundColor: colors.surfaceAlt, borderColor: colors.border, alignItems: 'stretch', justifyContent: 'flex-start' },
  doorNum: { color: '#fff', fontSize: 26, fontWeight: '900' },
  doorLabel: { color: '#cbd5e1', fontSize: 10, fontWeight: '700', marginTop: 2 },
  doorHint: { color: '#fbbf24', fontSize: 9, fontWeight: '700', marginTop: 8, textAlign: 'center' },
  todayBadge: {
    position: 'absolute',
    top: 4,
    right: 4,
    backgroundColor: colors.gold,
    borderRadius: 6,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  todayBadgeText: { color: '#1c1917', fontSize: 8, fontWeight: '900' },
  doorPoster: { width: '100%', height: '62%', borderRadius: 8 },
  doorPill: {
    position: 'absolute',
    top: 6,
    left: 6,
    backgroundColor: 'rgba(0,0,0,0.75)',
    borderRadius: 5,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  doorPillText: { color: '#fff', fontSize: 9, fontWeight: '800' },
  watchedPill: {
    position: 'absolute',
    top: 6,
    right: 6,
    backgroundColor: 'rgba(22,163,74,0.9)',
    borderRadius: 5,
    paddingHorizontal: 5,
    paddingVertical: 2,
  },
  watchedText: { color: '#fff', fontSize: 8, fontWeight: '800' },
  playOverlay: {
    position: 'absolute',
    bottom: 46,
    alignSelf: 'center',
    backgroundColor: 'rgba(229,9,20,0.9)',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  playOverlayText: { color: '#fff', fontSize: 9, fontWeight: '800' },
  doorTitle: { color: colors.text, fontSize: 10, fontWeight: '700', marginTop: 6, textAlign: 'center' },
  doorMeta: { color: colors.textMuted, fontSize: 9, textAlign: 'center', marginTop: 2 },
});

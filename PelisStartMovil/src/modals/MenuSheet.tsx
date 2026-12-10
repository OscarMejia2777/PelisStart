import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  BackHandler,
  Easing,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ChristmasGarland } from '../components/ChristmasGarland';
import { CATEGORIES } from '../data/catalog';
import { useApp } from '../state/store';
import { colors } from '../theme';
import type { Section } from '../types';

const MENU_SECTIONS: { id: Section; label: string; icon: string }[] = [
  { id: 'all', label: 'Inicio', icon: '🏠' },
  { id: 'movie', label: 'Películas', icon: '🎬' },
  { id: 'serial', label: 'Series', icon: '🍿' },
  { id: 'discover', label: 'Explorar', icon: '✨' },
  { id: 'favorites', label: 'Mi Lista', icon: '♥' },
  { id: 'downloads', label: 'Descargas', icon: '📥' },
];

const CATEGORY_EMOJIS: Record<string, string> = {
  Navidad: '🎄',
  Todas: '⭐',
  Acción: '💥',
  Animación: '🎨',
  Aventura: '🧭',
  Bélica: '⚔️',
  'Ciencia ficción': '🚀',
  Comedia: '😂',
  Crimen: '🕵️',
  Documental: '📹',
  Drama: '🎭',
  Familiar: '👨‍👩‍👧‍👦',
  Fantasía: '🧙',
  Historia: '📜',
  Misterio: '🔍',
  Música: '🎵',
  Romance: '💖',
  Suspense: '⚡',
  Terror: '👻',
  Western: '🤠',
};

export const MenuSheet = React.memo(function MenuSheet({
  visible,
  onClose,
  onOpenApi,
}: {
  visible: boolean;
  onClose: () => void;
  onOpenApi: () => void;
}) {
  const { state, set, findItemById } = useApp();
  const insets = useSafeAreaInsets();
  const [isRendered, setIsRendered] = useState(visible);
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      setIsRendered(true);
      Animated.timing(anim, {
        toValue: 1,
        duration: 190,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
    } else {
      Animated.timing(anim, {
        toValue: 0,
        duration: 160,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (finished) {
          setIsRendered(false);
        }
      });
    }
  }, [visible, anim]);

  useEffect(() => {
    if (!visible) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => sub.remove();
  }, [visible, onClose]);

  if (!isRendered && !visible) return null;

  const pickExploreCategory = () => {
    const validIds = new Set(CATEGORIES.map((c) => c.id));
    const weights = new Map<string, number>();
    const add = (cats: string[] | undefined, w: number) => {
      for (const c of cats || []) {
        if (c === 'Todas' || c === 'Tendencias' || !validIds.has(c)) continue;
        weights.set(c, (weights.get(c) || 0) + w);
      }
    };
    state.history.forEach((h) => add(h.categories, 2));
    for (const id of state.favorites) {
      const item = findItemById(id);
      if (item) add(item.categories, 1);
    }
    const pool: [string, number][] = weights.size
      ? Array.from(weights.entries())
      : CATEGORIES.filter((c) => c.id !== 'Todas' && c.id !== 'Tendencias').map((c) => [c.id, 1]);
    const total = pool.reduce((s, [, w]) => s + w, 0);
    let roll = Math.random() * total;
    for (const [cat, w] of pool) {
      roll -= w;
      if (roll <= 0) return cat;
    }
    return pool[pool.length - 1][0];
  };

  const selectSection = (section: Section) => {
    if (section === 'discover') {
      set({
        section,
        category: pickExploreCategory(),
        page: 1 + Math.floor(Math.random() * 10),
      });
    } else {
      set({ section, page: 1 });
    }
    onClose();
  };

  const selectCategory = (category: string) => {
    set({ category, page: 1 });
    onClose();
  };

  const translateY = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [500, 0],
  });

  const backdropOpacity = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 1],
  });

  return (
    <View style={styles.container} pointerEvents={visible ? 'auto' : 'none'}>
      <Animated.View style={[styles.backdrop, { opacity: backdropOpacity }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
      </Animated.View>
      <Animated.View
        style={[
          styles.sheet,
          {
            paddingBottom: insets.bottom + 16,
            transform: [{ translateY }],
          },
        ]}
      >
        <View style={styles.handle} />
        
        {/* Guirnalda navideña interactiva */}
        <ChristmasGarland count={9} />

        {/* Encabezado Navideño */}
        <View style={styles.sheetHeader}>
          <View style={styles.titleRow}>
            <Text style={styles.sheetTitle}>🎄 PelisStart Navideño</Text>
            <View style={styles.badgePill}>
              <Text style={styles.badgePillText}>❄️ Categorías</Text>
            </View>
          </View>
          <Text style={styles.sheetSub}>Explora secciones y películas festivas</Text>
        </View>

        {/* Secciones */}
        <Text style={styles.label}>Secciones</Text>
        <View style={styles.sections}>
          {MENU_SECTIONS.map((s) => (
            <Pressable
              key={s.id}
              style={({ pressed }) => [
                styles.sectionPill,
                state.section === s.id && styles.sectionPillActive,
                pressed && { opacity: 0.8 },
              ]}
              onPress={() => selectSection(s.id)}
            >
              <Text style={styles.sectionIcon}>{s.icon}</Text>
              <Text
                style={[styles.sectionText, state.section === s.id && styles.sectionTextActive]}
              >
                {s.label}
              </Text>
            </Pressable>
          ))}
        </View>

        {/* Categorías */}
        <Text style={styles.label}>Categorías & Géneros</Text>
        <ScrollView style={styles.catScroll} showsVerticalScrollIndicator={false}>
          <View style={styles.catGrid}>
            {CATEGORIES.map((cat) => {
              const active = cat.id === state.category;
              const emoji = CATEGORY_EMOJIS[cat.id] || '🎬';
              return (
                <Pressable
                  key={cat.id}
                  style={({ pressed }) => [
                    styles.catPill,
                    active && styles.catPillActive,
                    cat.id === 'Navidad' && styles.navidadPill,
                    pressed && { opacity: 0.8 },
                  ]}
                  onPress={() => selectCategory(cat.id)}
                >
                  <Text style={styles.catEmoji}>{emoji}</Text>
                  <Text style={[styles.catText, active && styles.catTextActive]}>
                    {cat.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </ScrollView>

        <Pressable
          style={({ pressed }) => [styles.apiRow, pressed && { opacity: 0.8 }]}
          onPress={() => {
            onClose();
            onOpenApi();
          }}
        >
          <Text style={styles.apiText}>🔌 APIs conectadas</Text>
          <Text style={styles.apiChevron}>›</Text>
        </Pressable>
      </Animated.View>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 60,
    justifyContent: 'flex-end',
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.65)',
  },
  sheet: {
    backgroundColor: colors.bgElevated,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    paddingHorizontal: 16,
    paddingTop: 8,
    maxHeight: '85%',
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.border,
    marginBottom: 8,
  },
  sheetHeader: {
    marginBottom: 10,
    marginTop: 4,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.06)',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sheetTitle: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '800',
  },
  badgePill: {
    backgroundColor: 'rgba(22, 101, 52, 0.45)',
    borderWidth: 1,
    borderColor: 'rgba(34, 197, 94, 0.4)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  badgePillText: {
    color: '#86efac',
    fontSize: 10,
    fontWeight: '800',
  },
  sheetSub: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
  },
  label: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: '800',
    textTransform: 'uppercase',
    marginBottom: 8,
    marginTop: 6,
    letterSpacing: 0.5,
  },
  sections: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  sectionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.surface,
    borderRadius: 999,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: colors.border,
  },
  sectionPillActive: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  sectionIcon: {
    fontSize: 13,
  },
  sectionText: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '700',
  },
  sectionTextActive: {
    color: '#fff',
  },
  catScroll: {
    flexGrow: 0,
    maxHeight: 220,
  },
  catGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
    paddingBottom: 8,
  },
  catPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.surface,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: colors.border,
  },
  navidadPill: {
    borderColor: '#22c55e',
    backgroundColor: 'rgba(22, 101, 52, 0.25)',
  },
  catPillActive: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  catEmoji: {
    fontSize: 12,
  },
  catText: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '700',
  },
  catTextActive: {
    color: '#fff',
  },
  apiRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginTop: 8,
    marginBottom: 4,
  },
  apiText: { color: colors.text, fontSize: 13, fontWeight: '700' },
  apiChevron: { color: colors.textMuted, fontSize: 18 },
});

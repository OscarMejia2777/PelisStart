import React from 'react';
import { FlatList, Pressable, StyleSheet, Text } from 'react-native';

import { CategorySnowCap } from './ChristmasDecorations';
import { CATEGORIES } from '../data/catalog';
import { colors } from '../theme';

interface Props {
  value: string;
  onChange: (category: string) => void;
}

export function CategoryPills({ value, onChange }: Props) {
  return (
    <FlatList
      horizontal
      data={CATEGORIES}
      keyExtractor={(c) => c.id}
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
      nestedScrollEnabled={true}
      renderItem={({ item }) => {
        const active = item.id === value;
        const prefix = item.id === 'Navidad' ? '🎄 ' : '';
        return (
          <Pressable
            style={[styles.pill, active && styles.pillActive]}
            onPress={() => onChange(item.id)}
          >
            {active ? <CategorySnowCap /> : null}
            <Text style={[styles.pillText, active && styles.pillTextActive]}>
              {prefix}
              {item.label}
            </Text>
          </Pressable>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  row: { paddingHorizontal: 16, gap: 8, paddingVertical: 8 },
  pill: {
    position: 'relative',
    overflow: 'visible',
    backgroundColor: colors.surface,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: colors.border,
  },
  pillActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  pillText: { color: colors.textMuted, fontSize: 12, fontWeight: '700' },
  pillTextActive: { color: '#fff' },
});

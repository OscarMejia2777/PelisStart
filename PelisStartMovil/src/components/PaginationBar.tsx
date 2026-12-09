import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors } from '../theme';

interface PageItem {
  key: string;
  label: string;
  page: number | null; // null = ellipsis
  active?: boolean;
  disabled?: boolean;
}

export function buildPageItems(current: number, total: number): PageItem[] {
  const pages: (number | '...')[] = [];
  if (total <= 9) {
    for (let i = 1; i <= total; i++) pages.push(i);
  } else {
    pages.push(1);
    if (current > 4) pages.push('...');
    const start = Math.max(2, current - 2);
    const end = Math.min(total - 1, current + 2);
    for (let i = start; i <= end; i++) pages.push(i);
    if (current < total - 3) pages.push('...');
    pages.push(total);
  }
  return pages.map((p, i) =>
    p === '...'
      ? { key: `e${i}`, label: '…', page: null }
      : { key: `p${p}`, label: String(p), page: p, active: p === current }
  );
}

interface Props {
  current: number;
  total: number;
  onPage: (page: number) => void;
}

export function PaginationBar({ current, total, onPage }: Props) {
  if (!total || total <= 1) return null;
  const items = buildPageItems(current, total);
  return (
    <View style={styles.bar}>
      <Pressable
        style={[styles.btn, current <= 1 && styles.btnDisabled]}
        disabled={current <= 1}
        onPress={() => onPage(current - 1)}
      >
        <Text style={styles.btnText}>‹ Anterior</Text>
      </Pressable>
      <View style={styles.numbers}>
        {items.map((it) =>
          it.page === null ? (
            <Text key={it.key} style={styles.ellipsis}>
              …
            </Text>
          ) : (
            <Pressable
              key={it.key}
              style={[styles.pageBtn, it.active && styles.pageBtnActive]}
              onPress={() => it.page !== null && onPage(it.page)}
            >
              <Text style={[styles.pageBtnText, it.active && styles.pageBtnTextActive]}>{it.label}</Text>
            </Pressable>
          )
        )}
      </View>
      <Pressable
        style={[styles.btn, current >= total && styles.btnDisabled]}
        disabled={current >= total}
        onPress={() => onPage(current + 1)}
      >
        <Text style={styles.btnText}>Siguiente ›</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    paddingHorizontal: 8,
    flexWrap: 'wrap',
  },
  btn: {
    backgroundColor: colors.surface,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: colors.border,
  },
  btnDisabled: { opacity: 0.4 },
  btnText: { color: colors.text, fontSize: 12, fontWeight: '700' },
  numbers: { flexDirection: 'row', gap: 4, flexWrap: 'wrap', justifyContent: 'center' },
  pageBtn: {
    minWidth: 34,
    height: 34,
    borderRadius: 8,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  pageBtnActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  pageBtnText: { color: colors.textMuted, fontSize: 12, fontWeight: '700' },
  pageBtnTextActive: { color: '#fff' },
  ellipsis: { color: colors.textMuted, paddingHorizontal: 4, fontSize: 14 },
});

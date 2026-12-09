import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { colors } from '../theme';

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string; hidden?: boolean }[];
  value: T;
  onChange: (v: T) => void;
}) {
  const visible = options.filter((o) => !o.hidden);
  return (
    <View style={styles.seg}>
      {visible.map((o) => (
        <Pressable
          key={o.value}
          style={[styles.segBtn, value === o.value && styles.segBtnActive]}
          onPress={() => onChange(o.value)}
        >
          <Text style={[styles.segText, value === o.value && styles.segTextActive]}>{o.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export function EmptyState({ title, message }: { title: string; message?: string }) {
  return (
    <View style={emptyStyles.wrap}>
      <Text style={emptyStyles.title}>{title}</Text>
      {message ? <Text style={emptyStyles.msg}>{message}</Text> : null}
    </View>
  );
}

export function LoadingState({ message }: { message: string }) {
  return (
    <View style={emptyStyles.wrap}>
      <ActivityIndicator color={colors.accent} size="large" />
      <Text style={emptyStyles.msg}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  seg: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: 10,
    padding: 3,
    borderWidth: 1,
    borderColor: colors.border,
    alignSelf: 'flex-start',
  },
  segBtn: { borderRadius: 8, paddingHorizontal: 12, paddingVertical: 7 },
  segBtnActive: { backgroundColor: colors.accent },
  segText: { color: colors.textMuted, fontSize: 12, fontWeight: '700' },
  segTextActive: { color: '#fff' },
});

const emptyStyles = StyleSheet.create({
  wrap: { alignItems: 'center', paddingVertical: 48, paddingHorizontal: 24, gap: 10 },
  title: { color: colors.text, fontSize: 17, fontWeight: '800', textAlign: 'center' },
  msg: { color: colors.textMuted, fontSize: 13, textAlign: 'center', lineHeight: 19 },
});

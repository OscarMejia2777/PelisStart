import React, { useEffect } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useApp } from '../state/store';
import { colors } from '../theme';

export function ApiModal() {
  const { state, closeApiModal, loadApiConfig } = useApp();
  const insets = useSafeAreaInsets();
  const cfg = state.apiStatus;

  useEffect(() => {
    if (state.apiModalOpen) void loadApiConfig();
  }, [state.apiModalOpen, loadApiConfig]);

  const badge = (configured: boolean | undefined, masked?: string) =>
    configured ? `Conectada${masked ? ` (${masked})` : ''}` : 'Opcional';

  const rows = [
    { name: 'TMDB', desc: 'Títulos, sinopsis y metadatos en español latino', ok: cfg?.tmdb?.configured, masked: cfg?.tmdb?.masked },
    { name: 'OMDb', desc: 'Puntuaciones IMDb / Rotten Tomatoes', ok: cfg?.omdb?.configured, masked: cfg?.omdb?.masked },
    { name: 'RapidAPI', desc: 'MoviesDatabase (opcional)', ok: cfg?.rapidapi?.configured, masked: cfg?.rapidapi?.masked },
  ];

  return (
    <Modal visible={state.apiModalOpen} animationType="slide" onRequestClose={closeApiModal} statusBarTranslucent>
      <View style={[styles.root, { paddingTop: insets.top }]}>
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>APIs conectadas en PelisStart</Text>
            <Text style={styles.subtitle}>Estado de las integraciones configuradas en el servidor.</Text>
          </View>
          <Pressable style={styles.closeBtn} onPress={closeApiModal} hitSlop={8}>
            <Text style={styles.closeText}>✕</Text>
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 24, gap: 12 }}>
          {rows.map((r) => (
            <View key={r.name} style={styles.card}>
              <View style={styles.cardHeader}>
                <Text style={styles.cardName}>{r.name}</Text>
                <View style={[styles.badge, r.ok ? styles.badgeOk : styles.badgeWarn]}>
                  <Text style={[styles.badgeText, r.ok ? styles.badgeTextOk : styles.badgeTextWarn]}>
                    {badge(r.ok, r.masked)}
                  </Text>
                </View>
              </View>
              <Text style={styles.cardDesc}>{r.desc}</Text>
            </View>
          ))}

          <View style={styles.note}>
            <Text style={styles.noteText}>
              🔑 Las claves API se configuran en el servidor (variables de entorno). PlayLatinSRC y las APIs
              públicas siempre están disponibles.
            </Text>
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
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 10,
    gap: 10,
  },
  title: { color: colors.text, fontSize: 20, fontWeight: '800' },
  subtitle: { color: colors.textMuted, fontSize: 12, marginTop: 4 },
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
  card: {
    backgroundColor: colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    gap: 6,
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  cardName: { color: colors.text, fontSize: 16, fontWeight: '800' },
  badge: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4, borderWidth: 1 },
  badgeOk: { backgroundColor: 'rgba(34,197,94,0.12)', borderColor: 'rgba(34,197,94,0.4)' },
  badgeWarn: { backgroundColor: 'rgba(250,204,21,0.1)', borderColor: 'rgba(250,204,21,0.35)' },
  badgeText: { fontSize: 11, fontWeight: '800' },
  badgeTextOk: { color: '#86efac' },
  badgeTextWarn: { color: '#fcd34d' },
  cardDesc: { color: colors.textMuted, fontSize: 12, lineHeight: 17 },
  note: {
    backgroundColor: 'rgba(56,214,255,0.08)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(56,214,255,0.3)',
    padding: 14,
  },
  noteText: { color: '#bae6fd', fontSize: 12, lineHeight: 18 },
});

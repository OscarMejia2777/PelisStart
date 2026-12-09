import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as SplashScreen from 'expo-splash-screen';
import * as Updates from 'expo-updates';

import { AdventModal } from './src/modals/AdventModal';
import { ApiModal } from './src/modals/ApiModal';
import { FinaleOverlay } from './src/modals/FinaleOverlay';
import { MenuSheet } from './src/modals/MenuSheet';
import { PlayerModal } from './src/modals/PlayerModal';
import { OfflinePlayerModal } from './src/modals/OfflinePlayerModal';
import { HomeScreen } from './src/screens/HomeScreen';
import { ChristmasSplashScreen } from './src/components/ChristmasSplashScreen';
import { Snowfall } from './src/components/Snowfall';
import { downloadManager, type DownloadItem } from './src/services/downloadManager';
import { AppProvider, useApp } from './src/state/store';
import { colors } from './src/theme';

// Ocultar de inmediato cualquier pantalla de carga nativa / blanca para mostrar directamente el loading navideño
SplashScreen.hideAsync().catch(() => {});

function Toast() {
  const { state } = useApp();
  if (!state.toast) return null;
  return (
    <View style={styles.toast} pointerEvents="none">
      <Text style={styles.toastText}>{state.toast.message}</Text>
    </View>
  );
}

function Shell() {
  const { state, set, showToast, loadProviders, loadApiConfig, loadTopPlayedFeed } = useApp();
  const [offlineItem, setOfflineItem] = useState<DownloadItem | null>(null);
  const [showSplash, setShowSplash] = useState(true);

  useEffect(() => {
    // Liberar la pantalla de carga nativa para mostrar la pantalla de carga animada navideña
    SplashScreen.hideAsync().catch(() => {});

    if (!state.hydrated) return;
    void loadProviders();
    void loadApiConfig();
    void loadTopPlayedFeed();
    void downloadManager.init();

    // Verificación automática de actualización OTA en segundo plano
    if (!__DEV__) {
      Updates.checkForUpdateAsync()
        .then(async (update) => {
          if (update.isAvailable) {
            await Updates.fetchUpdateAsync();
            // Notificar que hay una actualización lista
            showToast('✨ Actualización descargada. Se aplicará al reiniciar.');
          }
        })
        .catch(() => {});
    }
  }, [state.hydrated, loadProviders, loadApiConfig, loadTopPlayedFeed, showToast]);

  const handleOpenMenu = useCallback(() => set({ menuOpen: true }), [set]);
  const handleCloseMenu = useCallback(() => set({ menuOpen: false }), [set]);
  const handleOpenAdvent = useCallback(() => set({ adventOpen: true, menuOpen: false }), [set]);
  const handleOpenApi = useCallback(() => set({ apiModalOpen: true, menuOpen: false }), [set]);
  const handlePlayOffline = useCallback((item: DownloadItem) => {
    setOfflineItem(item);
  }, []);

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <HomeScreen
        onOpenMenu={handleOpenMenu}
        onOpenAdvent={handleOpenAdvent}
        onOpenApi={handleOpenApi}
        onPlayOffline={handlePlayOffline}
      />
      <Snowfall />
      <PlayerModal onPlayOffline={handlePlayOffline} />
      {offlineItem ? (
        <OfflinePlayerModal
          download={offlineItem}
          onClose={() => setOfflineItem(null)}
        />
      ) : null}
      <MenuSheet
        visible={state.menuOpen}
        onClose={handleCloseMenu}
        onOpenApi={handleOpenApi}
      />
      <AdventModal />
      <ApiModal />
      <FinaleOverlay />
      <Toast />
      {showSplash ? (
        <ChristmasSplashScreen
          isReady={state.hydrated}
          onFinish={() => setShowSplash(false)}
        />
      ) : null}
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider style={{ flex: 1, backgroundColor: '#070b14' }}>
      <AppProvider>
        <Shell />
      </AppProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  toast: {
    position: 'absolute',
    bottom: 90,
    alignSelf: 'center',
    backgroundColor: 'rgba(17,24,39,0.95)',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    paddingHorizontal: 16,
    paddingVertical: 10,
    maxWidth: '88%',
    zIndex: 99999,
    elevation: 99999,
  },
  toastText: { color: colors.text, fontSize: 13, fontWeight: '600', textAlign: 'center' },
});

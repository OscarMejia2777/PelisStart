import { useVideoPlayer, VideoView } from 'expo-video';
import React, { useEffect } from 'react';
import { BackHandler, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { DownloadItem } from '../services/downloadManager';
import { colors } from '../theme';

interface Props {
  download: DownloadItem | null;
  onClose: () => void;
}

export const OfflinePlayerModal = React.memo(function OfflinePlayerModal({ download, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const videoSource = download?.localUri || '';

  const player = useVideoPlayer(videoSource, (p) => {
    p.loop = false;
    p.play();
  });

  useEffect(() => {
    if (!download) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => sub.remove();
  }, [download, onClose]);

  if (!download) return null;

  return (
    <View style={styles.container}>
      <VideoView
        style={styles.video}
        player={player}
        nativeControls={true}
        contentFit="contain"
      />

      {/* Barra superior de control */}
      <View style={[styles.topBar, { paddingTop: Math.max(16, insets.top + 8) }]}>
        <View style={styles.infoCol}>
          <View style={styles.offlinePill}>
            <Text style={styles.offlinePillText}>⚡ MODO OFFLINE (LOCAL)</Text>
          </View>
          <Text style={styles.title} numberOfLines={1}>
            {download.title}
          </Text>
        </View>
        <Pressable
          style={({ pressed }) => [styles.closeBtn, pressed && { opacity: 0.7 }]}
          onPress={onClose}
          hitSlop={12}
        >
          <Text style={styles.closeBtnText}>✕</Text>
        </Pressable>
      </View>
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
    backgroundColor: '#000',
    zIndex: 160,
  },
  video: {
    flex: 1,
  },
  topBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 12,
    backgroundColor: 'rgba(0,0,0,0.65)',
  },
  infoCol: {
    flex: 1,
    marginRight: 12,
  },
  offlinePill: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(34, 197, 94, 0.25)',
    borderWidth: 1,
    borderColor: '#22c55e',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 2,
    marginBottom: 4,
  },
  offlinePillText: {
    color: '#86efac',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  title: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '800',
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtnText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '700',
  },
});

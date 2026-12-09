import { Image } from 'expo-image';
import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ChristmasGarland } from './ChristmasGarland';
import { SantaSleighSvg } from './SantaSleighSvg';
import { Snowfall } from './Snowfall';
import { colors } from '../theme';

interface Props {
  isReady: boolean;
  onFinish: () => void;
}

export function ChristmasSplashScreen({ isReady, onFinish }: Props) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();

  const [statusText, setStatusText] = useState('✨ Despertando la magia navideña...');
  const [minTimeElapsed, setMinTimeElapsed] = useState(false);

  // Animaciones
  const fadeAnim = useRef(new Animated.Value(1)).current;
  const logoScale = useRef(new Animated.Value(0.85)).current;
  const logoPulse = useRef(new Animated.Value(1)).current;
  const progressAnim = useRef(new Animated.Value(0)).current;

  // Animación de vuelo de Santa (Santa cabalgando)
  const santaX = useRef(new Animated.Value(-260)).current;
  const santaY = useRef(new Animated.Value(0)).current;
  const santaTilt = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    // 1. Entrada del Logo
    Animated.spring(logoScale, {
      toValue: 1,
      friction: 6,
      tension: 40,
      useNativeDriver: true,
    }).start();

    // 2. Pulso suave del logo
    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(logoPulse, {
          toValue: 1.05,
          duration: 1200,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(logoPulse, {
          toValue: 1,
          duration: 1200,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );
    pulseLoop.start();

    // 3. Barra de progreso visual
    Animated.timing(progressAnim, {
      toValue: 1,
      duration: 5000,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();

    // 4. Ciclo de vuelo de Santa cruzando el cielo (más lento y majestuoso)
    const flightWidth = width + 420;
    const flyCycle = () => {
      santaX.setValue(-360);
      Animated.timing(santaX, {
        toValue: flightWidth,
        duration: 5400,
        easing: Easing.linear,
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (finished) flyCycle();
      });
    };
    flyCycle();

    // Bobbing y galope vertical de Santa en su trineo
    const bobbingLoop = Animated.loop(
      Animated.sequence([
        Animated.parallel([
          Animated.timing(santaY, {
            toValue: -14,
            duration: 950,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
          Animated.timing(santaTilt, {
            toValue: -2.5,
            duration: 950,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
        ]),
        Animated.parallel([
          Animated.timing(santaY, {
            toValue: 12,
            duration: 950,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
          Animated.timing(santaTilt, {
            toValue: 3.5,
            duration: 950,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
        ]),
      ])
    );
    bobbingLoop.start();

    // Mensajes dinámicos de carga navideños
    const t1 = setTimeout(() => setStatusText('🎄 Sintonizando catálogo y servidores...'), 1300);
    const t2 = setTimeout(() => setStatusText('🦌 ¡Los renos están cruzando el cielo!'), 2600);
    const t3 = setTimeout(() => setStatusText('🎁 ¡Santa llegó con tus películas!'), 4000);
    const t4 = setTimeout(() => setMinTimeElapsed(true), 5300);

    return () => {
      pulseLoop.stop();
      bobbingLoop.stop();
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      clearTimeout(t4);
    };
  }, [width, logoScale, logoPulse, progressAnim, santaX, santaY, santaTilt]);

  // Transición suave de salida cuando la app está lista
  useEffect(() => {
    if (isReady && minTimeElapsed) {
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: 500,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start(() => {
        onFinish();
      });
    }
  }, [isReady, minTimeElapsed, fadeAnim, onFinish]);

  const spinInterpolation = santaTilt.interpolate({
    inputRange: [-10, 10],
    outputRange: ['-10deg', '10deg'],
  });

  const progressWidth = progressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });

  return (
    <Animated.View style={[styles.container, { opacity: fadeAnim }]}>
      {/* Guirnalda de luces navideñas superior */}
      <View style={[styles.garlandWrap, { top: insets.top }]}>
        <ChristmasGarland count={12} />
      </View>

      {/* Nieve cayendo de fondo */}
      <Snowfall />

      {/* Carril de Santa cabalgando en su trineo con renos */}
      <View style={[styles.skyLane, { top: Math.max(70, insets.top + 36) }]}>
        <Animated.View
          style={[
            styles.santaRig,
            {
              transform: [
                { translateX: santaX },
                { translateY: santaY },
                { rotate: spinInterpolation },
              ],
            },
          ]}
        >
          <SantaSleighSvg width={Math.min(360, width * 0.88)} height={105} />
        </Animated.View>
      </View>

      {/* Contenido Central: Logo Oficial de la Web + Nombre de la Marca */}
      <View style={styles.centerContent}>
        {/* Glow navideño alrededor del logo */}
        <Animated.View
          style={[
            styles.logoWrap,
            {
              transform: [{ scale: Animated.multiply(logoScale, logoPulse) }],
            },
          ]}
        >
          <View style={styles.logoHalo} />
          <Image
            source={require('../../assets/brand-logo.png')}
            style={styles.logoImage}
            contentFit="cover"
          />
        </Animated.View>

        {/* Marca PelisStart con estilo idéntico al de la Web */}
        <View style={styles.brandTitleRow}>
          <Text style={styles.brandMain}>
            Pelis<Text style={styles.brandAccent}>Start</Text>
          </Text>
        </View>

        <Text style={styles.editionSubtitle}>
          ❄️ Edición Especial de Navidad ❄️
        </Text>

        {/* Barra de progreso navideña */}
        <View style={styles.progressContainer}>
          <View style={styles.progressTrack}>
            <Animated.View style={[styles.progressBar, { width: progressWidth }]} />
          </View>
          <Text style={styles.statusLabel}>{statusText}</Text>
        </View>
      </View>

      {/* Pie de pantalla */}
      <View style={[styles.footer, { paddingBottom: Math.max(20, insets.bottom + 12) }]}>
        <Text style={styles.footerNote}>0 Anuncios · Modo Offline · Streaming HD</Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#070b14',
    zIndex: 9999,
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  garlandWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    zIndex: 20,
  },
  skyLane: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 120,
    overflow: 'hidden',
    zIndex: 10,
    justifyContent: 'center',
  },
  santaRig: {
    position: 'absolute',
    left: 0,
  },
  centerContent: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 80,
    paddingHorizontal: 24,
    zIndex: 15,
  },
  logoWrap: {
    position: 'relative',
    width: 108,
    height: 108,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  logoHalo: {
    position: 'absolute',
    width: 124,
    height: 124,
    borderRadius: 62,
    backgroundColor: 'rgba(229, 9, 20, 0.28)',
    borderWidth: 2,
    borderColor: 'rgba(250, 204, 21, 0.45)',
  },
  logoImage: {
    width: 96,
    height: 96,
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  brandTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  brandMain: {
    fontSize: 34,
    fontWeight: '900',
    color: '#ffffff',
    letterSpacing: -0.5,
  },
  brandAccent: {
    color: colors.accent,
  },
  editionSubtitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#93c5fd',
    marginTop: 6,
    letterSpacing: 0.5,
  },
  progressContainer: {
    width: 240,
    alignItems: 'center',
    marginTop: 34,
  },
  progressTrack: {
    width: '100%',
    height: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 3,
    overflow: 'hidden',
    borderWidth: 0.5,
    borderColor: 'rgba(255, 255, 255, 0.15)',
  },
  progressBar: {
    height: '100%',
    backgroundColor: '#22c55e',
    borderRadius: 3,
  },
  statusLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textMuted,
    marginTop: 12,
    textAlign: 'center',
  },
  footer: {
    alignItems: 'center',
    zIndex: 15,
  },
  footerNote: {
    fontSize: 11,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.4)',
    letterSpacing: 0.3,
  },
});

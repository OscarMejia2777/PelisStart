import React, { useEffect, useRef, useState } from 'react';
import { Image } from 'expo-image';
import { Modal, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useApp } from '../state/store';
import { colors } from '../theme';

const CONFETTI_COLORS = ['#ff2e4c', '#ffd43b', '#22ff7a', '#38d6ff', '#ffffff', '#ff8c24'];
const CONFETTI_SYMBOLS = ['✦', '❄', '★', '●'];
const FW_COLORS = [
  ['#ff2e4c', '#ffd43b'],
  ['#00e5ff', '#a855f7'],
  ['#22ff7a', '#fde047'],
  ['#ff8c24', '#ffffff'],
  ['#ff47c2', '#38d6ff'],
];

interface Particle {
  id: number;
  angle: number;
  speed: number;
  size: number;
  color: string;
  delay: number;
}

interface Burst {
  id: number;
  x: number; // percent
  y: number; // percent
  primary: string;
  secondary: string;
  particles: Particle[];
}

let particleId = 0;

function spawnBurst(id: number, w: number, h: number): Burst {
  const pair = FW_COLORS[Math.floor(Math.random() * FW_COLORS.length)];
  const count = 26;
  const particles: Particle[] = Array.from({ length: count }, (_, i) => ({
    id: particleId++,
    angle: (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.3,
    speed: 60 + Math.random() * 120,
    size: 2 + Math.random() * 3,
    color: i % 2 === 0 ? pair[0] : pair[1],
    delay: Math.random() * 120,
  }));
  return {
    id,
    x: 15 + Math.random() * 70,
    y: 12 + Math.random() * 35,
    primary: pair[0],
    secondary: pair[1],
    particles,
  };
}

function FireworkBurst({ burst, w, h }: { burst: Burst; w: number; h: number }) {
  const cx = (burst.x / 100) * w;
  const cy = (burst.y / 100) * h;
  const flash = useSharedValue(0);

  useEffect(() => {
    flash.value = withTiming(1, { duration: 500, easing: Easing.out(Easing.quad) });
  }, [flash]);

  const flashStyle = useAnimatedStyle(() => ({
    opacity: interpolate(flash.value, [0, 0.3, 1], [0.8, 0.4, 0]),
    transform: [{ scale: interpolate(flash.value, [0, 1], [0.3, 2.4]) }],
  }));

  return (
    <View style={[StyleSheet.absoluteFill, { left: cx - 60, top: cy - 60 }]} pointerEvents="none">
      <Animated.View style={[styles.flash, { backgroundColor: burst.primary }, flashStyle]} />
      {burst.particles.map((p) => (
        <FireworkParticle key={p.id} particle={p} />
      ))}
    </View>
  );
}

function FireworkParticle({ particle }: { particle: Particle }) {
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = withDelay(
      particle.delay,
      withTiming(1, { duration: 1300 + Math.random() * 500, easing: Easing.out(Easing.cubic) })
    );
  }, [particle.delay, progress]);

  const style = useAnimatedStyle(() => {
    const t = progress.value;
    const dist = particle.speed * t;
    const gravity = 140 * t * t;
    return {
      opacity: Math.max(0, 1 - t * 1.15),
      transform: [
        { translateX: Math.cos(particle.angle) * dist },
        { translateY: Math.sin(particle.angle) * dist + gravity },
      ],
    };
  });

  return (
    <Animated.View
      style={[
        {
          position: 'absolute',
          left: -particle.size / 2,
          top: -particle.size / 2,
          width: particle.size,
          height: particle.size,
          borderRadius: particle.size / 2,
          backgroundColor: particle.color,
        },
        style,
      ]}
    />
  );
}

function Fireworks() {
  const { width, height } = useWindowDimensions();
  const [bursts, setBursts] = useState<Burst[]>([]);
  const burstId = useRef(0);

  useEffect(() => {
    const spawn = () => {
      const id = ++burstId.current;
      setBursts((prev) => [...prev.slice(-3), spawnBurst(id, width, height)]);
      setTimeout(() => {
        setBursts((prev) => prev.filter((b) => b.id !== id));
      }, 2400);
    };
    // Salva inicial
    spawn();
    setTimeout(spawn, 350);
    const interval = setInterval(spawn, 1100);
    return () => clearInterval(interval);
  }, [width, height]);

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {bursts.map((b) => (
        <FireworkBurst key={b.id} burst={b} w={width} h={height} />
      ))}
    </View>
  );
}

// Piezas de confeti generadas una vez a nivel de módulo
const CONFETTI_PIECES = Array.from({ length: 28 }, (_, i) => ({
  key: i,
  left: (i * 3.5 + Math.random() * 2.5) / 100,
  delay: Math.random() * 1.4,
  duration: 2.6 + Math.random() * 1.8,
  color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
  symbol: CONFETTI_SYMBOLS[i % CONFETTI_SYMBOLS.length],
  size: 12 + (i % 4) * 4,
}));

function Confetti() {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {CONFETTI_PIECES.map((p) => (
        <ConfettiPiece key={p.key} piece={p} />
      ))}
    </View>
  );
}

function ConfettiPiece({ piece }: { piece: { left: number; delay: number; duration: number; color: string; symbol: string; size: number } }) {
  const ty = useSharedValue(-40);
  const rot = useSharedValue(0);

  useEffect(() => {
    ty.value = withDelay(
      piece.delay * 1000,
      withRepeat(withTiming(900, { duration: piece.duration * 1000, easing: Easing.linear }), -1, false)
    );
    rot.value = withRepeat(withTiming(360, { duration: piece.duration * 1000, easing: Easing.linear }), -1, false);
  }, [piece.delay, piece.duration, ty, rot]);

  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: ty.value }, { rotate: `${rot.value}deg` }],
  }));

  return (
    <Animated.Text
      style={[
        {
          position: 'absolute',
          left: `${piece.left * 100}%`,
          top: 0,
          color: piece.color,
          fontSize: piece.size,
        },
        style,
      ]}
    >
      {piece.symbol}
    </Animated.Text>
  );
}

function SantaSleigh() {
  const { width } = useWindowDimensions();
  const x = useSharedValue(-140);
  const bob = useSharedValue(0);

  useEffect(() => {
    x.value = withRepeat(withTiming(width + 160, { duration: 14000, easing: Easing.linear }), -1, false);
    bob.value = withRepeat(
      withTiming(1, { duration: 900, easing: Easing.inOut(Easing.sin) }),
      -1,
      true
    );
  }, [width, x, bob]);

  const style = useAnimatedStyle(() => ({
    transform: [
      { translateX: x.value },
      { translateY: interpolate(bob.value, [0, 1], [0, -10]) },
    ],
  }));

  return (
    <Animated.View style={[styles.santaWrap, style]} pointerEvents="none">
      <Text style={styles.santaEmoji}>🎅</Text>
      <Svg width={90} height={34} viewBox="0 0 90 34">
        <Path
          d="M4 22 C20 30, 70 30, 86 20 L90 26 C70 36, 20 36, 0 27 Z"
          fill="#dc2626"
        />
        <Path d="M4 22 C20 30, 70 30, 86 20" stroke="#facc15" strokeWidth={3} fill="none" />
        <Path d="M20 20 L26 8 L32 20 Z" fill="#16a34a" />
        <Path d="M22 14 L30 14" stroke="#fde047" strokeWidth={2} />
      </Svg>
    </Animated.View>
  );
}

export function FinaleOverlay() {
  const { state, set, openPlayer } = useApp();
  const insets = useSafeAreaInsets();
  const finale = state.finale;

  if (!finale.visible || !finale.entry) return null;

  const close = () => {
    set({ finale: { visible: false, entry: null, allCompleted: false } });
  };

  const play = () => {
    const entry = finale.entry;
    close();
    set({ adventOpen: false });
    if (entry) openPlayer(entry);
  };

  return (
    <Modal visible animationType="fade" onRequestClose={close} statusBarTranslucent>
      <View style={[styles.root, { paddingTop: insets.top }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={close} />
        <Fireworks />
        <Confetti />
        <SantaSleigh />
        <View style={styles.card}>
          <Text style={styles.emoji}>🎄</Text>
          <Text style={styles.title}>¡Feliz Navidad!</Text>
          <Text style={styles.subtitle}>
            {finale.allCompleted
              ? '¡Completaste las 24 películas del Calendario de Adviento! Disfruta una Navidad mágica en PelisStart.'
              : 'Has descubierto la última casilla de Nochebuena del Calendario de Adviento. ¡Que disfrutes la función!'}
          </Text>
          <View style={styles.movieBox}>
            {finale.entry.poster ? (
              <Image source={{ uri: finale.entry.poster }} style={styles.poster} contentFit="cover" transition={150} />
            ) : null}
            <View style={{ flex: 1 }}>
              <Text style={styles.movieTitle}>{finale.entry.title}</Text>
              <Text style={styles.movieMeta}>
                Día {finale.entry.day} • {finale.entry.year} • ★ {finale.entry.rating}
              </Text>
            </View>
          </View>
          <View style={styles.actions}>
            <Pressable style={styles.playBtn} onPress={play}>
              <Text style={styles.playBtnText}>▶ Ver ahora</Text>
            </Pressable>
            <Pressable style={styles.closeBtn} onPress={close}>
              <Text style={styles.closeBtnText}>Cerrar</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: 'rgba(5,8,16,0.88)', alignItems: 'center', justifyContent: 'center' },
  card: {
    width: '88%',
    maxWidth: 420,
    backgroundColor: colors.bgElevated,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(250,204,21,0.35)',
    padding: 22,
    alignItems: 'center',
    gap: 10,
  },
  emoji: { fontSize: 44 },
  title: { color: colors.text, fontSize: 26, fontWeight: '900' },
  subtitle: { color: colors.textMuted, fontSize: 13, lineHeight: 19, textAlign: 'center' },
  movieBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
    width: '100%',
    marginTop: 6,
  },
  poster: { width: 64, height: 96, borderRadius: 8, backgroundColor: colors.surfaceAlt },
  movieTitle: { color: colors.text, fontSize: 15, fontWeight: '800' },
  movieMeta: { color: colors.textMuted, fontSize: 12, marginTop: 4 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 8 },
  playBtn: {
    backgroundColor: colors.accent,
    borderRadius: 10,
    paddingHorizontal: 22,
    paddingVertical: 12,
  },
  playBtnText: { color: '#fff', fontSize: 14, fontWeight: '800' },
  closeBtn: {
    backgroundColor: colors.surface,
    borderRadius: 10,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  closeBtnText: { color: colors.text, fontSize: 14, fontWeight: '700' },
  flash: {
    position: 'absolute',
    left: 30,
    top: 30,
    width: 60,
    height: 60,
    borderRadius: 30,
  },
  santaWrap: { position: 'absolute', top: 60, left: 0, flexDirection: 'row', alignItems: 'center', gap: 4 },
  santaEmoji: { fontSize: 30 },
});

import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';

const BULB_COLORS = [
  { color: '#ef4444', glow: 'rgba(239, 68, 68, 0.45)' }, // Rojo Navidad
  { color: '#f59e0b', glow: 'rgba(245, 158, 11, 0.45)' }, // Dorado Estrella
  { color: '#22c55e', glow: 'rgba(34, 197, 94, 0.45)' },  // Verde Pino
  { color: '#38bdf8', glow: 'rgba(56, 189, 248, 0.45)' }, // Azul Hielo
  { color: '#ec4899', glow: 'rgba(236, 72, 153, 0.45)' }, // Rosa Fiesta
];

function TwinklingBulb({
  index,
  color,
  glow,
}: {
  index: number;
  color: string;
  glow: string;
}) {
  const anim = useRef(new Animated.Value(0.4 + (index % 3) * 0.2)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(anim, {
          toValue: 1,
          duration: 700 + (index % 5) * 180,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(anim, {
          toValue: 0.35,
          duration: 700 + (index % 5) * 180,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [anim, index]);

  const marginTop = index % 2 === 0 ? 3 : 7;
  const rotate = index % 2 === 0 ? '-4deg' : '4deg';

  return (
    <View style={[styles.bulbContainer, { marginTop, transform: [{ rotate }] }]}>
      <View style={styles.bulbCap} />
      <Animated.View
        style={[
          styles.bulbGlass,
          {
            backgroundColor: color,
            shadowColor: glow,
            shadowOpacity: 0.9,
            shadowRadius: 6,
            opacity: anim,
          },
        ]}
      />
    </View>
  );
}

export const ChristmasGarland = React.memo(function ChristmasGarland({
  count = 9,
}: {
  count?: number;
}) {
  const bulbs = Array.from({ length: count }, (_, i) => ({
    key: i,
    ...BULB_COLORS[i % BULB_COLORS.length],
  }));

  return (
    <View style={styles.garlandWrap} pointerEvents="none">
      <View style={styles.wire} />
      <View style={styles.bulbsRow}>
        {bulbs.map((b) => (
          <TwinklingBulb key={b.key} index={b.key} color={b.color} glow={b.glow} />
        ))}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  garlandWrap: {
    width: '100%',
    height: 26,
    position: 'relative',
    overflow: 'visible',
    zIndex: 10,
    marginBottom: -4,
  },
  wire: {
    position: 'absolute',
    top: 2,
    left: 0,
    right: 0,
    height: 2,
    backgroundColor: '#166534', // Verde guirnalda
    borderRadius: 1,
    opacity: 0.85,
  },
  bulbsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    alignItems: 'flex-start',
  },
  bulbContainer: {
    alignItems: 'center',
  },
  bulbCap: {
    width: 6,
    height: 4,
    backgroundColor: '#334155',
    borderTopLeftRadius: 2,
    borderTopRightRadius: 2,
  },
  bulbGlass: {
    width: 10,
    height: 13,
    borderRadius: 6,
    borderBottomLeftRadius: 5,
    borderBottomRightRadius: 5,
    elevation: 4,
  },
});

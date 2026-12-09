import React, { useEffect } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

interface Flake {
  key: number;
  isStar: boolean;
  x: number; // percent 0-100
  size: number;
  duration: number;
  delay: number;
  opacity: number;
  color: string;
}

const STAR_COLORS = ['#ffe66d', '#ff4764', '#38ff8c', '#52dfff', '#ff9d3b', '#ff6ad5'];

// Generado una sola vez a nivel de módulo (Math.random no debe ejecutarse en render)
const FLAKES: Flake[] = Array.from({ length: 72 }, (_, i) => {
  const isStar = Math.random() < 0.22;
  return {
    key: i,
    isStar,
    x: Math.random() * 100,
    size: isStar ? Math.random() * 4 + 5 : Math.random() * 3 + 2,
    duration: (isStar ? 7 : 5) + Math.random() * 6,
    delay: -Math.random() * 12,
    opacity: isStar ? Math.random() * 0.3 + 0.65 : Math.random() * 0.4 + 0.35,
    color: STAR_COLORS[Math.floor(Math.random() * STAR_COLORS.length)],
  };
});

export function Snowfall() {
  const { height } = useWindowDimensions();

  return (
    <View style={[StyleSheet.absoluteFill, { zIndex: 40 }]} pointerEvents="none">
      {FLAKES.map((f) => (
        <SnowflakeView key={f.key} flake={f} screenH={height} />
      ))}
    </View>
  );
}

function SnowflakeView({ flake, screenH }: { flake: Flake; screenH: number }) {
  const ty = useSharedValue(-30);

  useEffect(() => {
    ty.value = withDelay(
      flake.delay * 1000,
      withRepeat(withTiming(screenH + 40, { duration: flake.duration * 1000, easing: Easing.linear }), -1, false)
    );
  }, [flake.delay, flake.duration, screenH, ty]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: ty.value }],
  }));

  const starSize = flake.size * 2.2;

  return (
    <Animated.View
      style={[
        styles.flake,
        {
          left: `${flake.x}%`,
          opacity: flake.opacity,
          width: flake.isStar ? starSize : flake.size,
          height: flake.isStar ? starSize : flake.size,
        },
        animStyle,
      ]}
    >
      {flake.isStar ? (
        <Svg width={starSize} height={starSize} viewBox="0 0 24 24">
          <Path
            d="M12 1l2.4 7.2L22 9.3l-6 4.6 1.6 7.6L12 17.8 6.4 21.5 8 13.9 2 9.3l7.6-1.1z"
            fill={flake.color}
          />
        </Svg>
      ) : (
        <View
          style={{
            width: flake.size,
            height: flake.size,
            borderRadius: flake.size / 2,
            backgroundColor: '#ffffff',
          }}
        />
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  flake: { position: 'absolute', top: 0, alignItems: 'center', justifyContent: 'center' },
});

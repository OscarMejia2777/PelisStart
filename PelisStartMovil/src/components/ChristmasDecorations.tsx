import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

/**
 * Gorrito de nieve con acebo y cerezas rojas para las tarjetas de películas (MediaCard)
 */
export const CardSnowCap = React.memo(function CardSnowCap() {
  return (
    <View style={styles.cardCapWrap} pointerEvents="none">
      <Svg width="100%" height={14} viewBox="0 0 200 20" preserveAspectRatio="none">
        <Path
          d="M4 15C14 3 34 2 52 7C70 12 88 2 110 5C130 8 150 2 172 6C184 8 192 11 196 15C184 18 166 13 148 16C128 19 106 13 84 16C62 19 38 13 20 16C12 17 7 16 4 15Z"
          fill="#f8fafc"
        />
      </Svg>
      <View style={styles.hollyWrap}>
        <Svg width={28} height={16} viewBox="0 0 40 24">
          <Path d="M20 12 C14 4, 6 6, 4 13 C9 15, 14 15, 20 12 Z" fill="#15803d" />
          <Path d="M20 12 C26 4, 34 6, 36 13 C31 15, 26 15, 20 12 Z" fill="#166534" />
          <Circle cx="20" cy="11" r="3" fill="#dc2626" />
          <Circle cx="16.5" cy="14" r="2.6" fill="#ef4444" />
          <Circle cx="23.5" cy="14" r="2.6" fill="#ef4444" />
        </Svg>
      </View>
    </View>
  );
});

/**
 * Gorrito de nieve para la barra de búsqueda (HomeScreen)
 */
export const SearchSnowCap = React.memo(function SearchSnowCap() {
  return (
    <View style={styles.searchCapWrap} pointerEvents="none">
      <Svg width={64} height={11} viewBox="0 0 120 18">
        <Path
          d="M2 14C8 4 20 2 34 6C46 9.5 55 2 70 4C84 6 93 11 104 9C110 8 115 11 118 14C108 16 94 14 82 15C68 16.5 52 13 38 15C24 17 10 16 2 14Z"
          fill="#f8fafc"
        />
      </Svg>
    </View>
  );
});

/**
 * Gorrito de nieve para botones principales (HeroSpotlight, Adviento, etc.)
 */
export const ButtonSnowCap = React.memo(function ButtonSnowCap() {
  return (
    <View style={styles.btnCapWrap} pointerEvents="none">
      <Svg width="100%" height={11} viewBox="0 0 180 18" preserveAspectRatio="none">
        <Path
          d="M2 13C10 2 28 1 46 6C62 10 78 1 102 4C122 6.5 138 1 158 5C169 7 175 10 178 13C165 16 146 12 128 14.5C108 17 86 11 66 14.5C44 18 20 13 2 13Z"
          fill="#f8fafc"
        />
      </Svg>
    </View>
  );
});

/**
 * Gorrito de nieve para píldoras de categorías seleccionadas
 */
export const CategorySnowCap = React.memo(function CategorySnowCap() {
  return (
    <View style={styles.catCapWrap} pointerEvents="none">
      <Svg width="100%" height={9} viewBox="0 0 100 14" preserveAspectRatio="none">
        <Path d="M2 11C12 2 32 1 52 5C72 9 86 2 98 11C84 13 64 10 46 12C28 14 12 12 2 11Z" fill="#f8fafc" />
      </Svg>
    </View>
  );
});

const styles = StyleSheet.create({
  cardCapWrap: {
    position: 'absolute',
    top: -7,
    left: 0,
    right: 0,
    height: 14,
    zIndex: 10,
  },
  hollyWrap: {
    position: 'absolute',
    top: -8,
    alignSelf: 'center',
    zIndex: 11,
  },
  searchCapWrap: {
    position: 'absolute',
    top: -8,
    left: 12,
    zIndex: 10,
  },
  btnCapWrap: {
    position: 'absolute',
    top: -7,
    left: 4,
    right: 4,
    height: 11,
    zIndex: 10,
  },
  catCapWrap: {
    position: 'absolute',
    top: -6,
    left: 6,
    right: 6,
    height: 9,
    zIndex: 10,
  },
});

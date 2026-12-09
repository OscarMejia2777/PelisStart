import React from 'react';
import { FlatList, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { colors } from '../theme';
import type { MediaItem, ProgressEntry } from '../types';
import { MediaCard } from './MediaCard';

interface Props {
  title: string;
  items: MediaItem[];
  count?: number;
  sourceBadge?: string;
  ranked?: boolean;
  seeAllCategory?: string | null;
  historyProgress?: boolean;
  onSeeAll?: (category: string) => void;
  onOpen: (item: MediaItem) => void;
  onFav: (item: MediaItem) => void;
  isFav: (id: string) => boolean;
  progressOf: (id: string) => ProgressEntry | undefined;
}

export const CarouselRow = React.memo(function CarouselRow({
  title,
  items,
  count,
  sourceBadge,
  ranked,
  seeAllCategory,
  onSeeAll,
  onOpen,
  onFav,
  isFav,
  progressOf,
}: Props) {
  const { width } = useWindowDimensions();
  const cardW = width < 380 ? 132 : 148;

  return (
    <View style={styles.block}>
      <View style={styles.header}>
        <View style={styles.titleWrap}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.count}>{count ?? items.length}</Text>
          {sourceBadge ? (
            <View style={styles.sourceTag}>
              <Text style={styles.sourceTagText}>{sourceBadge}</Text>
            </View>
          ) : null}
        </View>
        {seeAllCategory && onSeeAll ? (
          <Pressable onPress={() => onSeeAll(seeAllCategory)} hitSlop={8}>
            <Text style={styles.seeAll}>Ver todo →</Text>
          </Pressable>
        ) : null}
      </View>
      <FlatList
        horizontal
        data={items}
        keyExtractor={(item) => item.id}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
        removeClippedSubviews
        nestedScrollEnabled={true}
        initialNumToRender={4}
        maxToRenderPerBatch={4}
        windowSize={3}
        renderItem={({ item, index }) => (
          <View style={{ width: cardW, marginRight: 10 }}>
            <MediaCard
              item={item}
              width={cardW}
              rankIdx={ranked ? index + 1 : null}
              isFav={isFav(item.id)}
              progress={progressOf(item.id)}
              onPress={onOpen}
              onFav={onFav}
            />
          </View>
        )}
      />
    </View>
  );
});

const styles = StyleSheet.create({
  block: { marginBottom: 22 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    marginBottom: 10,
  },
  titleWrap: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 },
  title: { color: colors.text, fontSize: 17, fontWeight: '800' },
  count: { color: colors.textMuted, fontSize: 12, fontWeight: '600' },
  sourceTag: {
    backgroundColor: 'rgba(56,214,255,0.15)',
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderWidth: 1,
    borderColor: 'rgba(56,214,255,0.35)',
  },
  sourceTagText: { color: '#7dd3fc', fontSize: 10, fontWeight: '700' },
  seeAll: { color: colors.accentSoft, fontSize: 13, fontWeight: '700' },
  row: { paddingHorizontal: 16, paddingBottom: 4 },
});

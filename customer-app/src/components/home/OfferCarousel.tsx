import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { radii, spacing } from '../../theme';
import { useAppTheme } from '../../theme/ThemeContext';

const EDITORIAL_SLIDES = [
  { id: 'price', title: 'Your Price, your ride!' },
  { id: 'safe', title: 'Verified captains & SOS' },
  { id: 'anytime', title: '24 x 7 local rides' },
] as const;

function BannerSedanGraphic() {
  return (
    <View style={styles.carWrap}>
      <View style={styles.carCabin}>
        <View style={styles.carWindshield} />
      </View>
      <View style={styles.carChassis}>
        <View style={styles.headlight} />
      </View>
      <View style={styles.wheels}>
        <View style={styles.wheel}>
          <View style={styles.rim} />
        </View>
        <View style={styles.wheel}>
          <View style={styles.rim} />
        </View>
      </View>
    </View>
  );
}

// Honest editorial slides (no invented discounts or fake offers API)
export function OfferCarousel({ onPressKnowMore }: { onPressKnowMore: () => void }) {
  const { colors } = useAppTheme();
  const { width } = useWindowDimensions();
  const cardWidth = Math.max(260, width - spacing.xl * 2);
  const [activeIndex, setActiveIndex] = useState(0);

  return (
    <ScrollView
      horizontal
      pagingEnabled
      showsHorizontalScrollIndicator={false}
      onMomentumScrollEnd={(e) => {
        const idx = Math.round(e.nativeEvent.contentOffset.x / cardWidth);
        setActiveIndex(Math.min(EDITORIAL_SLIDES.length - 1, Math.max(0, idx)));
      }}
      style={styles.scroller}
    >
      {EDITORIAL_SLIDES.map((slide, idx) => (
        <Pressable
          key={slide.id}
          onPress={onPressKnowMore}
          accessibilityRole="button"
          accessibilityLabel={`${slide.title} Know More`}
          style={({ pressed }) => [
            styles.card,
            { width: cardWidth },
            pressed && { opacity: 0.92 },
          ]}
        >
          <View style={[styles.left, { backgroundColor: colors.accentBanner }]}>
            <Text style={styles.title}>{slide.title}</Text>
            <View style={styles.linkRow}>
              <Text style={styles.linkText}>Know More</Text>
              <Ionicons name="arrow-forward" size={14} color="#242424" />
            </View>
            <View style={styles.dots}>
              {EDITORIAL_SLIDES.map((d, dotIdx) => (
                <View
                  key={d.id}
                  style={[
                    styles.dot,
                    {
                      backgroundColor:
                        dotIdx === (activeIndex === idx ? idx : activeIndex)
                          ? colors.accentDark
                          : 'rgba(36, 36, 36, 0.25)',
                    },
                  ]}
                />
              ))}
            </View>
          </View>
          <View style={[styles.right, { backgroundColor: colors.accentDark }]}>
            <BannerSedanGraphic />
          </View>
        </Pressable>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroller: {
    borderRadius: radii.card,
  },
  card: {
    flexDirection: 'row',
    borderRadius: radii.card,
    overflow: 'hidden',
    minHeight: 136,
  },
  left: {
    flex: 1.55,
    padding: spacing.lg,
    justifyContent: 'space-between',
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    color: '#242424',
  },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: spacing.xs,
  },
  linkText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#242424',
  },
  dots: {
    flexDirection: 'row',
    gap: 6,
    marginTop: spacing.md,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  right: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  carWrap: {
    width: 88,
    alignItems: 'center',
    transform: [{ rotate: '-18deg' }],
  },
  carCabin: {
    width: 54,
    height: 18,
    backgroundColor: '#E5E7EB',
    borderTopLeftRadius: 14,
    borderTopRightRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  carWindshield: {
    width: 38,
    height: 10,
    backgroundColor: '#1F2937',
    borderRadius: 4,
  },
  carChassis: {
    width: 84,
    height: 22,
    backgroundColor: '#F3F4F6',
    borderRadius: 10,
    alignItems: 'flex-end',
    justifyContent: 'center',
    paddingRight: 5,
  },
  headlight: {
    width: 10,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: '#FFFFFF',
  },
  wheels: {
    width: 60,
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: -8,
  },
  wheel: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#1F2937',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rim: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#D1D5DB',
  },
});

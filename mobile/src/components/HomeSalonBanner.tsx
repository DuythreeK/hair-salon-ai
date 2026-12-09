import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Image,
  TouchableOpacity,
  Dimensions,
  NativeSyntheticEvent,
  NativeScrollEvent,
} from 'react-native';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const BANNER_WIDTH = SCREEN_WIDTH - 32;
const BANNER_HEIGHT = 186;
const AUTO_SCROLL_INTERVAL_MS = 3800;

export interface SalonBannerSlide {
  id: string;
  imageUrl: string;
  badge: string;
  title: string;
  subtitle: string;
  action: 'booking' | 'ai' | 'services' | 'hairstyles';
}

export const SALON_HOME_BANNERS: SalonBannerSlide[] = [
  {
    id: 'interior',
    imageUrl:
      'https://res.cloudinary.com/xijhhn1a/image/upload/v1796810882/salon-app/banners/salon-banner-1-interior.jpg',
    badge: 'SALON HAIR STUDIO',
    title: 'Không gian sang trọng chuẩn 5 sao',
    subtitle: '123 Nguyễn Huệ, Q.1 · Trải nghiệm làm đẹp đẳng cấp',
    action: 'booking',
  },
  {
    id: 'styling',
    imageUrl:
      'https://res.cloudinary.com/xijhhn1a/image/upload/v1796810883/salon-app/banners/salon-banner-2-styling.jpg',
    badge: 'TẠO KIỂU & AI THỬ TÓC',
    title: 'Thử trước kiểu tóc hợp khuôn mặt',
    subtitle: 'Mô phỏng bằng AI trước khi stylist tạo kiểu trực tiếp',
    action: 'ai',
  },
  {
    id: 'spa',
    imageUrl:
      'https://res.cloudinary.com/xijhhn1a/image/upload/v1796810884/salon-app/banners/salon-banner-3-spa.jpg',
    badge: 'GỘI DƯỠNG SINH & PHỤC HỒI',
    title: 'Thư giãn thảo mộc & chăm sóc chuyên sâu',
    subtitle: 'Liệu trình phục hồi Keratin & dưỡng da đầu cao cấp',
    action: 'services',
  },
  {
    id: 'grooming',
    imageUrl:
      'https://res.cloudinary.com/xijhhn1a/image/upload/v1796810885/salon-app/banners/salon-banner-4-grooming.jpg',
    badge: 'BARBER & GROOMING NAM',
    title: 'Cắt tạo kiểu nam lịch lãm & chuẩn form',
    subtitle: 'Undercut, Fade & Layer Nam bởi đội ngũ stylist giàu kinh nghiệm',
    action: 'hairstyles',
  },
];

interface HomeSalonBannerProps {
  onOpenBooking?: () => void;
  onOpenAIModal?: () => void;
  onSeeAllServices?: () => void;
  onSeeAllHairstyles?: () => void;
}

export const HomeSalonBanner: React.FC<HomeSalonBannerProps> = ({
  onOpenBooking,
  onOpenAIModal,
  onSeeAllServices,
  onSeeAllHairstyles,
}) => {
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const isDraggingRef = useRef(false);

  // Tự động cuộn sang trái theo chu kỳ
  useEffect(() => {
    const timer = setInterval(() => {
      if (isDraggingRef.current) return;
      setActiveIndex((prev) => {
        const next = (prev + 1) % SALON_HOME_BANNERS.length;
        scrollRef.current?.scrollTo({
          x: next * BANNER_WIDTH,
          animated: true,
        });
        return next;
      });
    }, AUTO_SCROLL_INTERVAL_MS);

    return () => clearInterval(timer);
  }, []);

  const handleMomentumEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    isDraggingRef.current = false;
    const offsetX = e.nativeEvent.contentOffset.x;
    const idx = Math.round(offsetX / BANNER_WIDTH);
    if (idx >= 0 && idx < SALON_HOME_BANNERS.length) {
      setActiveIndex(idx);
    }
  };

  const handleSlidePress = (slide: SalonBannerSlide) => {
    if (slide.action === 'ai' && onOpenAIModal) {
      onOpenAIModal();
    } else if (slide.action === 'services' && onSeeAllServices) {
      onSeeAllServices();
    } else if (slide.action === 'hairstyles' && onSeeAllHairstyles) {
      onSeeAllHairstyles();
    } else if (onOpenBooking) {
      onOpenBooking();
    }
  };

  return (
    <View style={styles.wrapper}>
      <View style={styles.carouselBox}>
        <ScrollView
          ref={scrollRef}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          decelerationRate="fast"
          scrollEventThrottle={16}
          onScrollBeginDrag={() => {
            isDraggingRef.current = true;
          }}
          onMomentumScrollEnd={handleMomentumEnd}
          onScrollEndDrag={() => {
            setTimeout(() => {
              isDraggingRef.current = false;
            }, 300);
          }}
        >
          {SALON_HOME_BANNERS.map((slide) => (
            <TouchableOpacity
              key={slide.id}
              activeOpacity={0.92}
              style={styles.slideCard}
              onPress={() => handleSlidePress(slide)}
            >
              <Image
                source={{ uri: slide.imageUrl }}
                style={styles.slideImage}
                resizeMode="cover"
              />
              <View style={styles.overlayBottom}>
                <View style={styles.badgePill}>
                  <Text style={styles.badgeText}>{slide.badge}</Text>
                </View>
                <Text style={styles.slideTitle} numberOfLines={1}>
                  {slide.title}
                </Text>
                <Text style={styles.slideSubtitle} numberOfLines={1}>
                  {slide.subtitle}
                </Text>
              </View>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Pagination Dots */}
        <View style={styles.dotsRow}>
          {SALON_HOME_BANNERS.map((slide, idx) => {
            const active = idx === activeIndex;
            return (
              <TouchableOpacity
                key={slide.id}
                onPress={() => {
                  setActiveIndex(idx);
                  scrollRef.current?.scrollTo({
                    x: idx * BANNER_WIDTH,
                    animated: true,
                  });
                }}
                hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
              >
                <View style={[styles.dot, active && styles.dotActive]} />
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    marginBottom: 14,
  },
  carouselBox: {
    width: BANNER_WIDTH,
    height: BANNER_HEIGHT,
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#1E3156',
    backgroundColor: '#0D1729',
  },
  slideCard: {
    width: BANNER_WIDTH,
    height: BANNER_HEIGHT,
    position: 'relative',
  },
  slideImage: {
    width: '100%',
    height: '100%',
  },
  overlayBottom: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 14,
    paddingTop: 22,
    paddingBottom: 24,
    backgroundColor: 'rgba(6, 12, 24, 0.72)',
  },
  badgePill: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(85, 145, 255, 0.28)',
    borderWidth: 1,
    borderColor: 'rgba(147, 197, 253, 0.55)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    marginBottom: 5,
  },
  badgeText: {
    color: '#93C5FD',
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  slideTitle: {
    color: '#FFFFFF',
    fontSize: 15.5,
    fontWeight: '800',
  },
  slideSubtitle: {
    color: '#CBD5E1',
    fontSize: 11.5,
    marginTop: 2,
  },
  dotsRow: {
    position: 'absolute',
    bottom: 8,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255, 255, 255, 0.35)',
  },
  dotActive: {
    width: 20,
    backgroundColor: '#5591FF',
  },
});

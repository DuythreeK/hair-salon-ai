import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Dimensions,
  Image,
} from 'react-native';
import { fetchServices } from '../services/api';
import { fetchHairStylesApi } from '../services/aiTryOnApi';
import { ServiceItem } from '../types/service';
import { HairStyleItem } from '../types/hairstyle';
import { HairstyleAvatar } from '../components/HairstyleAvatar';
import { AppIcon } from '../components/AppIcon';
import { HomeSalonBanner } from '../components/HomeSalonBanner';

const { width } = Dimensions.get('window');
const GRID_GAP = 12;
const CARD_WIDTH = (width - 32 - GRID_GAP) / 2;

interface HomeScreenProps {
  onMenuPress: () => void;
  onNotificationPress?: () => void;
  hasUnreadNotifications?: boolean;
  onOpenAppointments: () => void;
  onOpenBooking: () => void;
  onOpenAIModal: () => void;
  onSeeAllServices: () => void;
  onSeeAllHairstyles: () => void;
  onSelectService: (service: ServiceItem) => void;
  onSelectHairstyle: (hair: HairStyleItem) => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  onMenuPress,
  onNotificationPress,
  hasUnreadNotifications = false,
  onOpenAppointments,
  onOpenBooking,
  onOpenAIModal,
  onSeeAllServices,
  onSeeAllHairstyles,
  onSelectService,
  onSelectHairstyle,
}) => {
  const [featuredServices, setFeaturedServices] = useState<ServiceItem[]>([]);
  const [popularHairstyles, setPopularHairstyles] = useState<HairStyleItem[]>(
    [],
  );

  useEffect(() => {
    let mounted = true;
    fetchServices({ page: 1, limit: 4 }).then((res) => {
      if (mounted && res.data.length > 0) {
        setFeaturedServices(res.data.slice(0, 4));
      }
    });
    fetchHairStylesApi().then((list) => {
      if (mounted) {
        setPopularHairstyles(list.slice(0, 4));
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  return (
    <View style={styles.container}>
      {/* Top Navigation Bar */}
      <View style={styles.navBar}>
        <TouchableOpacity
          style={styles.iconButton}
          onPress={onMenuPress}
          activeOpacity={0.7}
        >
          <View style={styles.hamburger}>
            <View style={styles.hamburgerLine} />
            <View style={[styles.hamburgerLine, { width: 14 }]} />
            <View style={styles.hamburgerLine} />
          </View>
        </TouchableOpacity>

        <Text style={styles.navTitle}>Trang chủ</Text>

        <TouchableOpacity
          style={styles.iconButton}
          onPress={onNotificationPress || onOpenAppointments}
          activeOpacity={0.7}
        >
          <AppIcon name="bell" size={18} color="#94A3B8" />
          {hasUnreadNotifications && <View style={styles.badgeDot} />}
        </TouchableOpacity>
      </View>

      {/* Main Scroll Content */}
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Auto-scrolling Salon Showcase Banner (Cloudinary) */}
        <HomeSalonBanner
          onOpenBooking={onOpenBooking}
          onOpenAIModal={onOpenAIModal}
          onSeeAllServices={onSeeAllServices}
          onSeeAllHairstyles={onSeeAllHairstyles}
        />

        {/* Hero Card */}
        <View style={styles.heroCard}>
          <View style={styles.heroBadge}>
            <Text style={styles.heroBadgeText}>Ưu đãi mùa hè - Giảm 20%</Text>
          </View>

          <Text style={styles.heroTitle}>Tìm kiểu tóc hoàn hảo của riêng bạn</Text>
          <Text style={styles.heroDesc}>
            Trải nghiệm dịch vụ chăm sóc tóc chuyên nghiệp cùng các nhà tạo mẫu hàng đầu
          </Text>

          <View style={styles.heroActions}>
            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={onOpenBooking}
              activeOpacity={0.8}
            >
              <Text style={styles.primaryBtnText}>Đặt lịch ngay</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.secondaryBtn}
              onPress={onOpenAIModal}
              activeOpacity={0.8}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <AppIcon name="sparkle" size={14} color="#60A5FA" />
                <Text style={styles.secondaryBtnText}>Thử kiểu tóc AI</Text>
              </View>
            </TouchableOpacity>
          </View>

          {/* Stats Row */}
          {/* <View style={styles.statsRow}>
            <View style={styles.statItem}>
              <Text style={styles.statNumber}>12K+</Text>
              <Text style={styles.statLabel}>Khách hàng</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Text style={styles.statNumber}>25</Text>
              <Text style={styles.statLabel}>Stylist</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Text style={styles.statNumber}>4.9★</Text>
              <Text style={styles.statLabel}>Đánh giá</Text>
            </View>
          </View> */}
        </View>

        {/* Quick Access: Lịch hẹn của tôi */}
        <TouchableOpacity
          style={styles.myAppointmentsBanner}
          onPress={onOpenAppointments}
          activeOpacity={0.8}
        >
          <View style={styles.bannerLeft}>
            <View style={styles.bannerIconWrapper}>
              <AppIcon name="calendar" size={20} color="#38BDF8" />
            </View>
            <View>
              <Text style={styles.bannerTitle}>Lịch hẹn của tôi</Text>
              <Text style={styles.bannerSub}>Xem và quản lý lịch cắt tóc đã đặt</Text>
            </View>
          </View>
          <AppIcon name="arrow-right" size={14} color="#38BDF8" />
        </TouchableOpacity>

        {/* Section: Dịch vụ nổi bật */}
        <View style={styles.sectionHeader}>
          <View>
            <Text style={styles.sectionTitle}>Dịch vụ nổi bật</Text>
            <Text style={styles.sectionSubtitle}>Dịch vụ được yêu thích nhất</Text>
          </View>
          <TouchableOpacity onPress={onSeeAllServices} activeOpacity={0.7}>
            <Text style={styles.seeAllText}>Xem tất cả ›</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.gridContainer}>
          {featuredServices.map((service) => (
            <TouchableOpacity
              key={service.id}
              style={styles.serviceCard}
              onPress={() => onSelectService(service)}
              activeOpacity={0.75}
            >
              <View style={styles.servicePhotoBox}>
                {service.imageUrl ? (
                  <Image
                    source={{ uri: service.imageUrl }}
                    style={styles.servicePhotoImg}
                    resizeMode="cover"
                  />
                ) : (
                  <Text style={styles.servicePhotoPlaceholder}>
                    Chưa có hình ảnh
                  </Text>
                )}
              </View>
              <Text style={styles.serviceName} numberOfLines={1}>
                {service.name}
              </Text>
              <Text style={styles.serviceDuration}>⏱ {service.durationMinutes} phút</Text>
              <Text style={styles.servicePrice}>{service.priceFormatted}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Section: Kiểu tóc được yêu thích */}
        <View style={[styles.sectionHeader, { marginTop: 22 }]}>
          <View>
            <Text style={styles.sectionTitle}>Kiểu tóc được yêu thích</Text>
            <Text style={styles.sectionSubtitle}>Xu hướng hot nhất tháng này</Text>
          </View>
          <TouchableOpacity onPress={onSeeAllHairstyles} activeOpacity={0.7}>
            <Text style={styles.seeAllText}>Xem tất cả ›</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.gridContainer}>
          {popularHairstyles.map((hair) => (
            <TouchableOpacity
              key={hair.id}
              style={styles.hairCard}
              onPress={() => onSelectHairstyle(hair)}
              activeOpacity={0.75}
            >
              <View style={styles.hairAvatarBox}>
                <HairstyleAvatar
                  uri={hair.imageUrl}
                  type={hair.avatarType}
                  size={90}
                />
              </View>
              <Text style={styles.hairName} numberOfLines={1}>
                {hair.name}
              </Text>
              <Text style={styles.hairSubtitle} numberOfLines={1}>
                {hair.subtitle}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#050B17',
  },
  navBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#122038',
  },
  iconButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#0E1A2E',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#1D2E4D',
  },
  hamburger: {
    gap: 4,
    alignItems: 'flex-start',
  },
  hamburgerLine: {
    width: 18,
    height: 2,
    backgroundColor: '#FFFFFF',
    borderRadius: 1,
  },
  navTitle: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '800',
  },
  bellIcon: {
    fontSize: 16,
  },
  badgeDot: {
    position: 'absolute',
    top: 7,
    right: 8,
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#38BDF8',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 36,
  },
  heroCard: {
    backgroundColor: '#0E1E38',
    borderRadius: 22,
    padding: 20,
    borderWidth: 1,
    borderColor: '#1E365E',
    marginBottom: 18,
  },
  heroBadge: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(56, 189, 248, 0.15)',
    borderWidth: 1,
    borderColor: '#38BDF8',
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginBottom: 12,
  },
  heroBadgeText: {
    color: '#38BDF8',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  heroTitle: {
    color: '#FFFFFF',
    fontSize: 21,
    fontWeight: '800',
    lineHeight: 28,
    marginBottom: 8,
  },
  heroDesc: {
    color: '#94A3B8',
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 18,
  },
  heroActions: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 20,
  },
  primaryBtn: {
    flex: 1.2,
    backgroundColor: '#3B82F6',
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#3B82F6',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 4,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  secondaryBtn: {
    flex: 1.3,
    backgroundColor: '#162847',
    borderWidth: 1,
    borderColor: '#254473',
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    color: '#60A5FA',
    fontSize: 13,
    fontWeight: '700',
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#09152A',
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: '#172B4D',
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
  },
  statNumber: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
    marginBottom: 2,
  },
  statLabel: {
    color: '#8C9BB5',
    fontSize: 11,
    fontWeight: '600',
  },
  statDivider: {
    width: 1,
    height: 24,
    backgroundColor: '#1E3259',
  },
  myAppointmentsBanner: {
    backgroundColor: '#0D1E3A',
    borderWidth: 1,
    borderColor: '#204075',
    borderRadius: 16,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  bannerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  bannerIconWrapper: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: 'rgba(56, 189, 248, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.3)',
  },
  bannerIcon: {
    fontSize: 22,
  },
  bannerTitle: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '700',
    marginBottom: 2,
  },
  bannerSub: {
    color: '#94A3B8',
    fontSize: 11.5,
  },
  bannerArrow: {
    color: '#38BDF8',
    fontSize: 22,
    fontWeight: '700',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  sectionTitle: {
    color: '#FFFFFF',
    fontSize: 16.5,
    fontWeight: '800',
    marginBottom: 2,
  },
  sectionSubtitle: {
    color: '#8C9BB5',
    fontSize: 12,
  },
  seeAllText: {
    color: '#60A5FA',
    fontSize: 12.5,
    fontWeight: '700',
  },
  gridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: GRID_GAP,
  },
  serviceCard: {
    width: CARD_WIDTH,
    backgroundColor: '#0C182E',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: '#192C4D',
  },
  servicePhotoBox: {
    width: '100%',
    height: 92,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#12223D',
    marginBottom: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  servicePhotoImg: {
    width: '100%',
    height: '100%',
  },
  servicePhotoPlaceholder: {
    color: '#8E9CAE',
    fontSize: 11,
    fontWeight: '600',
  },
  serviceIconRow: {
    marginBottom: 10,
  },
  serviceName: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 4,
  },
  serviceDuration: {
    color: '#8C9BB5',
    fontSize: 11.5,
    marginBottom: 8,
  },
  servicePrice: {
    color: '#38BDF8',
    fontSize: 14,
    fontWeight: '800',
  },
  hairCard: {
    width: CARD_WIDTH,
    backgroundColor: '#0C182E',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: '#192C4D',
    alignItems: 'center',
  },
  hairAvatarBox: {
    width: '100%',
    height: 105,
    backgroundColor: '#12223D',
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
    overflow: 'hidden',
  },
  hairName: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 2,
  },
  hairSubtitle: {
    color: '#8C9BB5',
    fontSize: 11,
    textAlign: 'center',
  },
});


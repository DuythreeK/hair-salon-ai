import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  SafeAreaView,
  StatusBar,
  Alert,
} from 'react-native';
import { ServiceItem } from '../types/service';
import { useToast } from '../components/Toast';
import { useDialog } from '../components/CustomDialog';
import { AppIcon } from '../components/AppIcon';

interface ServiceDetailScreenProps {
  service?: ServiceItem | null;
  onBack: () => void;
  onBookPress?: (service: ServiceItem) => void;
  onNotificationPress?: () => void;
  hasUnreadNotifications?: boolean;
}

// Hairstyle model avatar rendered using pure React Native Views (100% native compatible)
const HairAvatar: React.FC<{ variant: number; size?: number }> = ({ variant, size = 160 }) => {
  const scale = size / 160;

  return (
    <View style={[styles.avatarBox, { width: size, height: size, transform: [{ scale }] }]}>
      {/* Body / Blue Shirt */}
      <View style={styles.avatarBody} />
      {/* Neck */}
      <View style={styles.avatarNeck} />

      {/* HAIRSTYLE 1: Wavy Curly Brown with Headband (Matching screenshot) */}
      {variant === 1 && (
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          {/* Hair curls left */}
          <View style={[styles.curlLobe, { top: 30, left: 24, width: 34, height: 34 }]} />
          <View style={[styles.curlLobe, { top: 52, left: 14, width: 36, height: 36 }]} />
          <View style={[styles.curlLobe, { top: 78, left: 12, width: 36, height: 36 }]} />
          <View style={[styles.curlLobe, { top: 104, left: 20, width: 32, height: 32 }]} />
          <View style={[styles.curlLobe, { top: 124, left: 34, width: 26, height: 26 }]} />

          {/* Hair curls right */}
          <View style={[styles.curlLobe, { top: 30, right: 24, width: 34, height: 34 }]} />
          <View style={[styles.curlLobe, { top: 52, right: 14, width: 36, height: 36 }]} />
          <View style={[styles.curlLobe, { top: 78, right: 12, width: 36, height: 36 }]} />
          <View style={[styles.curlLobe, { top: 104, right: 20, width: 32, height: 32 }]} />
          <View style={[styles.curlLobe, { top: 124, right: 34, width: 26, height: 26 }]} />

          {/* Top hair crown */}
          <View style={styles.hairCrown1} />
        </View>
      )}

      {/* HAIRSTYLE 2: Long Straight Black */}
      {variant === 2 && (
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <View style={styles.hairLongBlackL} />
          <View style={styles.hairLongBlackR} />
          <View style={styles.hairCrown2} />
        </View>
      )}

      {/* HAIRSTYLE 3: Shoulder-Length Straight Brown */}
      {variant === 3 && (
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <View style={styles.hairMedBrownL} />
          <View style={styles.hairMedBrownR} />
          <View style={styles.hairCrown3} />
        </View>
      )}

      {/* HAIRSTYLE 4: Bun with Purple Scrunchie */}
      {variant === 4 && (
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <View style={styles.hairBunTop} />
          <View style={styles.hairBunScrunchie} />
          <View style={styles.hairCrown4} />
        </View>
      )}

      {/* Face */}
      <View style={styles.avatarFace}>
        {/* Headband for Style 1 */}
        {variant === 1 && <View style={styles.headbandArc} />}

        {/* Bangs */}
        <View
          style={[
            styles.bangsBase,
            { backgroundColor: variant === 2 ? '#181E29' : '#5C351B' },
          ]}
        />

        {/* Cheeks */}
        <View style={[styles.blushDot, { left: 10 }]} />
        <View style={[styles.blushDot, { right: 10 }]} />

        {/* Eyes */}
        <View style={styles.eyesRow}>
          <View style={styles.eye} />
          <View style={styles.eye} />
        </View>

        {/* Smile */}
        <View style={styles.smileMouth} />
      </View>
    </View>
  );
};

export const ServiceDetailScreen: React.FC<ServiceDetailScreenProps> = ({
  service,
  onBack,
  onBookPress,
  onNotificationPress,
  hasUnreadNotifications = false,
}) => {
  const toast = useToast();
  const dialog = useDialog();
  const [selectedVariant, setSelectedVariant] = useState<number>(1);

  // Default values matching the mockup if none passed
  const serviceName = service?.name || 'Uốn tóc tóc';
  const categoryTitle = service?.categoryName || 'Uốn - Duỗi';
  const priceDisplay = service?.priceFormatted || '800.000đ';
  const durationDisplay = `${service?.durationMinutes || 120} phút`;
  const warrantyDisplay = '14 ngày';
  const description =
    service?.description ||
    'Dịch vụ uốn tóc sử dụng sản phẩm cao cấp, bảo vệ cấu trúc tóc, giữ nếp lâu và tạo độ bồng bềnh tự nhiên.';

  const processSteps = [
    'Tư vấn & kiểm tra tình trạng tóc',
    'Gội & xử lý tóc',
    'Uốn và định hình',
    'Dưỡng và tạo kiểu hoàn thiện',
  ];

  const handleBooking = () => {
    if (onBookPress && service) {
      onBookPress(service);
    } else {
      toast.success(
        'Đặt lịch thành công',
        `Bạn đã đặt dịch vụ "${serviceName}". Salon sẽ liên hệ xác nhận trong ít phút!`,

      );
    }
  };

  const handleViewStaff = () => {
    dialog.alert(
      'Stylist phù hợp',
      'Đội ngũ Stylist chuyên nghiệp:\n\n• Alex Tuấn - Master Uốn sóng (8 năm KN)\n• Linh Thảo - Chuyên gia phục hồi Keratin\n• Ken Hoàng - Senior Stylist tạo kiểu',

    );
  };

  return (
    <View style={styles.safeArea}>
      <StatusBar barStyle="light-content" />

      {/* Top Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.iconButton} onPress={onBack} activeOpacity={0.7}>
          <Text style={styles.backIconText}>‹</Text>
        </TouchableOpacity>

        <Text style={styles.headerTitle}>Dịch vụ</Text>

        <TouchableOpacity
          style={styles.iconButton}
          onPress={
            onNotificationPress ||
            (() =>
              toast.info(
                'Bạn có ưu đãi 20% cho dịch vụ uốn & nhuộm!',
                'Ưu đãi salon',
              ))
          }
          activeOpacity={0.7}
        >
          <AppIcon name="bell" size={18} color="#94A3B8" />
          {hasUnreadNotifications && <View style={styles.notificationBadge} />}
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* 1. Large Hero Visual Card */}
        <View style={styles.heroCard}>
          <HairAvatar variant={selectedVariant} size={170} />
        </View>

        {/* 2. Four Hairstyle Variant Selector (Matching screenshot) */}
        <View style={styles.variantRow}>
          {[1, 2, 3, 4].map((v) => (
            <TouchableOpacity
              key={v}
              style={[styles.variantCard, selectedVariant === v && styles.variantCardActive]}
              onPress={() => setSelectedVariant(v)}
              activeOpacity={0.8}
            >
              <HairAvatar variant={v} size={54} />
            </TouchableOpacity>
          ))}
        </View>

        {/* 3. Main Information Card */}
        <View style={styles.infoCard}>
          {/* Badge Tag */}
          <View style={styles.badgeTag}>
            <Text style={styles.badgeText}>{categoryTitle}</Text>
          </View>

          {/* Service Title */}
          <Text style={styles.serviceTitle}>{serviceName}</Text>

          {/* Ratings */}
          <View style={styles.ratingRow}>
            <Text style={styles.starsText}>★★★★★</Text>
            <Text style={styles.ratingText}>4.8 (126 đánh giá)</Text>
          </View>

          {/* Description */}
          <Text style={styles.descriptionText}>{description}</Text>

          {/* 3 Stats: Giá | Thời gian | Bảo hành */}
          <View style={styles.statsRow}>
            <View style={styles.statCol}>
              <Text style={styles.statLabel}>Giá</Text>
              <Text style={styles.priceValue}>{priceDisplay}</Text>
            </View>
            <View style={styles.statCol}>
              <Text style={styles.statLabel}>Thời gian</Text>
              <Text style={styles.statValue}>{durationDisplay}</Text>
            </View>
            <View style={styles.statCol}>
              <Text style={styles.statLabel}>Bảo hành</Text>
              <Text style={styles.statValue}>{warrantyDisplay}</Text>
            </View>
          </View>

          {/* Quy trình Section */}
          <View style={styles.processSection}>
            <Text style={styles.processHeader}>Quy trình</Text>
            {processSteps.map((step, idx) => (
              <View key={idx} style={styles.processRow}>
                <View style={styles.processBullet} />
                <Text style={styles.processText}>{step}</Text>
              </View>
            ))}
          </View>

          {/* Action Buttons */}
          <View style={styles.actionButtons}>
            <TouchableOpacity style={styles.mainBookButton} onPress={handleBooking} activeOpacity={0.85}>
              <Text style={styles.mainBookButtonText}>Đặt lịch dịch vụ này</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.viewStaffButton} onPress={handleViewStaff} activeOpacity={0.85}>
              <Text style={styles.viewStaffButtonText}>Xem nhân viên phù hợp</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>

      {/* Floating Action Button */}
      <TouchableOpacity style={styles.fabButton} onPress={handleBooking} activeOpacity={0.9}>
        <Text style={styles.fabIcon}>✂</Text>
        <Text style={styles.fabText}>Đặt lịch</Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#0A1325',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    height: 52,
    borderBottomWidth: 1,
    borderBottomColor: '#122038',
  },
  iconButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#13233C',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#1D304E',
  },
  backIconText: {
    color: '#FFFFFF',
    fontSize: 24,
    fontWeight: '700',
    lineHeight: 28,
  },
  headerTitle: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  bellIcon: {
    fontSize: 16,
  },
  notificationBadge: {
    position: 'absolute',
    top: 8,
    right: 9,
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#EAB308',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 85,
  },
  // Hero Visual Card
  heroCard: {
    backgroundColor: '#162646',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#20355D',
    height: 220,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 4,
  },
  // Hairstyle Avatar Native Elements
  avatarBox: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  avatarBody: {
    position: 'absolute',
    bottom: 0,
    width: 105,
    height: 58,
    borderTopLeftRadius: 52,
    borderTopRightRadius: 52,
    backgroundColor: '#3B82F6',
  },
  avatarNeck: {
    position: 'absolute',
    bottom: 44,
    width: 22,
    height: 20,
    borderRadius: 4,
    backgroundColor: '#FED4B4',
  },
  avatarFace: {
    position: 'absolute',
    top: 48,
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: '#FED4B4',
    alignItems: 'center',
    justifyContent: 'center',
  },
  blushDot: {
    position: 'absolute',
    top: 44,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#FCA5A5',
    opacity: 0.4,
  },
  eyesRow: {
    flexDirection: 'row',
    gap: 22,
    marginTop: 6,
  },
  eye: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#2A1A10',
  },
  smileMouth: {
    width: 22,
    height: 11,
    borderBottomLeftRadius: 11,
    borderBottomRightRadius: 11,
    borderWidth: 2.5,
    borderColor: '#8B4232',
    borderTopWidth: 0,
    marginTop: 7,
  },
  bangsBase: {
    position: 'absolute',
    top: 0,
    width: 64,
    height: 18,
    borderBottomLeftRadius: 14,
    borderBottomRightRadius: 14,
  },
  headbandArc: {
    position: 'absolute',
    top: -5,
    width: 68,
    height: 16,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    borderWidth: 5,
    borderColor: '#D3A57E',
    borderBottomWidth: 0,
    zIndex: 10,
  },
  curlLobe: {
    position: 'absolute',
    borderRadius: 20,
    backgroundColor: '#5C351B',
  },
  hairCrown1: {
    position: 'absolute',
    top: 22,
    left: 36,
    width: 88,
    height: 72,
    borderRadius: 44,
    backgroundColor: '#5C351B',
  },
  hairLongBlackL: {
    position: 'absolute',
    top: 40,
    left: 28,
    width: 30,
    height: 110,
    borderTopLeftRadius: 16,
    borderBottomLeftRadius: 12,
    backgroundColor: '#181E29',
  },
  hairLongBlackR: {
    position: 'absolute',
    top: 40,
    right: 28,
    width: 30,
    height: 110,
    borderTopRightRadius: 16,
    borderBottomRightRadius: 12,
    backgroundColor: '#181E29',
  },
  hairCrown2: {
    position: 'absolute',
    top: 26,
    left: 38,
    width: 84,
    height: 70,
    borderRadius: 42,
    backgroundColor: '#181E29',
  },
  hairMedBrownL: {
    position: 'absolute',
    top: 45,
    left: 30,
    width: 26,
    height: 80,
    borderTopLeftRadius: 14,
    backgroundColor: '#4E2A15',
  },
  hairMedBrownR: {
    position: 'absolute',
    top: 45,
    right: 30,
    width: 26,
    height: 80,
    borderTopRightRadius: 14,
    backgroundColor: '#4E2A15',
  },
  hairCrown3: {
    position: 'absolute',
    top: 28,
    left: 38,
    width: 84,
    height: 68,
    borderRadius: 42,
    backgroundColor: '#4E2A15',
  },
  hairBunTop: {
    position: 'absolute',
    top: 8,
    left: 56,
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#4E2A15',
  },
  hairBunScrunchie: {
    position: 'absolute',
    top: 24,
    left: 64,
    width: 32,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#7C3AED',
  },
  hairCrown4: {
    position: 'absolute',
    top: 32,
    left: 40,
    width: 80,
    height: 64,
    borderRadius: 40,
    backgroundColor: '#4E2A15',
  },
  // Variant Row
  variantRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 16,
    gap: 8,
  },
  variantCard: {
    flex: 1,
    height: 74,
    backgroundColor: '#162646',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#20355D',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  variantCardActive: {
    borderColor: '#3B82F6',
    borderWidth: 2,
    backgroundColor: '#1A315E',
  },
  // Info Card
  infoCard: {
    backgroundColor: '#101C33',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#1B2F50',
    padding: 20,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 4,
  },
  badgeTag: {
    alignSelf: 'flex-start',
    backgroundColor: '#2563EB',
    paddingHorizontal: 12,
    paddingVertical: 4.5,
    borderRadius: 14,
    marginBottom: 10,
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  serviceTitle: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.2,
    marginBottom: 8,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 14,
  },
  starsText: {
    color: '#F59E0B',
    fontSize: 15,
    letterSpacing: 2,
  },
  ratingText: {
    color: '#94A3B8',
    fontSize: 13,
    fontWeight: '500',
  },
  descriptionText: {
    color: '#94A3B8',
    fontSize: 13.5,
    lineHeight: 20,
    marginBottom: 20,
  },
  // 3 Stats
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: '#1B2B48',
    paddingBottom: 18,
    marginBottom: 20,
  },
  statCol: {
    flex: 1,
  },
  statLabel: {
    color: '#8E9CAE',
    fontSize: 12,
    marginBottom: 4,
  },
  priceValue: {
    color: '#38BDF8',
    fontSize: 18,
    fontWeight: '800',
  },
  statValue: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '800',
  },
  // Process
  processSection: {
    marginBottom: 22,
  },
  processHeader: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 12,
  },
  processRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    marginBottom: 8,
  },
  processBullet: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: '#60A5FA',
  },
  processText: {
    color: '#CAD5E2',
    fontSize: 13.5,
  },
  // Buttons
  actionButtons: {
    gap: 10,
  },
  mainBookButton: {
    backgroundColor: '#3B82F6',
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: 'center',
    shadowColor: '#3B82F6',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 3,
  },
  mainBookButtonText: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '700',
  },
  viewStaffButton: {
    backgroundColor: '#111E36',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#233D6B',
    paddingVertical: 12,
    alignItems: 'center',
  },
  viewStaffButtonText: {
    color: '#93C5FD',
    fontSize: 13.5,
    fontWeight: '600',
  },
  // FAB
  fabButton: {
    position: 'absolute',
    bottom: 20,
    right: 18,
    backgroundColor: '#3B82F6',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 26,
    shadowColor: '#3B82F6',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.45,
    shadowRadius: 10,
    elevation: 6,
  },
  fabIcon: {
    color: '#FFFFFF',
    fontSize: 15,
  },
  fabText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
});

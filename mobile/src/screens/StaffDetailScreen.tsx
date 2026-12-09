import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  StatusBar,
} from 'react-native';
import axios from 'axios';
import { SpecializedHairStyle, StaffDetail, StaffItem } from '../types/staff';
import { HairStyleItem } from '../types/hairstyle';
import { StaffAvatar } from '../components/StaffAvatar';
import { HairstyleAvatar } from '../components/HairstyleAvatar';
import { AppIcon } from '../components/AppIcon';
import { API_BASE_URL } from '../services/api';

interface StaffDetailScreenProps {
  staffItem: StaffItem;
  onBack: () => void;
  onBookStaff: (staff: StaffItem) => void;
  onSelectHairStyle?: (hairStyle: HairStyleItem) => void;
  onNotificationPress?: () => void;
  hasUnreadNotifications?: boolean;
}

const formatCurrency = (val?: number | null): string => {
  const num = Number(val || 150000);
  return `${num.toLocaleString('vi-VN')}đ`;
};

export const StaffDetailScreen: React.FC<StaffDetailScreenProps> = ({
  staffItem,
  onBack,
  onBookStaff,
  onSelectHairStyle,
  onNotificationPress,
  hasUnreadNotifications = false,
}) => {
  const [staff, setStaff] = useState<StaffDetail | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const fetchStaffDetail = useCallback(async () => {
    setIsLoading(true);
    try {
      const response = await axios.get(`${API_BASE_URL}/staffs/${staffItem.id}`, {
        timeout: 4500,
      });
      if (response.data) {
        const d = response.data;
        let hairStylesList: SpecializedHairStyle[] = Array.isArray(
          d.specializedHairStyles,
        )
          ? d.specializedHairStyles
          : Array.isArray(d.hairStyles)
          ? d.hairStyles
          : staffItem.specializedHairStyles || [];

        if (
          hairStylesList.length === 0 &&
          Array.isArray(d.skillHairStyleIds) &&
          d.skillHairStyleIds.length > 0
        ) {
          try {
            const hsRes = await axios.get(`${API_BASE_URL}/hair-styles`, {
              params: { limit: 100 },
              timeout: 4500,
            });
            const hsList = Array.isArray(hsRes.data)
              ? hsRes.data
              : Array.isArray(hsRes.data?.data)
              ? hsRes.data.data
              : [];
            const idSet = new Set(d.skillHairStyleIds.map((x: any) => String(x)));
            hairStylesList = hsList
              .filter((hs: any) => idSet.has(String(hs.id)))
              .map((hs: any) => ({
                id: String(hs.id),
                name: hs.name,
                imageUrl: hs.imageUrl || null,
                description: hs.description || null,
                genderCategory: hs.genderCategory || null,
                priceFrom: hs.priceFrom != null ? Number(hs.priceFrom) : null,
                ratingAvg: hs.ratingAvg != null ? Number(hs.ratingAvg) : null,
              }));
          } catch {
            // Ignore fallback error
          }
        }

        let servicesList = Array.isArray(d.specializedServices)
          ? d.specializedServices
          : staffItem.specializedServices || [];

        if (
          servicesList.length === 0 &&
          Array.isArray(d.skillServiceIds) &&
          d.skillServiceIds.length > 0
        ) {
          try {
            const svcRes = await axios.get(`${API_BASE_URL}/services`, {
              params: { page: 1, limit: 100 },
              timeout: 4500,
            });
            const rawSvcs = Array.isArray(svcRes.data)
              ? svcRes.data
              : Array.isArray(svcRes.data?.data)
              ? svcRes.data.data
              : [];
            const svcIdSet = new Set(d.skillServiceIds.map((x: any) => String(x)));
            servicesList = rawSvcs
              .filter((s: any) => svcIdSet.has(String(s.id)))
              .map((s: any) => ({
                id: String(s.id),
                name: s.name,
                category: s.category || null,
                price: Number(s.price || 0),
                durationMinutes: Number(s.durationMinutes || 45),
              }));
          } catch {
            // Ignore fallback error
          }
        }

        const detailData: StaffDetail = {
          id: String(d.id),
          userId: d.userId ? String(d.userId) : staffItem.userId,
          fullName: d.fullName || staffItem.fullName,
          title: d.title || d.bio || d.roleTitle || staffItem.title,
          bio: d.bio || staffItem.bio || '',
          email: d.email || staffItem.email || '',
          phoneNumber: d.phoneNumber || staffItem.phoneNumber || '',
          avatarType: staffItem.avatarType,
          avatarUrl: d.avatarUrl || staffItem.avatarUrl || null,
          experienceYears: Number(
            d.experienceYears ?? staffItem.experienceYears ?? 0,
          ),
          ratingAvg: Number(d.ratingAvg ?? staffItem.ratingAvg ?? 4.8),
          reviewCount: Number(d.reviewCount ?? staffItem.reviewCount ?? 0),
          appointmentCount: String(
            d.appointmentCount ?? staffItem.appointmentCount ?? 0,
          ),
          availabilityStatusText: d.availabilityStatusText || '',
          specializedHairStyles: hairStylesList,
          hairStyles: hairStylesList,
          specializedServices: servicesList,
          recentReviews: Array.isArray(d.recentReviews)
            ? d.recentReviews
            : staffItem.recentReviews || [],
        };
        setStaff(detailData);
      } else {
        throw new Error('Empty response');
      }
    } catch {
      setStaff({
        ...staffItem,
        hairStyles: staffItem.specializedHairStyles || [],
        recentReviews: staffItem.recentReviews || [],
      });
    } finally {
      setIsLoading(false);
    }
  }, [staffItem]);

  useEffect(() => {
    fetchStaffDetail();
  }, [fetchStaffDetail]);

  const getFirstName = (fullName: string) => {
    const parts = fullName.trim().split(' ');
    return parts[parts.length - 1] || fullName;
  };

  const handleOpenHairStyle = (hs: SpecializedHairStyle) => {
    if (!onSelectHairStyle) return;
    const genderCategory =
      hs.genderCategory === 'MALE' ||
      hs.genderCategory === 'FEMALE' ||
      hs.genderCategory === 'UNISEX'
        ? hs.genderCategory
        : 'UNISEX';
    const genderLabel =
      genderCategory === 'MALE'
        ? 'Tóc nam'
        : genderCategory === 'FEMALE'
        ? 'Tóc nữ'
        : 'Unisex';
    const priceNum = Number(hs.priceFrom || 150000);
    const mapped: HairStyleItem = {
      id: String(hs.id),
      name: hs.name,
      genderCategory,
      genderLabel,
      lengthCategory: 'MEDIUM',
      lengthLabel: 'Tóc trung bình',
      subtitle: `${genderLabel} · Chuyên môn ${currentStaff.fullName}`,
      tagLabel: genderLabel,
      faceShape: 'Mọi khuôn mặt',
      lengthDetail: 'Tùy chỉnh theo khuôn mặt',
      description:
        hs.description ||
        `Kiểu tóc ${hs.name} được thực hiện chuyên môn bởi ${currentStaff.fullName}.`,
      imageUrl: hs.imageUrl || undefined,
      avatarType: 'layer_nu',
      priceFrom: priceNum,
      priceFromFormatted: formatCurrency(priceNum),
      relatedServices: (currentStaff.specializedServices || []).map((s) => s.name),
      experiencedStaff: [
        {
          id: currentStaff.id,
          name: currentStaff.fullName,
          avatarColor: '#3B82F6',
          hairType: 'default',
        },
      ],
    };
    onSelectHairStyle(mapped);
  };

  const currentStaff: StaffDetail = staff || {
    ...staffItem,
    hairStyles: staffItem.specializedHairStyles || [],
    recentReviews: staffItem.recentReviews || [],
  };

  const hairStylesToDisplay =
    currentStaff.hairStyles && currentStaff.hairStyles.length > 0
      ? currentStaff.hairStyles
      : currentStaff.specializedHairStyles || [];

  const specializedServices = currentStaff.specializedServices || [];

  // Build 2-column rows so odd count keeps exact 50% card width
  const hairStyleRows: Array<Array<SpecializedHairStyle | null>> = [];
  for (let i = 0; i < hairStylesToDisplay.length; i += 2) {
    hairStyleRows.push([
      hairStylesToDisplay[i],
      hairStylesToDisplay[i + 1] ?? null,
    ]);
  }

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />

      {/* Top Bar */}
      <View style={styles.topBar}>
        <TouchableOpacity
          style={styles.topIconBtn}
          onPress={onBack}
          activeOpacity={0.7}
        >
          <AppIcon name="chevron-left" size={18} color="#E2E8F0" />
        </TouchableOpacity>
        <Text style={styles.screenTitle}>Hồ sơ nhân viên</Text>
        <TouchableOpacity
          style={styles.topIconBtn}
          onPress={onNotificationPress}
          activeOpacity={0.7}
        >
          <AppIcon name="bell" size={18} color="#94A3B8" />
          {hasUnreadNotifications && <View style={styles.notifDot} />}
        </TouchableOpacity>
      </View>

      {isLoading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#3B82F6" />
          <Text style={styles.loadingText}>
            Đang tải thông tin nhân viên...
          </Text>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Main Profile Card */}
          <View style={styles.profileCard}>
            <StaffAvatar
              type={currentStaff.avatarType}
              avatarUrl={currentStaff.avatarUrl}
              size={100}
            />

            <Text style={styles.staffName}>{currentStaff.fullName}</Text>
            <Text style={styles.staffTitle}>{currentStaff.title}</Text>

            {/* Stars & rating count */}
            <View style={styles.ratingRow}>
              <AppIcon name="star" size={13} color="#FBBF24" />
              <Text style={styles.ratingNumber}>
                {Number(currentStaff.ratingAvg).toFixed(1)}{' '}
                <Text style={styles.reviewCountText}>
                  ({currentStaff.reviewCount} đánh giá)
                </Text>
              </Text>
            </View>

            {/* Stats row: Kinh nghiệm, Kiểu tóc chuyên môn, Lịch hẹn */}
            <View style={styles.statsRow}>
              <View style={styles.statCol}>
                <Text style={styles.statLabel}>Kinh nghiệm</Text>
                <Text style={styles.statValue}>
                  {currentStaff.experienceYears} năm
                </Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statCol}>
                <Text style={styles.statLabel}>Kiểu tóc</Text>
                <Text style={styles.statValue}>
                  {hairStylesToDisplay.length} kiểu
                </Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statCol}>
                <Text style={styles.statLabel}>Lịch hẹn</Text>
                <Text style={styles.statValue}>
                  {currentStaff.appointmentCount}
                </Text>
              </View>
            </View>

            {/* Primary Action Button */}
            {/* <TouchableOpacity
              style={styles.bookStaffBtn}
              onPress={() => onBookStaff(currentStaff)}
              activeOpacity={0.85}
            >
              <AppIcon name="calendar" size={16} color="#FFFFFF" />
              <Text style={styles.bookStaffBtnText}>
                Đặt lịch với {getFirstName(currentStaff.fullName)}
              </Text>
            </TouchableOpacity> */}
          </View>

          {/* Giới thiệu & Liên hệ Card */}
          <View style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Giới thiệu & Chuyên môn</Text>
            <Text style={styles.bioText}>
              {currentStaff.bio ||
                'Stylist giàu kinh nghiệm, tận tâm tư vấn kiểu tóc phù hợp với từng khuôn mặt.'}
            </Text>

            {specializedServices.length > 0 && (
              <View style={styles.servicesWrap}>
                <Text style={styles.subSectionLabel}>Dịch vụ đảm nhận</Text>
                <View style={styles.serviceChipsRow}>
                  {specializedServices.map((svc) => (
                    <View key={svc.id} style={styles.serviceChip}>
                      <Text style={styles.serviceChipText}>{svc.name}</Text>
                    </View>
                  ))}
                </View>
              </View>
            )}
          </View>

          {/* Kiểu tóc chuyên môn Card */}
          <View style={styles.sectionCard}>
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.sectionTitle}>
                Kiểu tóc chuyên môn ({hairStylesToDisplay.length})
              </Text>
              {onSelectHairStyle && hairStylesToDisplay.length > 0 && (
                <Text style={styles.sectionHint}>Chạm để xem chi tiết</Text>
              )}
            </View>

            {hairStylesToDisplay.length === 0 ? (
              <Text style={styles.emptySubText}>
                Nhân viên chưa cập nhật danh sách kiểu tóc chuyên môn.
              </Text>
            ) : (
              <View style={styles.hairstylesGrid}>
                {hairStyleRows.map((row, rowIdx) => (
                  <View key={rowIdx} style={styles.hairstyleRow}>
                    {row.map((hs, colIdx) =>
                      hs ? (
                        <TouchableOpacity
                          key={hs.id}
                          style={styles.hairStyleCard}
                          activeOpacity={0.85}
                          onPress={() => handleOpenHairStyle(hs)}
                          disabled={!onSelectHairStyle}
                        >
                          <View style={styles.hairStyleImageWrap}>
                            <HairstyleAvatar
                              uri={hs.imageUrl || null}
                              type="layer_nu"
                              size={128}
                            />
                          </View>
                          <View style={styles.hairStyleMeta}>
                            <Text style={styles.hairStyleName} numberOfLines={2}>
                              {hs.name}
                            </Text>
                            {hs.priceFrom != null && (
                              <Text style={styles.hairStylePrice}>
                                Từ {formatCurrency(hs.priceFrom)}
                              </Text>
                            )}
                          </View>
                        </TouchableOpacity>
                      ) : (
                        <View
                          key={`spacer-${rowIdx}-${colIdx}`}
                          style={styles.hairStyleSpacer}
                        />
                      ),
                    )}
                  </View>
                ))}
              </View>
            )}
          </View>

          {/* Đánh giá gần đây Card */}
          <View style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Đánh giá gần đây</Text>

            {currentStaff.recentReviews.length === 0 ? (
              <Text style={styles.emptySubText}>
                Chưa có đánh giá nào cho nhân viên này.
              </Text>
            ) : (
              currentStaff.recentReviews.map((rev, index) => (
                <View
                  key={rev.id || index}
                  style={[
                    styles.reviewItem,
                    index === currentStaff.recentReviews.length - 1 && {
                      borderBottomWidth: 0,
                      paddingBottom: 2,
                    },
                  ]}
                >
                  <View style={styles.reviewerAvatar}>
                    <Text style={styles.reviewerAvatarText}>
                      {rev.customerName ? rev.customerName.charAt(0) : 'K'}
                    </Text>
                  </View>

                  <View style={styles.reviewBody}>
                    <View style={styles.reviewHeaderRow}>
                      <Text style={styles.reviewerName}>
                        {rev.customerName}
                      </Text>
                      <View style={styles.reviewRatingPill}>
                        <AppIcon name="star" size={11} color="#FBBF24" />
                        <Text style={styles.reviewRatingNum}>
                          {Number(rev.rating ?? 5).toFixed(1)}
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.reviewComment}>
                      {rev.comment || 'Dịch vụ rất tốt!'}
                    </Text>
                  </View>
                </View>
              ))
            )}
          </View>
        </ScrollView>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#07101E',
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 10,
    backgroundColor: '#07101E',
  },
  topIconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#122038',
    justifyContent: 'center',
    alignItems: 'center',
  },
  notifDot: {
    position: 'absolute',
    top: 8,
    right: 9,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#EF4444',
  },
  screenTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 40,
    gap: 14,
  },
  profileCard: {
    backgroundColor: '#0E1B2E',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#192C4A',
    padding: 20,
    alignItems: 'center',
  },
  staffName: {
    fontSize: 20,
    fontWeight: '800',
    color: '#FFFFFF',
    marginTop: 12,
  },
  staffTitle: {
    fontSize: 13.5,
    color: '#8E9CAE',
    marginTop: 4,
    textAlign: 'center',
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
  },
  ratingNumber: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  reviewCountText: {
    color: '#64748B',
    fontWeight: '400',
  },
  statsRow: {
    flexDirection: 'row',
    width: '100%',
    backgroundColor: '#0A1322',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#15253F',
    marginTop: 16,
    paddingVertical: 12,
    alignItems: 'center',
  },
  statCol: {
    flex: 1,
    alignItems: 'center',
  },
  statDivider: {
    width: 1,
    height: 28,
    backgroundColor: '#1E3254',
  },
  statLabel: {
    fontSize: 11.5,
    color: '#8E9CAE',
    marginBottom: 4,
  },
  statValue: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  bookStaffBtn: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#3B82F6',
    borderRadius: 14,
    paddingVertical: 12,
    marginTop: 16,
  },
  bookStaffBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  sectionCard: {
    backgroundColor: '#0E1B2E',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#192C4A',
    padding: 16,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 15.5,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 6,
  },
  sectionHint: {
    fontSize: 11.5,
    color: '#38BDF8',
    fontWeight: '600',
    marginBottom: 6,
  },
  bioText: {
    fontSize: 13,
    color: '#94A3B8',
    lineHeight: 20,
  },
  servicesWrap: {
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#162846',
  },
  subSectionLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#CBD5E1',
    marginBottom: 8,
  },
  serviceChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  serviceChip: {
    backgroundColor: '#12223B',
    borderWidth: 1,
    borderColor: '#1F365B',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  serviceChipText: {
    color: '#CBD5E1',
    fontSize: 12,
    fontWeight: '600',
  },
  hairstylesGrid: {
    gap: 12,
  },
  hairstyleRow: {
    flexDirection: 'row',
    gap: 12,
  },
  hairStyleCard: {
    flex: 1,
    backgroundColor: '#091222',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#162846',
    overflow: 'hidden',
  },
  hairStyleSpacer: {
    flex: 1,
  },
  hairStyleImageWrap: {
    width: '100%',
    height: 132,
    backgroundColor: '#11203A',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  hairStyleMeta: {
    padding: 10,
  },
  hairStyleName: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700',
    lineHeight: 18,
  },
  hairStylePrice: {
    color: '#38BDF8',
    fontSize: 12,
    fontWeight: '700',
    marginTop: 4,
  },
  emptySubText: {
    color: '#64748B',
    fontSize: 13,
    lineHeight: 19,
  },
  reviewItem: {
    flexDirection: 'row',
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#162846',
  },
  reviewerAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#1E3A66',
    justifyContent: 'center',
    alignItems: 'center',
  },
  reviewerAvatarText: {
    color: '#38BDF8',
    fontSize: 15,
    fontWeight: '700',
  },
  reviewBody: {
    flex: 1,
  },
  reviewHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  reviewerName: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700',
  },
  reviewRatingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(251, 191, 36, 0.12)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  reviewRatingNum: {
    color: '#FBBF24',
    fontSize: 11.5,
    fontWeight: '700',
  },
  reviewComment: {
    color: '#8E9CAE',
    fontSize: 12.5,
    lineHeight: 18,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
  },
  loadingText: {
    color: '#8E9CAE',
    fontSize: 13.5,
  },
});

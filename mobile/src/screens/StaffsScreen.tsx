import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  StatusBar,
  RefreshControl,
} from 'react-native';
import axios from 'axios';
import { StaffItem } from '../types/staff';
import { StaffAvatar } from '../components/StaffAvatar';
import { AppIcon } from '../components/AppIcon';
import { API_BASE_URL } from '../services/api';

interface StaffsScreenProps {
  onSelectStaff: (staff: StaffItem) => void;
  onOpenBooking: () => void;
  onMenuPress?: () => void;
  onNotificationPress?: () => void;
  hasUnreadNotifications?: boolean;
}

const AVATAR_TYPES: Array<StaffItem['avatarType']> = [
  'minhanh',
  'quocbao',
  'thuha',
  'hoangnam',
  'ngoclan',
  'tuankiet',
];

export const StaffsScreen: React.FC<StaffsScreenProps> = ({
  onSelectStaff,
  onOpenBooking,
  onMenuPress,
  onNotificationPress,
  hasUnreadNotifications = false,
}) => {
  const [staffs, setStaffs] = useState<StaffItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fetchStaffs = useCallback(async (refresh = false) => {
    if (refresh) {
      setIsRefreshing(true);
    } else {
      setIsLoading(true);
    }
    setErrorMsg(null);

    try {
      const response = await axios.get(`${API_BASE_URL}/staffs`, {
        timeout: 5000,
      });
      const rawList = Array.isArray(response.data)
        ? response.data
        : Array.isArray(response.data?.data)
        ? response.data.data
        : [];

      // If running against an older backend instance that only returns skillHairStyleIds,
      // resolve full hairstyle records from /hair-styles so tags & thumbnails still appear.
      const needsHairStyleLookup = rawList.some(
        (item: any) =>
          (!Array.isArray(item.specializedHairStyles) ||
            item.specializedHairStyles.length === 0) &&
          Array.isArray(item.skillHairStyleIds) &&
          item.skillHairStyleIds.length > 0,
      );

      let hairStyleMap = new Map<string, any>();
      if (needsHairStyleLookup) {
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
          hsList.forEach((hs: any) => {
            hairStyleMap.set(String(hs.id), {
              id: String(hs.id),
              name: hs.name,
              imageUrl: hs.imageUrl || null,
              description: hs.description || null,
              genderCategory: hs.genderCategory || null,
              priceFrom: hs.priceFrom != null ? Number(hs.priceFrom) : null,
              ratingAvg: hs.ratingAvg != null ? Number(hs.ratingAvg) : null,
            });
          });
        } catch {
          // Ignore lookup error
        }
      }

      const apiStaffs: StaffItem[] = rawList.map((item: any, index: number) => {
        const directHairStyles = Array.isArray(item.specializedHairStyles)
          ? item.specializedHairStyles
          : Array.isArray(item.hairStyles)
          ? item.hairStyles
          : [];
        const resolvedHairStyles =
          directHairStyles.length > 0
            ? directHairStyles
            : Array.isArray(item.skillHairStyleIds)
            ? item.skillHairStyleIds
                .map((id: any) => hairStyleMap.get(String(id)))
                .filter(Boolean)
            : [];

        return {
          id: String(item.id),
          userId: item.userId ? String(item.userId) : undefined,
          fullName: item.fullName || `Nhân viên #${item.id}`,
          title: item.title || item.bio || item.roleTitle || 'Stylist',
          bio: item.bio || '',
          email: item.email || '',
          phoneNumber: item.phoneNumber || '',
          avatarType: AVATAR_TYPES[index % AVATAR_TYPES.length],
          avatarUrl: item.avatarUrl || null,
          experienceYears: Number(item.experienceYears || 0),
          ratingAvg: Number(item.ratingAvg || 4.8),
          reviewCount: Number(item.reviewCount || 0),
          appointmentCount: String(item.appointmentCount ?? 0),
          availabilityStatusText: item.availabilityStatusText || '',
          specializedHairStyles: resolvedHairStyles,
          specializedServices: Array.isArray(item.specializedServices)
            ? item.specializedServices
            : [],
          recentReviews: Array.isArray(item.recentReviews)
            ? item.recentReviews
            : [],
        };
      });

      setStaffs(apiStaffs);
    } catch {
      setErrorMsg('Không thể tải danh sách nhân viên từ máy chủ.');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchStaffs(false);
  }, [fetchStaffs]);

  const renderStaffCard = ({ item }: { item: StaffItem }) => {
    const hairStyleTags = item.specializedHairStyles || [];

    return (
      <TouchableOpacity
        style={styles.card}
        activeOpacity={0.88}
        onPress={() => onSelectStaff(item)}
      >
        <View style={styles.cardTopRow}>
          <View style={styles.avatarWrapper}>
            <StaffAvatar
              type={item.avatarType}
              avatarUrl={item.avatarUrl}
              size={66}
            />
          </View>

          <View style={styles.cardInfoCol}>
            <Text style={styles.staffName} numberOfLines={1}>
              {item.fullName}
            </Text>
            <Text style={styles.staffTitleExp} numberOfLines={2}>
              {item.title}
            </Text>

            <View style={styles.metaRow}>
              <View style={styles.metaPill}>
                <AppIcon name="star" size={11} color="#FBBF24" />
                <Text style={styles.metaStarText}>
                  {item.ratingAvg.toFixed(1)}
                </Text>
                {item.reviewCount > 0 && (
                  <Text style={styles.metaSubText}>({item.reviewCount})</Text>
                )}
              </View>
              <View style={styles.metaPill}>
                <AppIcon name="clock" size={11} color="#38BDF8" />
                <Text style={styles.metaExpText}>
                  {item.experienceYears} năm KN
                </Text>
              </View>
            </View>
          </View>
        </View>

        {/* Specialized Hairstyles Preview */}
        {hairStyleTags.length > 0 && (
          <View style={styles.specialtyBlock}>
            <Text style={styles.specialtyLabel}>
              Kiểu tóc chuyên môn ({hairStyleTags.length}):
            </Text>
            <View style={styles.tagsContainer}>
              {hairStyleTags.slice(0, 4).map((style) => (
                <View key={style.id} style={styles.tagPill}>
                  <Text style={styles.tagText}>{style.name}</Text>
                </View>
              ))}
              {hairStyleTags.length > 4 && (
                <View style={styles.tagPillMore}>
                  <Text style={styles.tagMoreText}>
                    +{hairStyleTags.length - 4}
                  </Text>
                </View>
              )}
            </View>
          </View>
        )}

        {/* View Profile Button */}
        <TouchableOpacity
          style={styles.viewProfileBtn}
          onPress={() => onSelectStaff(item)}
          activeOpacity={0.82}
        >
          <Text style={styles.viewProfileBtnText}>
            Xem hồ sơ & kiểu tóc chuyên môn
          </Text>
          <AppIcon name="arrow-right" size={14} color="#FFFFFF" />
        </TouchableOpacity>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />

      {/* Top Bar */}
      <View style={styles.topBar}>
        <TouchableOpacity
          style={styles.topIconBtn}
          onPress={onMenuPress}
          activeOpacity={0.7}
        >
          <AppIcon name="menu" size={18} color="#E2E8F0" />
        </TouchableOpacity>
        <Text style={styles.screenTitle}>Đội ngũ nhân viên</Text>
        <TouchableOpacity
          style={styles.topIconBtn}
          onPress={onNotificationPress}
          activeOpacity={0.7}
        >
          <AppIcon name="bell" size={18} color="#94A3B8" />
          {hasUnreadNotifications && <View style={styles.notifDot} />}
        </TouchableOpacity>
      </View>

      {/* Heading */}
      <View style={styles.headingBox}>
        <Text style={styles.headingTitle}>Stylist chuyên nghiệp</Text>
        <Text style={styles.headingSubtitle}>
          Xem hồ sơ, kinh nghiệm và các kiểu tóc chuyên môn của từng nhân viên
        </Text>
      </View>

      {/* Staff List */}
      {isLoading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#3B82F6" />
          <Text style={styles.loadingText}>Đang tải danh sách nhân viên...</Text>
        </View>
      ) : errorMsg ? (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyTitle}>{errorMsg}</Text>
          <TouchableOpacity
            style={styles.retryBtn}
            onPress={() => fetchStaffs(false)}
            activeOpacity={0.8}
          >
            <Text style={styles.retryBtnText}>Thử lại</Text>
          </TouchableOpacity>
        </View>
      ) : staffs.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyTitle}>Chưa có nhân viên nào</Text>
        </View>
      ) : (
        <FlatList
          data={staffs}
          renderItem={renderStaffCard}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={() => fetchStaffs(true)}
              tintColor="#3B82F6"
              colors={['#3B82F6']}
            />
          }
        />
      )}

      {/* Floating Action Button */}
      <TouchableOpacity
        style={styles.floatingBtn}
        onPress={onOpenBooking}
        activeOpacity={0.85}
      >
        <AppIcon name="scissors" size={16} color="#FFFFFF" />
        <Text style={styles.floatingBtnText}>Đặt lịch</Text>
      </TouchableOpacity>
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
  headingBox: {
    paddingHorizontal: 18,
    paddingTop: 6,
    paddingBottom: 12,
  },
  headingTitle: {
    fontSize: 21,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.3,
  },
  headingSubtitle: {
    fontSize: 13,
    color: '#8E9CAE',
    marginTop: 4,
    lineHeight: 18,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 110,
    gap: 14,
  },
  card: {
    backgroundColor: '#0E1B2E',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#192C4A',
    padding: 16,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  avatarWrapper: {
    borderRadius: 36,
    borderWidth: 2,
    borderColor: '#1E3A66',
    padding: 2,
  },
  cardInfoCol: {
    flex: 1,
  },
  staffName: {
    fontSize: 17,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  staffTitleExp: {
    fontSize: 12.5,
    color: '#94A3B8',
    marginTop: 3,
    lineHeight: 17,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
  },
  metaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#12223B',
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: '#1D3354',
  },
  metaStarText: {
    color: '#FBBF24',
    fontSize: 12,
    fontWeight: '700',
  },
  metaSubText: {
    color: '#64748B',
    fontSize: 11,
  },
  metaExpText: {
    color: '#38BDF8',
    fontSize: 12,
    fontWeight: '700',
  },
  specialtyBlock: {
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#162846',
  },
  specialtyLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#8E9CAE',
    marginBottom: 8,
  },
  tagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  tagPill: {
    backgroundColor: 'rgba(59, 130, 246, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(59, 130, 246, 0.35)',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  tagText: {
    color: '#93C5FD',
    fontSize: 12,
    fontWeight: '600',
  },
  tagPillMore: {
    backgroundColor: '#162847',
    borderRadius: 10,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  tagMoreText: {
    color: '#94A3B8',
    fontSize: 12,
    fontWeight: '700',
  },
  viewProfileBtn: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#1E3A66',
    borderWidth: 1,
    borderColor: '#2E548E',
    borderRadius: 13,
    paddingVertical: 11,
  },
  viewProfileBtnText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700',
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
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 28,
    gap: 12,
  },
  emptyTitle: {
    color: '#94A3B8',
    fontSize: 14.5,
    textAlign: 'center',
  },
  retryBtn: {
    backgroundColor: '#3B82F6',
    borderRadius: 12,
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  retryBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13.5,
  },
  floatingBtn: {
    position: 'absolute',
    right: 16,
    bottom: 24,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: '#3B82F6',
    borderRadius: 20,
    paddingVertical: 10,
    paddingHorizontal: 16,
    shadowColor: '#3B82F6',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.45,
    shadowRadius: 8,
    elevation: 6,
  },
  floatingBtnText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700',
  },
});

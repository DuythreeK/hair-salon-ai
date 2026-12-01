import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  StatusBar,
  Image,
} from 'react-native';
import axios from 'axios';
import { StaffDetail, StaffItem } from '../types/staff';
import { StaffAvatar } from '../components/StaffAvatar';
import { HairstyleAvatar } from '../components/HairstyleAvatar';
import { AppIcon } from '../components/AppIcon';
import { MOCK_STAFFS } from '../services/mockData';

const API_BASE_URL = 'http://localhost:3000';

interface StaffDetailScreenProps {
  staffItem: StaffItem;
  onBack: () => void;
  onBookStaff: (staff: StaffItem) => void;
}

export const StaffDetailScreen: React.FC<StaffDetailScreenProps> = ({
  staffItem,
  onBack,
  onBookStaff,
}) => {
  const [staff, setStaff] = useState<StaffDetail | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    fetchStaffDetail();
  }, [staffItem.id]);

  const fetchStaffDetail = async () => {
    setIsLoading(true);
    try {
      const response = await axios.get(`${API_BASE_URL}/staffs/${staffItem.id}`, {
        timeout: 3500,
      });
      if (response.data) {
        const d = response.data;
        const detailData: StaffDetail = {
          id: String(d.id),
          fullName: d.fullName,
          title: d.title,
          bio: d.bio || staffItem.bio,
          avatarType: staffItem.avatarType,
          avatarUrl: d.avatarUrl || staffItem.avatarUrl,
          experienceYears: d.experienceYears,
          ratingAvg: Number(d.ratingAvg) || 4.9,
          reviewCount: d.reviewCount || staffItem.reviewCount,
          appointmentCount: staffItem.appointmentCount || '1.8K',
          specializedHairStyles: d.hairStyles || staffItem.specializedHairStyles,
          hairStyles:
            d.hairStyles && d.hairStyles.length > 0
              ? d.hairStyles
              : (staffItem as any).hairStyles || [],
          recentReviews:
            d.recentReviews && d.recentReviews.length > 0
              ? d.recentReviews
              : [
                  {
                    id: 'r1',
                    customerName: 'Nguyễn Thị Mai',
                    rating: 5,
                    comment: 'Chị làm tóc rất tỉ mỉ, kiểu tóc đúng ý mình. Sẽ quay lại!',
                  },
                  {
                    id: 'r2',
                    customerName: 'Trần Văn Hùng',
                    rating: 5,
                    comment: 'Chị làm tóc rất tỉ mỉ, kiểu tóc đúng ý mình. Sẽ quay lại!',
                  },
                ],
        };
        setStaff(detailData);
      } else {
        throw new Error('Fallback');
      }
    } catch {
      // Fallback to matching MOCK_STAFFS item
      const found = MOCK_STAFFS.find((s) => s.id === staffItem.id) || MOCK_STAFFS[0];
      setStaff(found);
    } finally {
      setIsLoading(false);
    }
  };

  // Get short first name for booking button, e.g. "Đặt lịch với Anh"
  const getFirstName = (fullName: string) => {
    const parts = fullName.trim().split(' ');
    return parts[parts.length - 1];
  };

  const currentStaff = staff || (staffItem as any);

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />

      {/* Top Bar */}
      <View style={styles.topBar}>
        <TouchableOpacity style={styles.topIconBtn} onPress={onBack} activeOpacity={0.7}>
          <AppIcon name="chevron-left" size={18} color="#E2E8F0" />
        </TouchableOpacity>
        <Text style={styles.screenTitle}>Nhân viên</Text>
        <TouchableOpacity style={styles.topIconBtn} activeOpacity={0.7}>
          <AppIcon name="bell" size={18} color="#94A3B8" />
        </TouchableOpacity>
      </View>

      {isLoading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#3B82F6" />
          <Text style={styles.loadingText}>Đang tải thông tin chi tiết...</Text>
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
              size={105}
            />

            <Text style={styles.staffName}>{currentStaff.fullName}</Text>
            <Text style={styles.staffTitle}>{currentStaff.title}</Text>

            {/* Stars & rating count */}
            <View style={styles.ratingRow}>
              <AppIcon name="star" size={13} color="#FBBF24" />
              <Text style={styles.ratingNumber}>
                {Number(currentStaff.ratingAvg).toFixed(1)}{' '}
                <Text style={styles.reviewCountText}>({currentStaff.reviewCount})</Text>
              </Text>
            </View>

            {/* Stats row: Kinh nghiệm & Lịch hẹn */}
            <View style={styles.statsRow}>
              <View style={styles.statCol}>
                <Text style={styles.statLabel}>Kinh nghiệm</Text>
                <Text style={styles.statValue}>{currentStaff.experienceYears} năm</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statCol}>
                <Text style={styles.statLabel}>Lịch hẹn</Text>
                <Text style={styles.statValue}>{currentStaff.appointmentCount || '1.8K'}</Text>
              </View>
            </View>

            {/* Primary Action Button */}
            <TouchableOpacity
              style={styles.bookStaffBtn}
              onPress={() => onBookStaff(currentStaff)}
              activeOpacity={0.85}
            >
              <AppIcon name="calendar" size={16} color="#FFFFFF" />
              <Text style={styles.bookStaffBtnText}>
                Đặt lịch với {getFirstName(currentStaff.fullName)}
              </Text>
            </TouchableOpacity>
          </View>

          {/* Giới thiệu Card */}
          <View style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Giới thiệu</Text>
            <Text style={styles.bioText}>
              {currentStaff.bio ||
                'Chuyên cắt layer, uốn sóng và tạo kiểu hiện đại. Từng đạt giải Stylist của năm 2024.'}
            </Text>

            {/* Kiểu tóc chuyên môn Section Header */}
            <Text style={[styles.sectionTitle, { marginTop: 18, marginBottom: 12 }]}>
              Kiểu tóc chuyên môn
            </Text>

            {/* Hair Style Banner Cards */}
            <View style={styles.hairstylesGrid}>
              {(currentStaff.hairStyles && currentStaff.hairStyles.length > 0
                ? currentStaff.hairStyles
                : currentStaff.specializedHairStyles || []
              ).map((hs: any, idx: number) => (
                <View key={idx} style={styles.hairStyleCard}>
                  <View style={styles.hairStyleBanner}>
                    <HairstyleAvatar
                      type={
                        hs.avatarType ||
                        (idx === 0 ? 'layer' : idx === 1 ? 'wavy' : idx === 2 ? 'curly' : 'short')
                      }
                      size={105}
                    />
                  </View>
                  <Text style={styles.hairStyleName}>{hs.name}</Text>
                </View>
              ))}
            </View>
          </View>

          {/* Đánh giá gần đây Card */}
          <View style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Đánh giá gần đây</Text>

            {(currentStaff.recentReviews || []).map((rev: any, index: number) => (
              <View key={index} style={styles.reviewItem}>
                {/* Small Reviewer Avatar */}
                <View style={styles.reviewerAvatar}>
                  <Text style={styles.reviewerAvatarText}>
                    {rev.customerName ? rev.customerName.charAt(0) : 'K'}
                  </Text>
                </View>

                {/* Reviewer Content */}
                <View style={styles.reviewBody}>
                  <View style={styles.reviewHeaderRow}>
                    <Text style={styles.reviewerName}>{rev.customerName}</Text>
                    <View style={styles.reviewRatingPill}>
                      <AppIcon name="star" size={11} color="#FBBF24" />
                      <Text style={styles.reviewRatingNum}>
                        {Number(rev.rating ?? 5).toFixed(1)}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.reviewComment}>{rev.comment}</Text>
                </View>
              </View>
            ))}
          </View>
        </ScrollView>
      )}

      {/* Floating Action Button */}
      <TouchableOpacity
        style={styles.floatingBtn}
        onPress={() => onBookStaff(currentStaff)}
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
    paddingTop: 12,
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
  backArrowText: {
    color: '#FFFFFF',
    fontSize: 24,
    lineHeight: 26,
    fontWeight: '300',
  },
  bellText: {
    fontSize: 16,
  },
  screenTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 100,
    gap: 16,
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
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
  },
  starText: {
    color: '#F59E0B',
    fontSize: 14,
    letterSpacing: 2,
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
    fontSize: 12,
    color: '#8E9CAE',
    marginBottom: 4,
  },
  statValue: {
    fontSize: 15,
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
    padding: 18,
  },
  sectionTitle: {
    fontSize: 15.5,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 8,
  },
  bioText: {
    fontSize: 13,
    color: '#8E9CAE',
    lineHeight: 20,
  },
  hairstylesGrid: {
    gap: 12,
  },
  hairStyleCard: {
    backgroundColor: '#091222',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#162846',
    overflow: 'hidden',
    alignItems: 'center',
    paddingVertical: 14,
  },
  hairStyleBanner: {
    height: 110,
    justifyContent: 'center',
    alignItems: 'center',
  },
  hairStyleName: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
    marginTop: 8,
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
  floatingBtn: {
    position: 'absolute',
    right: 16,
    bottom: 84,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: '#3B82F6',
    borderRadius: 20,
    paddingVertical: 9,
    paddingHorizontal: 16,
    shadowColor: '#3B82F6',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.45,
    shadowRadius: 8,
    elevation: 6,
    zIndex: 99,
  },
  floatingBtnText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700',
  },
});

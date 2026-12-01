import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  RefreshControl,
} from 'react-native';
import { AuthUser } from '../types/auth';
import { StaffAvatar } from '../components/StaffAvatar';
import { AppIcon } from '../components/AppIcon';
import { reviewApi } from '../services/reviewApi';
import { ReviewItem } from '../types/review';

interface StaffDashboardScreenProps {
  user: AuthUser;
  onMenuPress?: () => void;
  onNotificationPress?: () => void;
  hasUnreadNotifications?: boolean;
}

export const StaffDashboardScreen: React.FC<StaffDashboardScreenProps> = ({
  user,
  onMenuPress,
  onNotificationPress,
  hasUnreadNotifications = false,
}) => {
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [isWorking, setIsWorking] = useState<boolean>(true);

  const staffId = user.staffId || user.id || '4';

  const loadData = async () => {
    try {
      const data = await reviewApi.getStaffReviews(staffId);
      setReviews(data);
    } catch {
      // Mock reviews nếu offline
      setReviews([
        {
          id: 'rv_1',
          appointmentId: '703',
          customerId: '1',
          customerName: 'Nguyễn Thị Mai',
          staffId: '4',
          staffName: 'Vũ Ngọc Lan',
          serviceId: '3',
          serviceName: 'Uốn tóc xoăn lơi',
          serviceRating: 5,
          staffRating: 5,
          rating: 5,
          tags: ['Tận tâm', 'Đúng giờ', 'Tay nghề cao'],
          comment: 'Chị Lan uốn tóc rất đẹp, tư vấn màu và kiểu phù hợp với khuôn mặt mình. Chắc chắn sẽ quay lại!',
          createdAt: '2026-11-20',
        },
        {
          id: 'rv_2',
          appointmentId: '704',
          customerId: '2',
          customerName: 'Trần Thị Thu Thảo',
          staffId: '4',
          staffName: 'Vũ Ngọc Lan',
          serviceId: '5',
          serviceName: 'Phục hồi tóc Nano Keratin',
          serviceRating: 5,
          staffRating: 5,
          rating: 5,
          tags: ['Chuyên nghiệp', 'Sạch sẽ'],
          comment: 'Tóc mềm mượt ngay sau khi phục hồi, nhân viên niềm nở thân thiện.',
          createdAt: '2026-11-15',
        },
      ]);
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [staffId]);

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.iconButton}
          onPress={onMenuPress}
          activeOpacity={0.7}
        >
          <AppIcon name="menu" size={22} color="#FFFFFF" />
        </TouchableOpacity>

        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>HIỆU SUẤT & ĐÁNH GIÁ</Text>
          <Text style={styles.headerSubtitle}>Báo cáo công việc nhân viên</Text>
        </View>

        <TouchableOpacity
          style={styles.iconButton}
          onPress={onNotificationPress}
          activeOpacity={0.7}
        >
          <AppIcon name="bell" size={20} color="#FFFFFF" />
          {hasUnreadNotifications && <View style={styles.notifBadge} />}
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scrollArea}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadData();
            }}
            tintColor="#38BDF8"
          />
        }
      >
        {/* Work Status Toggle */}
        <View style={styles.statusToggleCard}>
          <View>
            <Text style={styles.statusToggleTitle}>Trạng thái ca làm việc</Text>
            <Text style={styles.statusToggleDesc}>
              {isWorking ? '🟢 Đang sẵn sàng nhận khách hẹn' : '⚪ Đang tạm nghỉ ca'}
            </Text>
          </View>
          <TouchableOpacity
            style={[
              styles.toggleBtn,
              isWorking ? styles.toggleBtnActive : styles.toggleBtnInactive,
            ]}
            onPress={() => setIsWorking(!isWorking)}
          >
            <Text style={styles.toggleBtnText}>
              {isWorking ? 'BẬT' : 'TẮT'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Performance KPI Cards */}
        <View style={styles.kpiGrid}>
          <View style={styles.kpiCard}>
            <Text style={styles.kpiValue}>★ {user.ratingAvg || 4.9}</Text>
            <Text style={styles.kpiLabel}>Đánh giá trung bình</Text>
            <Text style={styles.kpiSub}>Dựa trên {reviews.length || 28} lượt</Text>
          </View>

          <View style={styles.kpiCard}>
            <Text style={[styles.kpiValue, { color: '#38BDF8' }]}>12</Text>
            <Text style={styles.kpiLabel}>Lịch hẹn tuần này</Text>
            <Text style={styles.kpiSub}>98% hoàn thành đúng giờ</Text>
          </View>

          <View style={styles.kpiCard}>
            <Text style={[styles.kpiValue, { color: '#34D399' }]}>3.2M</Text>
            <Text style={styles.kpiLabel}>Doanh thu tuần (VNĐ)</Text>
            <Text style={styles.kpiSub}>+15% so với tuần trước</Text>
          </View>

          <View style={styles.kpiCard}>
            <Text style={[styles.kpiValue, { color: '#FBBF24' }]}>100%</Text>
            <Text style={styles.kpiLabel}>Tỷ lệ hài lòng</Text>
            <Text style={styles.kpiSub}>0 phàn nàn từ khách</Text>
          </View>
        </View>

        {/* Customer Reviews Section */}
        <View style={styles.reviewSection}>
          <View style={styles.reviewHeaderRow}>
            <Text style={styles.sectionTitle}>ĐÁNH GIÁ TỪ KHÁCH HÀNG</Text>
            <View style={styles.reviewCountBadge}>
              <Text style={styles.reviewCountText}>{reviews.length} nhận xét</Text>
            </View>
          </View>

          {reviews.length === 0 ? (
            <View style={styles.emptyReviewBox}>
              <Text style={styles.emptyReviewText}>
                Chưa có đánh giá nào từ khách hàng.
              </Text>
            </View>
          ) : (
            reviews.map((rv) => (
              <View key={rv.id} style={styles.reviewCard}>
                <View style={styles.reviewTopRow}>
                  <View style={styles.reviewerInfo}>
                    <View style={styles.reviewerAvatar}>
                      <Text style={styles.reviewerAvatarText}>
                        {(rv.customerName || 'K')[0]}
                      </Text>
                    </View>
                    <View style={styles.reviewerMeta}>
                      <Text style={styles.reviewerName}>{rv.customerName || 'Khách hàng'}</Text>
                      <Text style={styles.reviewDate}>{rv.createdAt || '2026-11-20'}</Text>
                    </View>
                  </View>

                  <View style={styles.ratingStarsBox}>
                    <Text style={styles.ratingStarsText}>
                      {'★'.repeat(rv.staffRating || 5)}
                    </Text>
                  </View>
                </View>

                {rv.serviceName && (
                  <View style={styles.serviceTag}>
                    <Text style={styles.serviceTagText}>✂ Dịch vụ: {rv.serviceName}</Text>
                  </View>
                )}

                {rv.tags && rv.tags.length > 0 && (
                  <View style={styles.tagsRow}>
                    {rv.tags.map((tag, idx) => (
                      <View key={idx} style={styles.tagPill}>
                        <Text style={styles.tagText}>#{tag}</Text>
                      </View>
                    ))}
                  </View>
                )}

                <Text style={styles.reviewComment}>"{rv.comment}"</Text>
              </View>
            ))
          )}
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#172A45',
    backgroundColor: '#091322',
  },
  iconButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#132238',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  notifBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#EF4444',
  },
  headerCenter: {
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#38BDF8',
    letterSpacing: 0.5,
  },
  headerSubtitle: {
    fontSize: 11,
    color: '#94A3B8',
    marginTop: 2,
  },
  scrollArea: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  statusToggleCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#0C1B33',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#1E3A66',
    padding: 14,
    marginBottom: 16,
  },
  statusToggleTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  statusToggleDesc: {
    fontSize: 12,
    color: '#94A3B8',
    marginTop: 3,
  },
  toggleBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
  },
  toggleBtnActive: {
    backgroundColor: '#10B981',
  },
  toggleBtnInactive: {
    backgroundColor: '#475569',
  },
  toggleBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  kpiCard: {
    width: '48%',
    backgroundColor: '#0C1A30',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#1A2F4F',
    padding: 14,
    marginBottom: 12,
  },
  kpiValue: {
    fontSize: 22,
    fontWeight: '800',
    color: '#FBBF24',
  },
  kpiLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#E2E8F0',
    marginTop: 4,
  },
  kpiSub: {
    fontSize: 10,
    color: '#94A3B8',
    marginTop: 2,
  },
  reviewSection: {
    marginTop: 8,
  },
  reviewHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#94A3B8',
    letterSpacing: 0.5,
  },
  reviewCountBadge: {
    backgroundColor: '#1E3A8A',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  reviewCountText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#93C5FD',
  },
  emptyReviewBox: {
    backgroundColor: '#0A1526',
    borderRadius: 12,
    padding: 24,
    alignItems: 'center',
  },
  emptyReviewText: {
    color: '#94A3B8',
    fontSize: 13,
  },
  reviewCard: {
    backgroundColor: '#0B172B',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#1E3250',
    padding: 14,
    marginBottom: 12,
  },
  reviewTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  reviewerInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  reviewerAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#3B82F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  reviewerAvatarText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  reviewerMeta: {
    marginLeft: 10,
  },
  reviewerName: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  reviewDate: {
    fontSize: 11,
    color: '#64748B',
  },
  ratingStarsBox: {
    backgroundColor: '#352815',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  ratingStarsText: {
    fontSize: 13,
    color: '#FBBF24',
    letterSpacing: 1,
  },
  serviceTag: {
    marginTop: 8,
  },
  serviceTagText: {
    fontSize: 11,
    color: '#38BDF8',
    fontWeight: '600',
  },
  tagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 6,
  },
  tagPill: {
    backgroundColor: '#132847',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 2,
    marginRight: 6,
    marginBottom: 4,
  },
  tagText: {
    fontSize: 10,
    color: '#93C5FD',
    fontWeight: '600',
  },
  reviewComment: {
    fontSize: 13,
    color: '#E2E8F0',
    lineHeight: 18,
    marginTop: 8,
    fontStyle: 'italic',
  },
});

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  TextInput,
  ActivityIndicator,
} from 'react-native';
import { HairstyleAvatar } from '../components/HairstyleAvatar';
import { FloatingBookingButton } from '../components/FloatingBookingButton';
import { AppIcon } from '../components/AppIcon';
import { useToast } from '../components/Toast';
import { useCustomDialog } from '../components/CustomDialog';
import { reviewApi } from '../services/reviewApi';
import { ReviewItem } from '../types/review';
import { AppointmentRecord } from '../types/booking';
import { AuthUser } from '../types/auth';

interface ReviewScreenProps {
  appointment?: AppointmentRecord | null;
  user?: AuthUser | null;
  onMenuPress?: () => void;
  onNotificationPress?: () => void;
  hasUnreadNotifications?: boolean;
  onBack?: () => void;
  onNavigateBooking?: () => void;
  onReviewSubmitted?: (review: ReviewItem) => void;
}

const DEFAULT_TAGS = ['Tận tâm', 'Đúng giờ', 'Sạch sẽ', 'Chuyên nghiệp'];

export const ReviewScreen: React.FC<ReviewScreenProps> = ({
  appointment,
  user,
  onMenuPress,
  onNotificationPress,
  hasUnreadNotifications = false,
  onBack,
  onNavigateBooking,
  onReviewSubmitted,
}) => {
  const toast = useToast();
  const dialog = useCustomDialog();

  // Giá trị mặc định khớp hoàn toàn với ảnh thiết kế
  const [serviceRating, setServiceRating] = useState<number>(5);
  const [staffRating, setStaffRating] = useState<number>(4);
  const [selectedTags, setSelectedTags] = useState<string[]>([
    'Tận tâm',
    'Đúng giờ',
  ]);
  const [comment, setComment] = useState<string>(
    'Tóc uốn rất đẹp, đúng ý mình. Chị Lan tư vấn rất kỹ...',
  );
  const [previousReviews, setPreviousReviews] = useState<ReviewItem[]>([]);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [isReviewed, setIsReviewed] = useState<boolean>(false);

  // Thông tin hiển thị của lịch hẹn
  const currentAppt = appointment || {
    id: '912',
    bookingCode: '#HS-0912',
    customerId: '1',
    customerName: 'Nguyễn Thị Mai',
    staffId: '4',
    staffName: 'Vũ Ngọc Lan',
    staffRole: 'Chuyên gia uốn',
    staffRating: 4.9,
    appointmentDate: '2026-10-02',
    startTime: '09:00',
    endTime: '11:00',
    totalDurationMinutes: 120,
    subtotalPrice: 800000,
    discountAmount: 80000,
    totalPrice: 720000,
    status: 'COMPLETED' as const,
    services: [{ id: '3', name: 'Uốn tóc', price: 800000, durationMinutes: 120 }],
    location: 'Hair Salon · 123 Nguyễn Huệ, Q.1',
  };

  const serviceName =
    currentAppt.services && currentAppt.services.length > 0
      ? currentAppt.services[0].name
      : 'Uốn tóc';
  const staffName = currentAppt.staffName || 'Vũ Ngọc Lan';

  // Định dạng ngày hiển thị (VD: 02/10/2026)
  const formatDisplayDate = (dateStr?: string) => {
    if (!dateStr) return '02/10/2026';
    if (dateStr.includes('/')) return dateStr;
    const parts = dateStr.split('-');
    if (parts.length === 3) {
      return `${parts[2]}/${parts[1]}/${parts[0]}`;
    }
    return dateStr;
  };

  // Load danh sách đánh giá trước đây
  useEffect(() => {
    const loadData = async () => {
      try {
        const reviews = await reviewApi.getMyReviews(user?.customerId || user?.id || '1');
        setPreviousReviews(reviews);

        if (currentAppt?.id) {
          const reviewed = await reviewApi.isAppointmentReviewed(currentAppt.id);
          setIsReviewed(reviewed);
        }
      } catch (err) {
        console.warn('Lỗi khi tải dữ liệu đánh giá:', err);
      }
    };
    loadData();
  }, [currentAppt?.id, user?.customerId, user?.id]);

  // Toggle tag nhanh
  const toggleTag = (tag: string) => {
    if (selectedTags.includes(tag)) {
      setSelectedTags(selectedTags.filter((t) => t !== tag));
    } else {
      setSelectedTags([...selectedTags, tag]);
    }
  };

  // Xử lý gửi đánh giá
  const handleSubmitReview = async () => {
    // 1. Tiêu chí 1: Chỉ cho đánh giá lịch hẹn đã hoàn thành
    if (currentAppt.status !== 'COMPLETED') {
      const statusLabels: Record<string, string> = {
        PENDING: 'Chờ xác nhận',
        CONFIRMED: 'Đã xác nhận',
        CANCELLED: 'Đã hủy',
      };
      const label = statusLabels[currentAppt.status] || currentAppt.status;
      dialog.alert(
        'Không thể đánh giá',
        `Chỉ có thể đánh giá lịch hẹn đã hoàn thành.\nTrạng thái hiện tại: "${label}".`,
        'warning',
      );
      return;
    }

    // 2. Tiêu chí 2: Không đánh giá được lịch hẹn của người khác
    const currentUserId = user?.customerId || user?.id || '1';
    if (
      currentAppt.customerId &&
      String(currentAppt.customerId) !== String(currentUserId)
    ) {
      dialog.alert(
        'Không có quyền',
        'Bạn không thể đánh giá lịch hẹn của khách hàng khác.',
        'danger',
      );
      return;
    }

    // 3. Tiêu chí 3: Mỗi lịch đánh giá 1 lần duy nhất
    if (isReviewed) {
      dialog.alert(
        'Đã đánh giá',
        `Lịch hẹn này đã được gửi đánh giá trước đó.\nMỗi lịch hẹn chỉ được đánh giá 1 lần.`,
        'info',
      );
      return;
    }

    try {
      setIsSubmitting(true);
      const res = await reviewApi.submitReview({
        appointmentId: String(currentAppt.id),
        customerId: String(currentUserId),
        serviceRating,
        staffRating,
        rating: serviceRating,
        tags: selectedTags,
        comment: comment.trim(),
        serviceId: currentAppt.services?.[0]?.id || '3',
        staffId: currentAppt.staffId || '4',
      });

      setIsReviewed(true);
      setPreviousReviews([res.data, ...previousReviews]);

      toast.success(
        res.message || 'Cảm ơn bạn đã đóng góp ý kiến!',
        'Đánh giá thành công',
      );

      if (onReviewSubmitted) {
        onReviewSubmitted(res.data);
      }
    } catch (err: any) {
      dialog.alert(
        'Lỗi gửi đánh giá',
        err.message || 'Không thể gửi đánh giá lúc này. Vui lòng thử lại sau.',
        'danger',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  // Helper vẽ sao tương tác
  const renderInteractiveStars = (
    value: number,
    onChange: (val: number) => void,
    disabled: boolean = false,
  ) => {
    return (
      <View style={styles.starsRow}>
        {[1, 2, 3, 4, 5].map((star) => {
          const isFilled = star <= value;
          return (
            <TouchableOpacity
              key={star}
              onPress={() => !disabled && onChange(star)}
              activeOpacity={disabled ? 1 : 0.7}
              style={styles.starTouch}
            >
              <Text
                style={[
                  styles.starGlyph,
                  isFilled ? styles.starFilled : styles.starEmpty,
                ]}
              >
                ★
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    );
  };

  // Helper hiển thị sao dạng chuỗi cho danh sách lịch sử
  const renderHistoryStars = (rating: number) => {
    const full = Math.min(5, Math.max(1, Math.round(rating)));
    const empty = 5 - full;
    return (
      <Text style={styles.historyStarsText}>
        <Text style={styles.historyStarGold}>{'★'.repeat(full)}</Text>
        <Text style={styles.historyStarMuted}>{'★'.repeat(empty)}</Text>
      </Text>
    );
  };

  const getAvatarType = (name: string) => {
    if (name.includes('nam') || name.includes('Fade') || name.includes('Undercut')) {
      return 'fade_nam';
    }
    if (name.includes('Uốn') || name.includes('Lan')) {
      return 'uon_xoan_song';
    }
    return 'layer_nu';
  };

  return (
    <View style={styles.container}>
      {/* Top Header Bar */}
      <View style={styles.headerBar}>
        <TouchableOpacity
          style={styles.headerBtn}
          onPress={onBack || onMenuPress}
          activeOpacity={0.7}
        >
          {onBack ? (
            <Text style={styles.backArrow}>‹</Text>
          ) : (
            <View style={styles.hamburgerIcon}>
              <View style={styles.hamburgerLine} />
              <View style={[styles.hamburgerLine, { width: 14 }]} />
              <View style={styles.hamburgerLine} />
            </View>
          )}
        </TouchableOpacity>

        <Text style={styles.headerTitle}>Lịch hẹn</Text>

        <TouchableOpacity
          style={styles.headerBtn}
          onPress={
            onNotificationPress ||
            (() =>
              toast.info(
                'Bạn có 1 thông báo mới về dịch vụ sắp tới.',
                'Thông báo',
              ))
          }
          activeOpacity={0.7}
        >
          <AppIcon name="bell" size={18} color="#94A3B8" />
          {hasUnreadNotifications && <View style={styles.bellBadge} />}
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Title Section */}
        <View style={styles.titleSection}>
          <Text style={styles.mainHeading}>Đánh giá dịch vụ</Text>
          <Text style={styles.subHeading}>
            Chia sẻ trải nghiệm của bạn sau khi hoàn thành
          </Text>
        </View>

        {/* Card 1: Review Submission Card */}
        <View style={styles.reviewCard}>
          {/* Appointment Header Info */}
          <View style={styles.apptHeaderRow}>
            <View style={styles.avatarCircle}>
              <HairstyleAvatar
                type={getAvatarType(staffName)}
                size={48}
              />
            </View>
            <View style={styles.apptHeaderTextCol}>
              <Text style={styles.apptTitleText}>
                {serviceName} · {staffName}
              </Text>
              <Text style={styles.apptDateText}>
                {formatDisplayDate(currentAppt.appointmentDate)}
              </Text>
            </View>
          </View>

          {/* Service Rating */}
          <View style={styles.ratingSection}>
            <Text style={styles.ratingLabel}>Đánh giá dịch vụ</Text>
            {renderInteractiveStars(
              serviceRating,
              setServiceRating,
              isReviewed,
            )}
          </View>

          {/* Staff Rating */}
          <View style={styles.ratingSection}>
            <Text style={styles.ratingLabel}>Đánh giá nhân viên</Text>
            {renderInteractiveStars(
              staffRating,
              setStaffRating,
              isReviewed,
            )}
          </View>

          {/* Quick Tags Chips */}
          <View style={styles.tagsRow}>
            {DEFAULT_TAGS.map((tag) => {
              const isSelected = selectedTags.includes(tag);
              return (
                <TouchableOpacity
                  key={tag}
                  style={[
                    styles.tagChip,
                    isSelected ? styles.tagChipActive : styles.tagChipInactive,
                  ]}
                  onPress={() => !isReviewed && toggleTag(tag)}
                  activeOpacity={0.75}
                  disabled={isReviewed}
                >
                  <Text
                    style={[
                      styles.tagChipText,
                      isSelected
                        ? styles.tagChipTextActive
                        : styles.tagChipTextInactive,
                    ]}
                  >
                    {tag}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Comment TextArea */}
          <View style={styles.commentSection}>
            <Text style={styles.commentLabel}>Nhận xét</Text>
            <TextInput
              style={styles.commentInput}
              value={comment}
              onChangeText={setComment}
              placeholder="Tóc uốn rất đẹp, đúng ý mình. Chị Lan tư vấn rất kỹ..."
              placeholderTextColor="#64748B"
              multiline
              numberOfLines={4}
              editable={!isReviewed && !isSubmitting}
            />
          </View>

          {/* Submit Button */}
          <TouchableOpacity
            style={[
              styles.submitBtn,
              (isReviewed || isSubmitting) && styles.submitBtnDisabled,
            ]}
            onPress={handleSubmitReview}
            activeOpacity={0.85}
            disabled={isReviewed || isSubmitting}
          >
            {isSubmitting ? (
              <ActivityIndicator color="#FFFFFF" size="small" />
            ) : (
              <Text style={styles.submitBtnText}>
                {isReviewed ? '✓ Đã gửi đánh giá' : 'Gửi đánh giá'}
              </Text>
            )}
          </TouchableOpacity>
        </View>

        {/* Card 2: Previous Reviews */}
        <View style={styles.historyCard}>
          <Text style={styles.historyCardTitle}>
            Đánh giá của bạn trước đây
          </Text>

          {previousReviews.length === 0 ? (
            <Text style={styles.emptyHistoryText}>
              Chưa có đánh giá nào trước đây.
            </Text>
          ) : (
            previousReviews.map((item, index) => {
              const avatarType = getAvatarType(item.serviceName);
              return (
                <View key={item.id || index} style={styles.historyItemRow}>
                  <View style={styles.historyAvatarCircle}>
                    <HairstyleAvatar type={avatarType} size={42} />
                  </View>
                  <View style={styles.historyInfoCol}>
                    <View style={styles.historyTitleRow}>
                      <Text style={styles.historyItemServiceName}>
                        {item.serviceName}{' '}
                      </Text>
                      {renderHistoryStars(item.serviceRating || item.rating || 5)}
                    </View>
                    <Text style={styles.historyItemComment} numberOfLines={2}>
                      {item.comment || 'Dịch vụ rất tốt, nhân viên thân thiện.'}
                    </Text>
                  </View>
                </View>
              );
            })
          )}
        </View>

        {/* Padding bottom */}
        <View style={{ height: 90 }} />
      </ScrollView>

      {/* Floating Action Button: Đặt lịch */}
      <FloatingBookingButton
        title="Đặt lịch"
        onPress={() => {
          if (onNavigateBooking) {
            onNavigateBooking();
          } else {
            toast.info('Chuyển tới giao diện Đặt lịch...', 'Đặt lịch');
          }
        }}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0A1224',
  },
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  headerBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#13213B',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#1E2D4A',
  },
  backArrow: {
    color: '#94A3B8',
    fontSize: 28,
    fontWeight: '300',
    marginTop: -4,
  },
  hamburgerIcon: {
    width: 18,
    height: 14,
    justifyContent: 'space-between',
  },
  hamburgerLine: {
    height: 2,
    backgroundColor: '#94A3B8',
    borderRadius: 2,
    width: 18,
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
  bellBadge: {
    position: 'absolute',
    top: 9,
    right: 10,
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#EF4444',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  titleSection: {
    marginBottom: 20,
  },
  mainHeading: {
    color: '#FFFFFF',
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.3,
    marginBottom: 6,
  },
  subHeading: {
    color: '#94A3B8',
    fontSize: 14,
    lineHeight: 20,
  },
  /* Card 1: Review Card */
  reviewCard: {
    backgroundColor: '#111C30',
    borderRadius: 22,
    padding: 20,
    borderWidth: 1,
    borderColor: '#1E2D4A',
    marginBottom: 22,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 14,
    elevation: 4,
  },
  apptHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 22,
  },
  avatarCircle: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#182C50',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
    borderWidth: 1.5,
    borderColor: '#2563EB',
  },
  apptHeaderTextCol: {
    flex: 1,
    justifyContent: 'center',
  },
  apptTitleText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 4,
  },
  apptDateText: {
    color: '#94A3B8',
    fontSize: 13,
  },
  ratingSection: {
    marginBottom: 18,
  },
  ratingLabel: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 8,
  },
  starsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  starTouch: {
    marginRight: 10,
    paddingVertical: 2,
  },
  starGlyph: {
    fontSize: 32,
    lineHeight: 34,
  },
  starFilled: {
    color: '#F59E0B',
  },
  starEmpty: {
    color: '#1E2D4A',
  },
  tagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 20,
  },
  tagChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
  },
  tagChipActive: {
    backgroundColor: '#2563EB',
    shadowColor: '#2563EB',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.4,
    shadowRadius: 6,
    elevation: 2,
  },
  tagChipInactive: {
    backgroundColor: '#131F36',
    borderWidth: 1,
    borderColor: '#1E2D4A',
  },
  tagChipText: {
    fontSize: 13,
    fontWeight: '600',
  },
  tagChipTextActive: {
    color: '#FFFFFF',
  },
  tagChipTextInactive: {
    color: '#94A3B8',
  },
  commentSection: {
    marginBottom: 20,
  },
  commentLabel: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
  },
  commentInput: {
    backgroundColor: '#0B1324',
    borderWidth: 1,
    borderColor: '#1E2D4A',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: '#FFFFFF',
    fontSize: 14,
    minHeight: 85,
    textAlignVertical: 'top',
  },
  submitBtn: {
    backgroundColor: '#3B82F6',
    borderRadius: 24,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#3B82F6',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 3,
    alignSelf: 'flex-start',
    paddingHorizontal: 28,
  },
  submitBtnDisabled: {
    backgroundColor: '#1E2D4A',
    shadowOpacity: 0,
  },
  submitBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  /* Card 2: History Card */
  historyCard: {
    backgroundColor: '#111C30',
    borderRadius: 22,
    padding: 20,
    borderWidth: 1,
    borderColor: '#1E2D4A',
    marginBottom: 16,
  },
  historyCardTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 18,
  },
  emptyHistoryText: {
    color: '#64748B',
    fontSize: 14,
    fontStyle: 'italic',
  },
  historyItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  historyAvatarCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#182C50',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
    borderWidth: 1,
    borderColor: '#1E2D4A',
  },
  historyInfoCol: {
    flex: 1,
  },
  historyTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 3,
  },
  historyItemServiceName: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  historyStarsText: {
    fontSize: 14,
  },
  historyStarGold: {
    color: '#F59E0B',
  },
  historyStarMuted: {
    color: '#1E2D4A',
  },
  historyItemComment: {
    color: '#94A3B8',
    fontSize: 13,
    lineHeight: 18,
  },
});


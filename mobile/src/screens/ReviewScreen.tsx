import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  TextInput,
  ActivityIndicator,
  Image,
} from 'react-native';
import { FloatingBookingButton } from '../components/FloatingBookingButton';
import { AppIcon } from '../components/AppIcon';
import { useToast } from '../components/Toast';
import { useCustomDialog } from '../components/CustomDialog';
import { reviewApi } from '../services/reviewApi';
import { API_BASE_URL } from '../services/api';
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

const DEFAULT_TAGS = [
  'Tận tâm',
  'Đúng giờ',
  'Sạch sẽ',
  'Chuyên nghiệp',
  'Đúng kiểu mong muốn',
  'Giá hợp lý',
];

const RATING_LABELS: Record<number, { label: string; color: string }> = {
  1: { label: 'Rất tệ', color: '#F87171' },
  2: { label: 'Chưa hài lòng', color: '#FB923C' },
  3: { label: 'Bình thường', color: '#FBBF24' },
  4: { label: 'Hài lòng', color: '#34D399' },
  5: { label: 'Tuyệt vời', color: '#60A5FA' },
};

const MAX_COMMENT_LENGTH = 300;

function resolveMediaUri(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = String(raw).trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith('data:')) {
    return trimmed;
  }
  const base = API_BASE_URL.replace(/\/+$/, '');
  const path = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return `${base}${path}`;
}

function formatDisplayDate(dateStr?: string): string {
  if (!dateStr) return '';
  if (dateStr.includes('/')) return dateStr;
  const isoPart = String(dateStr).slice(0, 10);
  const parts = isoPart.split('-');
  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }
  return dateStr;
}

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

  const [serviceRating, setServiceRating] = useState<number>(5);
  const [staffRating, setStaffRating] = useState<number>(5);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [comment, setComment] = useState<string>('');
  const [previousReviews, setPreviousReviews] = useState<ReviewItem[]>([]);
  const [loadingData, setLoadingData] = useState<boolean>(true);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [isReviewed, setIsReviewed] = useState<boolean>(false);

  const currentAppt: AppointmentRecord | null = appointment || null;

  const allServiceNames =
    currentAppt?.services && currentAppt.services.length > 0
      ? currentAppt.services.map((s) => s.name).join(' + ')
      : 'Dịch vụ tại Hair Salon';
  const staffName = currentAppt?.staffName || 'Stylist Hair Salon';
  const aiImageUri = resolveMediaUri(currentAppt?.aiTryOnResultImageUrl);

  // Load lịch sử đánh giá & trạng thái đã đánh giá của lịch hẹn hiện tại
  useEffect(() => {
    let cancelled = false;
    const loadData = async () => {
      setLoadingData(true);
      try {
        const customerId = user?.customerId || user?.id || '1';
        const [reviews, apptReviewRes] = await Promise.all([
          reviewApi.getMyReviews(customerId),
          currentAppt?.id
            ? reviewApi.getAppointmentReview(currentAppt.id)
            : Promise.resolve({ hasReviewed: false, review: null }),
        ]);

        if (cancelled) return;
        setPreviousReviews(reviews);

        if (currentAppt?.id) {
          const matchedReview =
            apptReviewRes.review ||
            reviews.find((r) => String(r.appointmentId) === String(currentAppt.id)) ||
            null;
          const reviewed = apptReviewRes.hasReviewed || Boolean(matchedReview);
          setIsReviewed(reviewed);

          if (matchedReview) {
            setServiceRating(
              Math.min(5, Math.max(1, Number(matchedReview.serviceRating || matchedReview.rating || 5))),
            );
            setStaffRating(
              Math.min(5, Math.max(1, Number(matchedReview.staffRating || matchedReview.rating || 5))),
            );
            setSelectedTags(Array.isArray(matchedReview.tags) ? matchedReview.tags : []);
            setComment(matchedReview.comment || '');
          } else {
            setServiceRating(5);
            setStaffRating(5);
            setSelectedTags([]);
            setComment('');
          }
        }
      } catch (err) {
        console.warn('Lỗi khi tải dữ liệu đánh giá:', err);
      } finally {
        if (!cancelled) setLoadingData(false);
      }
    };
    loadData();
    return () => {
      cancelled = true;
    };
  }, [currentAppt?.id, user?.customerId, user?.id]);

  const toggleTag = (tag: string) => {
    if (selectedTags.includes(tag)) {
      setSelectedTags(selectedTags.filter((t) => t !== tag));
    } else {
      setSelectedTags([...selectedTags, tag]);
    }
  };

  const handleSubmitReview = async () => {
    if (!currentAppt) {
      dialog.alert(
        'Chưa chọn lịch hẹn',
        'Vui lòng chọn một lịch hẹn đã hoàn thành từ mục Lịch hẹn của tôi để gửi đánh giá.',
        'info',
      );
      return;
    }

    if (currentAppt.status !== 'COMPLETED') {
      const statusLabels: Record<string, string> = {
        PENDING: 'Chờ xác nhận',
        CONFIRMED: 'Đã xác nhận',
        CANCELLED: 'Đã hủy',
        NO_SHOW: 'Không đến',
      };
      const label = statusLabels[currentAppt.status] || currentAppt.status;
      dialog.alert(
        'Không thể đánh giá',
        `Chỉ có thể đánh giá lịch hẹn đã hoàn thành.\nTrạng thái hiện tại: "${label}".`,
        'warning',
      );
      return;
    }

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

    if (isReviewed) {
      dialog.alert(
        'Đã đánh giá',
        'Lịch hẹn này đã được gửi đánh giá trước đó.\nMỗi lịch hẹn chỉ được đánh giá 1 lần.',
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
        serviceId: currentAppt.services?.[0]?.id || '1',
        staffId: currentAppt.staffId || '1',
      });

      setIsReviewed(true);
      setPreviousReviews((prev) => [
        res.data,
        ...prev.filter((item) => String(item.id) !== String(res.data.id)),
      ]);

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
        err?.message || 'Không thể gửi đánh giá lúc này. Vui lòng thử lại sau.',
        'danger',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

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
              disabled={disabled}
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

  const renderMiniStars = (rating: number) => {
    const full = Math.min(5, Math.max(1, Math.round(rating)));
    const empty = 5 - full;
    return (
      <Text style={styles.historyStarsText}>
        <Text style={styles.historyStarGold}>{'★'.repeat(full)}</Text>
        <Text style={styles.historyStarMuted}>{'★'.repeat(empty)}</Text>
      </Text>
    );
  };

  const serviceRatingMeta = RATING_LABELS[serviceRating] || RATING_LABELS[5];
  const staffRatingMeta = RATING_LABELS[staffRating] || RATING_LABELS[5];

  return (
    <View style={styles.container}>
      {/* Top Header Bar */}
      <View style={styles.headerBar}>
        <TouchableOpacity
          style={styles.headerBtn}
          onPress={onBack || onMenuPress}
          activeOpacity={0.7}
        >
          <AppIcon
            name={onBack ? 'chevron-left' : 'menu'}
            size={18}
            color="#FFFFFF"
          />
        </TouchableOpacity>

        <Text style={styles.headerTitle}>Đánh giá</Text>

        <TouchableOpacity
          style={styles.headerBtn}
          onPress={
            onNotificationPress ||
            (() =>
              toast.info(
                'Bạn chưa có thông báo mới.',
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
            Chia sẻ trải nghiệm thực tế của bạn để salon phục vụ tốt hơn
          </Text>
        </View>

        {/* Card 1: Review Submission Card */}
        {currentAppt ? (
          <View style={styles.reviewCard}>
            {/* Reviewed Status Banner */}
            {isReviewed && (
              <View style={styles.reviewedBanner}>
                <AppIcon name="check" size={16} color="#34D399" />
                <Text style={styles.reviewedBannerText}>
                  Bạn đã gửi đánh giá cho lịch hẹn này
                </Text>
              </View>
            )}

            {/* Appointment Summary Header */}
            <View style={styles.apptSummaryBox}>
              <View style={{ flex: 1 }}>
                <View style={styles.apptCodeRow}>
                  <View style={styles.apptCodeBadge}>
                    <Text style={styles.apptCodeText}>
                      {currentAppt.bookingCode || `#${currentAppt.id}`}
                    </Text>
                  </View>
                  <Text style={styles.apptDateMeta}>
                    {currentAppt.startTime ? `${currentAppt.startTime} · ` : ''}
                    {formatDisplayDate(currentAppt.appointmentDate)}
                  </Text>
                </View>

                <Text style={styles.apptServiceList}>{allServiceNames}</Text>

                <View style={styles.apptStaffRow}>
                  <AppIcon name="user" size={13} color="#60A5FA" />
                  <Text style={styles.apptStaffText}>Stylist: {staffName}</Text>
                </View>

                {currentAppt.hairStyleName ? (
                  <View style={styles.apptStaffRow}>
                    <AppIcon name="sparkle" size={13} color="#93C5FD" />
                    <Text style={styles.apptHairStyleText}>
                      Kiểu tóc: {currentAppt.hairStyleName}
                    </Text>
                  </View>
                ) : null}
              </View>

              {aiImageUri ? (
                <View style={styles.aiThumbWrapper}>
                  <Image
                    source={{ uri: aiImageUri }}
                    style={styles.aiThumbImage}
                    resizeMode="cover"
                  />
                  <View style={styles.aiThumbBadge}>
                    <Text style={styles.aiThumbBadgeText}>AI</Text>
                  </View>
                </View>
              ) : null}
            </View>

            {/* Service Rating */}
            <View style={styles.ratingSection}>
              <View style={styles.ratingHeaderRow}>
                <Text style={styles.ratingLabel}>Đánh giá dịch vụ</Text>
                <Text
                  style={[
                    styles.ratingFeedbackBadge,
                    { color: serviceRatingMeta.color },
                  ]}
                >
                  {serviceRating}/5 · {serviceRatingMeta.label}
                </Text>
              </View>
              {renderInteractiveStars(
                serviceRating,
                setServiceRating,
                isReviewed,
              )}
            </View>

            {/* Staff Rating */}
            <View style={styles.ratingSection}>
              <View style={styles.ratingHeaderRow}>
                <Text style={styles.ratingLabel}>Đánh giá nhân viên</Text>
                <Text
                  style={[
                    styles.ratingFeedbackBadge,
                    { color: staffRatingMeta.color },
                  ]}
                >
                  {staffRating}/5 · {staffRatingMeta.label}
                </Text>
              </View>
              {renderInteractiveStars(staffRating, setStaffRating, isReviewed)}
            </View>

            {/* Quick Tags Chips */}
            <View style={styles.tagsSection}>
              <Text style={styles.sectionSubLabel}>Điểm bạn hài lòng</Text>
              <View style={styles.tagsRow}>
                {DEFAULT_TAGS.map((tag) => {
                  const isSelected = selectedTags.includes(tag);
                  return (
                    <TouchableOpacity
                      key={tag}
                      style={[
                        styles.tagChip,
                        isSelected
                          ? styles.tagChipActive
                          : styles.tagChipInactive,
                      ]}
                      onPress={() => !isReviewed && toggleTag(tag)}
                      activeOpacity={0.75}
                      disabled={isReviewed}
                    >
                      {isSelected && (
                        <AppIcon name="check" size={12} color="#FFFFFF" />
                      )}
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
            </View>

            {/* Comment TextArea */}
            <View style={styles.commentSection}>
              <View style={styles.commentHeaderRow}>
                <Text style={styles.commentLabel}>Nhận xét chi tiết</Text>
                <Text style={styles.charCounter}>
                  {comment.length}/{MAX_COMMENT_LENGTH}
                </Text>
              </View>
              <TextInput
                style={[
                  styles.commentInput,
                  isReviewed && styles.commentInputReadonly,
                ]}
                value={comment}
                onChangeText={setComment}
                placeholder="Chia sẻ cảm nhận về kiểu tóc, tay nghề stylist hoặc không gian salon..."
                placeholderTextColor="#64748B"
                multiline
                numberOfLines={4}
                maxLength={MAX_COMMENT_LENGTH}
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
                <View style={styles.submitBtnInner}>
                  <AppIcon
                    name={isReviewed ? 'check' : 'star'}
                    size={16}
                    color="#FFFFFF"
                  />
                  <Text style={styles.submitBtnText}>
                    {isReviewed ? 'Đã gửi đánh giá' : 'Gửi đánh giá'}
                  </Text>
                </View>
              )}
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.emptyApptPromptCard}>
            <AppIcon name="star" size={26} color="#60A5FA" />
            <Text style={styles.emptyApptTitle}>
              Chọn lịch hẹn đã hoàn thành để đánh giá
            </Text>
            <Text style={styles.emptyApptDesc}>
              Bạn có thể bấm nút Đánh giá trực tiếp trên các lịch hẹn đã hoàn
              thành trong mục Lịch hẹn của tôi.
            </Text>
          </View>
        )}

        {/* Card 2: Previous Reviews */}
        <View style={styles.historyCard}>
          <View style={styles.historyHeaderRow}>
            <Text style={styles.historyCardTitle}>
              Đánh giá của bạn trước đây
            </Text>
            {previousReviews.length > 0 && (
              <View style={styles.historyCountBadge}>
                <Text style={styles.historyCountText}>
                  {previousReviews.length}
                </Text>
              </View>
            )}
          </View>

          {loadingData ? (
            <View style={styles.loadingBox}>
              <ActivityIndicator color="#60A5FA" size="small" />
            </View>
          ) : previousReviews.length === 0 ? (
            <Text style={styles.emptyHistoryText}>
              Bạn chưa có đánh giá nào trước đây.
            </Text>
          ) : (
            previousReviews.map((item, index) => (
              <View key={item.id || index} style={styles.historyItemCard}>
                <View style={styles.historyItemTopRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.historyItemServiceName}>
                      {item.serviceName || 'Dịch vụ làm đẹp'}
                    </Text>
                    <Text style={styles.historyItemMeta}>
                      Stylist: {item.staffName || 'Nhân viên salon'}
                      {item.appointmentDate || item.createdAt
                        ? ` · ${formatDisplayDate(
                            item.appointmentDate || item.createdAt,
                          )}`
                        : ''}
                    </Text>
                  </View>
                </View>

                {/* Scores Row */}
                <View style={styles.historyScoresRow}>
                  <View style={styles.historyScorePill}>
                    <Text style={styles.historyScoreLabel}>Dịch vụ:</Text>
                    {renderMiniStars(item.serviceRating || item.rating || 5)}
                  </View>
                  <View style={styles.historyScorePill}>
                    <Text style={styles.historyScoreLabel}>Nhân viên:</Text>
                    {renderMiniStars(item.staffRating || item.rating || 5)}
                  </View>
                </View>

                {/* Tags */}
                {Array.isArray(item.tags) && item.tags.length > 0 && (
                  <View style={styles.historyTagsRow}>
                    {item.tags.map((t, i) => (
                      <View key={`${t}-${i}`} style={styles.historyTagPill}>
                        <Text style={styles.historyTagText}>{t}</Text>
                      </View>
                    ))}
                  </View>
                )}

                {/* Comment */}
                {item.comment ? (
                  <Text style={styles.historyItemComment}>{item.comment}</Text>
                ) : null}
              </View>
            ))
          )}
        </View>

        <View style={{ height: 110 }} />
      </ScrollView>

      {onNavigateBooking && (
        <FloatingBookingButton onPress={onNavigateBooking} />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#060D1F',
  },
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 12,
    backgroundColor: '#081229',
    borderBottomWidth: 1,
    borderBottomColor: '#132240',
  },
  headerBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#12203E',
    borderWidth: 1,
    borderColor: '#1E335C',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    color: '#F8FAFC',
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  bellBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#EF4444',
    borderWidth: 1.5,
    borderColor: '#12203E',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 18,
  },
  titleSection: {
    marginBottom: 16,
  },
  mainHeading: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '800',
    marginBottom: 5,
  },
  subHeading: {
    color: '#94A3B8',
    fontSize: 13.5,
    lineHeight: 19,
  },
  reviewCard: {
    backgroundColor: '#0E1A33',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#1D3158',
    padding: 16,
    marginBottom: 18,
  },
  reviewedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.35)',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginBottom: 14,
  },
  reviewedBannerText: {
    color: '#34D399',
    fontSize: 13,
    fontWeight: '700',
    flex: 1,
  },
  apptSummaryBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    backgroundColor: '#122242',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#213866',
    padding: 13,
    marginBottom: 18,
  },
  apptCodeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 6,
  },
  apptCodeBadge: {
    backgroundColor: 'rgba(56, 189, 248, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.4)',
    borderRadius: 7,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  apptCodeText: {
    color: '#38BDF8',
    fontSize: 11.5,
    fontWeight: '800',
  },
  apptDateMeta: {
    color: '#94A3B8',
    fontSize: 12,
    fontWeight: '600',
  },
  apptServiceList: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '700',
    lineHeight: 20,
    marginBottom: 6,
  },
  apptStaffRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  apptStaffText: {
    color: '#CBD5E1',
    fontSize: 12.5,
    fontWeight: '600',
  },
  apptHairStyleText: {
    color: '#93C5FD',
    fontSize: 12.5,
    fontWeight: '600',
  },
  aiThumbWrapper: {
    width: 64,
    height: 76,
    borderRadius: 10,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#2E4E8C',
    backgroundColor: '#0A1326',
  },
  aiThumbImage: {
    width: '100%',
    height: '100%',
  },
  aiThumbBadge: {
    position: 'absolute',
    right: 4,
    bottom: 4,
    backgroundColor: 'rgba(37, 99, 235, 0.9)',
    borderRadius: 5,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  aiThumbBadgeText: {
    color: '#FFFFFF',
    fontSize: 9.5,
    fontWeight: '800',
  },
  ratingSection: {
    marginBottom: 16,
  },
  ratingHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  ratingLabel: {
    color: '#E2E8F0',
    fontSize: 14,
    fontWeight: '700',
  },
  ratingFeedbackBadge: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  starsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  starTouch: {
    paddingVertical: 2,
    paddingRight: 4,
  },
  starGlyph: {
    fontSize: 32,
  },
  starFilled: {
    color: '#FBBF24',
  },
  starEmpty: {
    color: '#2B3E63',
  },
  tagsSection: {
    marginTop: 2,
    marginBottom: 16,
  },
  sectionSubLabel: {
    color: '#CBD5E1',
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 9,
  },
  tagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tagChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  tagChipActive: {
    backgroundColor: '#2563EB',
    borderColor: '#60A5FA',
  },
  tagChipInactive: {
    backgroundColor: '#132241',
    borderColor: '#233A66',
  },
  tagChipText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  tagChipTextActive: {
    color: '#FFFFFF',
  },
  tagChipTextInactive: {
    color: '#94A3B8',
  },
  commentSection: {
    marginBottom: 18,
  },
  commentHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  commentLabel: {
    color: '#E2E8F0',
    fontSize: 13.5,
    fontWeight: '700',
  },
  charCounter: {
    color: '#64748B',
    fontSize: 12,
    fontWeight: '600',
  },
  commentInput: {
    backgroundColor: '#0A1429',
    borderWidth: 1,
    borderColor: '#223863',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: '#F8FAFC',
    fontSize: 13.5,
    minHeight: 96,
    textAlignVertical: 'top',
    lineHeight: 20,
  },
  commentInputReadonly: {
    opacity: 0.8,
  },
  submitBtn: {
    backgroundColor: '#2563EB',
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitBtnDisabled: {
    backgroundColor: '#1E3A5F',
    opacity: 0.78,
  },
  submitBtnInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  submitBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  emptyApptPromptCard: {
    backgroundColor: '#0E1A33',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#1D3158',
    padding: 20,
    alignItems: 'center',
    gap: 8,
    marginBottom: 18,
  },
  emptyApptTitle: {
    color: '#F1F5F9',
    fontSize: 15,
    fontWeight: '700',
    textAlign: 'center',
  },
  emptyApptDesc: {
    color: '#94A3B8',
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
  historyCard: {
    backgroundColor: '#0E1A33',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#1D3158',
    padding: 16,
  },
  historyHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  historyCardTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
  historyCountBadge: {
    backgroundColor: 'rgba(59, 130, 246, 0.18)',
    borderWidth: 1,
    borderColor: 'rgba(96, 165, 250, 0.4)',
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 2,
  },
  historyCountText: {
    color: '#60A5FA',
    fontSize: 12,
    fontWeight: '800',
  },
  loadingBox: {
    paddingVertical: 20,
    alignItems: 'center',
  },
  emptyHistoryText: {
    color: '#94A3B8',
    fontSize: 13.5,
    textAlign: 'center',
    paddingVertical: 14,
  },
  historyItemCard: {
    backgroundColor: '#122242',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#1F3560',
    padding: 13,
    marginBottom: 10,
  },
  historyItemTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  historyItemServiceName: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 2,
  },
  historyItemMeta: {
    color: '#94A3B8',
    fontSize: 12,
    fontWeight: '600',
  },
  historyScoresRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 8,
  },
  historyScorePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#0B162D',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: '#1C3057',
  },
  historyScoreLabel: {
    color: '#94A3B8',
    fontSize: 11.5,
    fontWeight: '600',
  },
  historyStarsText: {
    fontSize: 12,
  },
  historyStarGold: {
    color: '#FBBF24',
  },
  historyStarMuted: {
    color: '#2B3E63',
  },
  historyTagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 8,
  },
  historyTagPill: {
    backgroundColor: 'rgba(59, 130, 246, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(96, 165, 250, 0.35)',
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  historyTagText: {
    color: '#93C5FD',
    fontSize: 11,
    fontWeight: '600',
  },
  historyItemComment: {
    color: '#E2E8F0',
    fontSize: 13,
    lineHeight: 19,
  },
});

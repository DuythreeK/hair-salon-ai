import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Platform,
  StatusBar,
} from 'react-native';
import { AppointmentRecord, AppointmentStatusType } from '../types/booking';
import { AuthUser } from '../types/auth';
import { fetchMyAppointmentsApi } from '../services/bookingApi';
import { AppIcon } from './AppIcon';

interface NotificationModalProps {
  visible: boolean;
  user: AuthUser | null;
  readIds: string[];
  onNotificationsLoaded?: (ids: string[], readIdsFromDb: string[]) => void;
  onMarkRead: (id: string, appointmentId: string) => void;
  onMarkAllRead: (ids: string[]) => void;
  onClose: () => void;
  onOpenAppointments: () => void;
  onOpenReview?: (appointment: AppointmentRecord) => void;
}

type NotificationFilter = 'all' | 'unread' | 'upcoming';

interface AppointmentNotificationItem {
  id: string;
  appointment: AppointmentRecord;
  title: string;
  message: string;
  policyNotice?: string;
  status: AppointmentStatusType;
  statusLabel: string;
  timeLabel: string;
  accentColor: string;
  badgeBg: string;
}

function formatDateVN(dateStr: string): string {
  const [y, m, d] = String(dateStr || '').split('-');
  if (!y || !m || !d) return dateStr;
  return `${d}/${m}/${y}`;
}

function buildNotificationFromAppointment(
  appt: AppointmentRecord,
): AppointmentNotificationItem {
  const serviceNames =
    appt.services && appt.services.length > 0
      ? appt.services.map((s) => s.name).join(', ')
      : 'Dịch vụ chăm sóc tóc';
  const dateDisplay = formatDateVN(appt.appointmentDate);
  const timeDisplay = `${appt.startTime} · ${dateDisplay}`;
  const notifKey = `${appt.id}_${appt.status}`;

  const arrivalPolicyNotice = `Lưu ý: Quý khách vui lòng có mặt trong vòng 30 phút kể từ giờ hẹn (${appt.startTime}). Nếu quá 30 phút, salon có thể sắp xếp đổi nhân viên khác hoặc hủy lịch hẹn.`;

  switch (appt.status) {
    case 'CONFIRMED':
      return {
        id: notifKey,
        appointment: appt,
        title: `Lịch hẹn ${appt.bookingCode} đã được xác nhận`,
        message: `Stylist ${appt.staffName} đã xác nhận lịch "${serviceNames}" vào lúc ${appt.startTime} ngày ${dateDisplay}. Hẹn gặp bạn tại salon!`,
        policyNotice: arrivalPolicyNotice,
        status: appt.status,
        statusLabel: 'Đã xác nhận',
        timeLabel: timeDisplay,
        accentColor: '#38BDF8',
        badgeBg: 'rgba(56, 189, 248, 0.16)',
      };
    case 'COMPLETED':
      return {
        id: notifKey,
        appointment: appt,
        title: `Lịch hẹn ${appt.bookingCode} đã hoàn thành`,
        message: `Cảm ơn bạn đã sử dụng "${serviceNames}" cùng Stylist ${appt.staffName}. Hãy chia sẻ đánh giá trải nghiệm của bạn nhé!`,
        status: appt.status,
        statusLabel: 'Hoàn thành',
        timeLabel: timeDisplay,
        accentColor: '#10B981',
        badgeBg: 'rgba(16, 185, 129, 0.16)',
      };
    case 'CANCELLED':
      return {
        id: notifKey,
        appointment: appt,
        title: `Lịch hẹn ${appt.bookingCode} đã hủy`,
        message: `Lịch hẹn "${serviceNames}" lúc ${appt.startTime} ngày ${dateDisplay} đã chuyển sang trạng thái Đã hủy.`,
        status: appt.status,
        statusLabel: 'Đã hủy',
        timeLabel: timeDisplay,
        accentColor: '#EF4444',
        badgeBg: 'rgba(239, 68, 68, 0.16)',
      };
    case 'NO_SHOW':
      return {
        id: notifKey,
        appointment: appt,
        title: `Lịch hẹn ${appt.bookingCode} đã quá giờ hẹn`,
        message: `Lịch hẹn "${serviceNames}" lúc ${appt.startTime} ngày ${dateDisplay} được ghi nhận Không đến do quá 30 phút kể từ giờ hẹn.`,
        status: appt.status,
        statusLabel: 'Không đến',
        timeLabel: timeDisplay,
        accentColor: '#94A3B8',
        badgeBg: 'rgba(148, 163, 184, 0.16)',
      };
    case 'PENDING':
    default:
      return {
        id: notifKey,
        appointment: appt,
        title: `Lịch hẹn ${appt.bookingCode} đang chờ xác nhận`,
        message: `Yêu cầu đặt dịch vụ "${serviceNames}" cùng ${appt.staffName} lúc ${appt.startTime} ngày ${dateDisplay} đã được gửi tới salon.`,
        policyNotice: arrivalPolicyNotice,
        status: appt.status,
        statusLabel: 'Chờ xác nhận',
        timeLabel: timeDisplay,
        accentColor: '#F59E0B',
        badgeBg: 'rgba(245, 158, 11, 0.16)',
      };
  }
}

export const NotificationModal: React.FC<NotificationModalProps> = ({
  visible,
  user,
  readIds,
  onNotificationsLoaded,
  onMarkRead,
  onMarkAllRead,
  onClose,
  onOpenAppointments,
  onOpenReview,
}) => {
  const [appointments, setAppointments] = useState<AppointmentRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [filter, setFilter] = useState<NotificationFilter>('all');

  const onNotificationsLoadedRef = useRef(onNotificationsLoaded);
  onNotificationsLoadedRef.current = onNotificationsLoaded;

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    try {
      const list = await fetchMyAppointmentsApi(user?.customerId || '1');
      setAppointments(list);
      if (onNotificationsLoadedRef.current) {
        const allIds = list.map((a) => `${a.id}_${a.status}`);
        const dbReadIds = list
          .filter((a) => Boolean(a.isNotificationRead))
          .map((a) => `${a.id}_${a.status}`);
        onNotificationsLoadedRef.current(allIds, dbReadIds);
      }
    } finally {
      setLoading(false);
    }
  }, [user?.customerId]);

  useEffect(() => {
    if (visible) {
      loadNotifications();
    }
  }, [visible, loadNotifications]);

  const notifications = useMemo(() => {
    const list = appointments.map(buildNotificationFromAppointment);
    return list.sort((a, b) => {
      // Ưu tiên 1: Thông báo chưa đọc (vừa thay đổi trạng thái / mới đặt) lên đầu
      const aUnread = !readIds.includes(a.id) ? 1 : 0;
      const bUnread = !readIds.includes(b.id) ? 1 : 0;
      if (aUnread !== bUnread) return bUnread - aUnread;

      // Ưu tiên 2: Thời điểm tạo mới nhất (createdAt giảm dần)
      const timeA = a.appointment.createdAt
        ? new Date(a.appointment.createdAt).getTime()
        : 0;
      const timeB = b.appointment.createdAt
        ? new Date(b.appointment.createdAt).getTime()
        : 0;
      if (timeA !== timeB) return timeB - timeA;

      // Ưu tiên 3: ID lớn hơn (mới hơn) lên đầu
      return Number(b.appointment.id || 0) - Number(a.appointment.id || 0);
    });
  }, [appointments, readIds]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !readIds.includes(n.id)).length,
    [notifications, readIds],
  );

  const filteredNotifications = useMemo(() => {
    return notifications.filter((item) => {
      if (filter === 'unread') {
        return !readIds.includes(item.id);
      }
      if (filter === 'upcoming') {
        return item.status === 'PENDING' || item.status === 'CONFIRMED';
      }
      return true;
    });
  }, [notifications, filter, readIds]);

  const handlePressItem = (item: AppointmentNotificationItem) => {
    onMarkRead(item.id, item.appointment.id);
    onClose();
    onOpenAppointments();
  };

  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={false}
      onRequestClose={onClose}
    >
      <View style={styles.container}>
        <StatusBar barStyle="light-content" />

        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backBtn}
            onPress={onClose}
            activeOpacity={0.75}
          >
            <Text style={styles.backBtnText}>‹</Text>
          </TouchableOpacity>

          <View style={styles.headerCenter}>
            <Text style={styles.headerTitle}>Thông báo lịch hẹn</Text>
            {unreadCount > 0 ? (
              <View style={styles.unreadPill}>
                <Text style={styles.unreadPillText}>{unreadCount} mới</Text>
              </View>
            ) : null}
          </View>

          <TouchableOpacity
            style={styles.markAllBtn}
            onPress={() => onMarkAllRead(notifications.map((n) => n.id))}
            disabled={unreadCount === 0}
            activeOpacity={0.75}
          >
            <Text
              style={[
                styles.markAllText,
                unreadCount === 0 && styles.markAllTextDisabled,
              ]}
            >
              Đọc tất cả
            </Text>
          </TouchableOpacity>
        </View>

        {/* Filter Tabs */}
        <View style={styles.filterRow}>
          {(
            [
              { key: 'all', label: `Tất cả (${notifications.length})` },
              { key: 'unread', label: `Chưa đọc (${unreadCount})` },
              { key: 'upcoming', label: 'Sắp tới' },
            ] as const
          ).map((tab) => {
            const isActive = filter === tab.key;
            return (
              <TouchableOpacity
                key={tab.key}
                style={[styles.filterTab, isActive && styles.filterTabActive]}
                onPress={() => setFilter(tab.key)}
                activeOpacity={0.8}
              >
                <Text
                  style={[
                    styles.filterTabText,
                    isActive && styles.filterTabTextActive,
                  ]}
                >
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Content */}
        {loading ? (
          <View style={styles.centerBox}>
            <ActivityIndicator size="large" color="#38BDF8" />
            <Text style={styles.centerSubText}>
              Đang tải thông báo cập nhật lịch hẹn...
            </Text>
          </View>
        ) : filteredNotifications.length === 0 ? (
          <View style={styles.centerBox}>
            <View style={styles.emptyIconCircle}>
              <AppIcon name="bell" size={28} color="#38BDF8" />
            </View>
            <Text style={styles.emptyTitle}>Không có thông báo nào</Text>
            <Text style={styles.centerSubText}>
              {filter === 'unread'
                ? 'Bạn đã xem hết tất cả thông báo cập nhật lịch hẹn.'
                : 'Khi bạn đặt lịch hoặc salon cập nhật trạng thái lịch hẹn, thông báo sẽ hiển thị tại đây.'}
            </Text>
          </View>
        ) : (
          <ScrollView
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
          >
            {filteredNotifications.map((item) => {
              const isUnread = !readIds.includes(item.id);
              return (
                <TouchableOpacity
                  key={item.id}
                  style={[
                    styles.notifCard,
                    isUnread && styles.notifCardUnread,
                  ]}
                  onPress={() => handlePressItem(item)}
                  activeOpacity={0.82}
                >
                  <View style={styles.notifTopRow}>
                    <View
                      style={[
                        styles.statusBadge,
                        { backgroundColor: item.badgeBg },
                      ]}
                    >
                      <View
                        style={[
                          styles.statusDot,
                          { backgroundColor: item.accentColor },
                        ]}
                      />
                      <Text
                        style={[
                          styles.statusBadgeText,
                          { color: item.accentColor },
                        ]}
                      >
                        {item.statusLabel}
                      </Text>
                    </View>

                    <View style={styles.timeWrapper}>
                      <Text style={styles.timeText}>{item.timeLabel}</Text>
                      {isUnread ? <View style={styles.unreadDot} /> : null}
                    </View>
                  </View>

                  <Text style={styles.notifTitle}>{item.title}</Text>
                  <Text style={styles.notifMessage}>{item.message}</Text>

                  {item.policyNotice ? (
                    <View style={styles.policyNoticeBox}>
                      <View style={styles.policyNoticeIcon}>
                        <AppIcon name="clock" size={13} color="#FBBF24" />
                      </View>
                      <Text style={styles.policyNoticeText}>
                        {item.policyNotice}
                      </Text>
                    </View>
                  ) : null}

                  <View style={styles.notifFooterRow}>
                    <Text style={styles.notifActionLink}>
                      Xem chi tiết lịch hẹn ›
                    </Text>

                    {item.status === 'COMPLETED' && onOpenReview ? (
                      <TouchableOpacity
                        style={styles.reviewMiniBtn}
                        onPress={() => {
                          onMarkRead(item.id, item.appointment.id);
                          onClose();
                          onOpenReview(item.appointment);
                        }}
                        activeOpacity={0.8}
                      >
                        <Text style={styles.reviewMiniBtnText}>
                          ★ Đánh giá ngay
                        </Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        )}
      </View>
    </Modal>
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
    paddingTop:
      Platform.OS === 'android' ? (StatusBar.currentHeight || 28) + 12 : 48,
    paddingBottom: 12,
    backgroundColor: '#081224',
    borderBottomWidth: 1,
    borderBottomColor: '#122038',
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#13233C',
    borderWidth: 1,
    borderColor: '#1E3254',
    alignItems: 'center',
    justifyContent: 'center',
  },
  backBtnText: {
    color: '#FFFFFF',
    fontSize: 24,
    fontWeight: '300',
    marginTop: -2,
  },
  headerCenter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerTitle: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '700',
  },
  unreadPill: {
    backgroundColor: 'rgba(56, 189, 248, 0.18)',
    borderWidth: 1,
    borderColor: '#38BDF8',
    borderRadius: 10,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  unreadPillText: {
    color: '#38BDF8',
    fontSize: 11,
    fontWeight: '700',
  },
  markAllBtn: {
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  markAllText: {
    color: '#60A5FA',
    fontSize: 12.5,
    fontWeight: '700',
  },
  markAllTextDisabled: {
    color: '#475569',
  },
  filterRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#0F1C33',
  },
  filterTab: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 16,
    backgroundColor: '#0E1A2F',
    borderWidth: 1,
    borderColor: '#1B2E4F',
  },
  filterTabActive: {
    backgroundColor: 'rgba(56, 189, 248, 0.16)',
    borderColor: '#38BDF8',
  },
  filterTabText: {
    color: '#94A3B8',
    fontSize: 12.5,
    fontWeight: '600',
  },
  filterTabTextActive: {
    color: '#38BDF8',
    fontWeight: '700',
  },
  centerBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    gap: 12,
  },
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(56, 189, 248, 0.12)',
    borderWidth: 1,
    borderColor: '#1E3A5F',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '700',
  },
  centerSubText: {
    color: '#8E9CAE',
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
  listContent: {
    padding: 16,
    paddingBottom: 36,
    gap: 12,
  },
  notifCard: {
    backgroundColor: '#0C172B',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#192C4D',
    padding: 15,
  },
  notifCardUnread: {
    backgroundColor: '#10203B',
    borderColor: '#254D85',
  },
  notifTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  statusBadgeText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  timeWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  timeText: {
    color: '#8E9CAE',
    fontSize: 11.5,
    fontWeight: '600',
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#38BDF8',
  },
  notifTitle: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '700',
    marginBottom: 5,
  },
  notifMessage: {
    color: '#94A3B8',
    fontSize: 12.5,
    lineHeight: 18.5,
    marginBottom: 10,
  },
  policyNoticeBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: 'rgba(245, 158, 11, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.32)',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginBottom: 10,
  },
  policyNoticeIcon: {
    marginTop: 2,
  },
  policyNoticeText: {
    flex: 1,
    color: '#FDE68A',
    fontSize: 12,
    lineHeight: 17.5,
    fontWeight: '500',
  },
  notifFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#172947',
  },
  notifActionLink: {
    color: '#60A5FA',
    fontSize: 12.5,
    fontWeight: '700',
  },
  reviewMiniBtn: {
    backgroundColor: 'rgba(245, 158, 11, 0.15)',
    borderWidth: 1,
    borderColor: '#F59E0B',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  reviewMiniBtnText: {
    color: '#FBBF24',
    fontSize: 11.5,
    fontWeight: '700',
  },
});

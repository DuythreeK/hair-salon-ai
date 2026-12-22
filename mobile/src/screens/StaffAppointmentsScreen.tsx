import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  RefreshControl,
  ActivityIndicator,
  Linking,
} from 'react-native';
import { AuthUser } from '../types/auth';
import { HairStyleItem } from '../types/hairstyle';
import { AppointmentRecord, AppointmentStatusType } from '../types/booking';
import {
  fetchStaffAppointmentsPagedApi,
  fetchSimpleStaffOptionsApi,
  confirmAppointmentApi,
  completeAppointmentApi,
} from '../services/bookingApi';
import {
  getVietnamDateOffsetStr,
  getVietnamTodayStr,
} from '../utils/vietnamTime';
import { StaffAvatar } from '../components/StaffAvatar';
import { AppIcon } from '../components/AppIcon';
import { AdminPaginationBar } from '../components/AdminPaginationBar';
import {
  ConsultationAIContext,
  ConsultationModal,
} from '../components/ConsultationModal';
import { AITryOnResultRecord } from '../types/hairstyle';
import { useToast } from '../components/Toast';
import { useCustomDialog } from '../components/CustomDialog';

interface StaffAppointmentsScreenProps {
  user: AuthUser;
  onMenuPress?: () => void;
  onNotificationPress?: () => void;
  hasUnreadNotifications?: boolean;
  onSwitchToCustomerRole?: () => void;
  onOpenAITryOn?: (hairStyle?: HairStyleItem | null) => void;
  pendingAIResult?: {
    hairStyle: HairStyleItem;
    customOptions: Record<string, string>;
    result: AITryOnResultRecord | null;
    nonce: number;
  } | null;
  onConsumeAIResult?: () => void;
}

type StatusFilter = 'all' | 'PENDING' | 'CONFIRMED' | 'COMPLETED';
type DateFilter = 'all' | 'today' | 'tomorrow';

interface StaffFilterOption {
  id: string;
  name: string;
}

const DEFAULT_STAFF_FILTER: StaffFilterOption[] = [
  { id: 'all', name: 'Tất cả salon (Chờ duyệt)' },
];

export const StaffAppointmentsScreen: React.FC<StaffAppointmentsScreenProps> = ({
  user,
  onMenuPress,
  onNotificationPress,
  hasUnreadNotifications = false,
  onSwitchToCustomerRole,
  onOpenAITryOn,
  pendingAIResult,
  onConsumeAIResult,
}) => {
  const toast = useToast();
  const dialog = useCustomDialog();

  const [appointments, setAppointments] = useState<AppointmentRecord[]>([]);
  const [consultTarget, setConsultTarget] = useState<AppointmentRecord | null>(
    null,
  );
  const [lastConsultAppt, setLastConsultAppt] =
    useState<AppointmentRecord | null>(null);
  const [consultAIContext, setConsultAIContext] =
    useState<ConsultationAIContext | null>(null);
  const lastConsumedAINonceRef = useRef<number | null>(null);

  useEffect(() => {
    if (!pendingAIResult) return;
    if (lastConsumedAINonceRef.current === pendingAIResult.nonce) return;
    lastConsumedAINonceRef.current = pendingAIResult.nonce;

    const targetAppt =
      lastConsultAppt ||
      appointments.find((a) => a.status === 'CONFIRMED' || a.status === 'PENDING') ||
      null;
    if (targetAppt) {
      setConsultAIContext({
        hairStyleId: String(pendingAIResult.hairStyle.id),
        customOptions: pendingAIResult.customOptions,
        aiTryOnResultId: pendingAIResult.result?.id || null,
        aiTryOnResultImageUrl: pendingAIResult.result?.resultImageUrl || null,
      });
      setConsultTarget(targetAppt);
    }
    if (onConsumeAIResult) onConsumeAIResult();
  }, [pendingAIResult, lastConsultAppt, appointments, onConsumeAIResult]);
  const [salonStaffs, setSalonStaffs] =
    useState<StaffFilterOption[]>(DEFAULT_STAFF_FILTER);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [dateFilter, setDateFilter] = useState<DateFilter>('all');
  const [selectedStaffFilter, setSelectedStaffFilter] = useState<string>('all');
  const [page, setPage] = useState<number>(1);
  const [total, setTotal] = useState<number>(0);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [stats, setStats] = useState({
    pendingCount: 0,
    confirmedCount: 0,
    completedCount: 0,
  });
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const staffId = user.staffId || user.id || '1';
  const toastRef = useRef(toast);
  toastRef.current = toast;
  const scrollViewRef = useRef<React.ComponentRef<typeof ScrollView> | null>(
    null,
  );
  const PAGE_LIMIT = 10;

  // Tải danh sách nhân viên rút gọn (1 query nhẹ, không chạy thuật toán đề xuất)
  useEffect(() => {
    let mounted = true;
    fetchSimpleStaffOptionsApi()
      .then((list) => {
        if (!mounted || list.length === 0) return;
        const mapped: StaffFilterOption[] = list.map((s) => ({
          id: String(s.id),
          name: s.fullName,
        }));
        setSalonStaffs([...DEFAULT_STAFF_FILTER, ...mapped]);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  const loadAppointments = useCallback(async () => {
    try {
      const targetDate =
        dateFilter === 'today'
          ? getVietnamTodayStr()
          : dateFilter === 'tomorrow'
          ? getVietnamDateOffsetStr(1)
          : undefined;

      const res = await fetchStaffAppointmentsPagedApi({
        staffId: selectedStaffFilter,
        status: statusFilter,
        date: targetDate,
        page,
        limit: PAGE_LIMIT,
      });

      setAppointments(res.data);
      setTotal(res.total);
      setTotalPages(res.totalPages);
      setStats(res.stats);
    } catch (err: any) {
      toastRef.current.error(
        err?.message || 'Không thể tải danh sách lịch hẹn',
        'Lỗi',
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [selectedStaffFilter, statusFilter, dateFilter, page]);

  useEffect(() => {
    setLoading(true);
    loadAppointments();
  }, [loadAppointments]);

  const handleSelectStaffFilter = (id: string) => {
    setSelectedStaffFilter(id);
    setPage(1);
  };

  const handleSelectStatusFilter = (status: StatusFilter) => {
    setStatusFilter(status);
    setPage(1);
  };

  const handleSelectDateFilter = (d: DateFilter) => {
    setDateFilter(d);
    setPage(1);
  };

  const handleChangePage = (nextPage: number) => {
    setPage(nextPage);
    scrollViewRef.current?.scrollTo({ y: 0, animated: true });
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadAppointments();
  };

  // Số lượng thống kê lấy trực tiếp từ Server (GROUP BY status)
  const { pendingCount, confirmedCount, completedCount } = stats;
  const totalSummaryCount = pendingCount + confirmedCount + completedCount;
  const filteredAppointments = appointments;

  // Nhân viên xác nhận lịch hẹn (PENDING -> CONFIRMED)
  const handleConfirmAppointment = (appt: AppointmentRecord) => {
    dialog.confirm({
      title: 'Xác nhận lịch hẹn',
      message: `Bạn có chắc chắn muốn xác nhận lịch hẹn #${appt.id} cho khách hàng ${appt.customerName} lúc ${appt.startTime} ngày ${appt.appointmentDate}?`,
      confirmText: 'Xác nhận',
      cancelText: 'Hủy',
      type: 'info',
      onConfirm: async () => {
        setActionLoadingId(appt.id);
        try {
          const updated = await confirmAppointmentApi(appt.id);
          setAppointments((prev) =>
            prev.map((item) => (item.id === appt.id ? updated : item)),
          );
          setStats((prev) => ({
            ...prev,
            pendingCount: Math.max(0, prev.pendingCount - 1),
            confirmedCount: prev.confirmedCount + 1,
          }));
          toast.success(
            `Đã xác nhận lịch hẹn của ${appt.customerName} thành công!`,
            'Xác nhận lịch hẹn',
          );
        } catch (err: any) {
          toast.error(err?.message || 'Không thể xác nhận lịch hẹn', 'Lỗi');
        } finally {
          setActionLoadingId(null);
        }
      },
    });
  };

  // Nhân viên tích hoàn thành lịch hẹn (CONFIRMED -> COMPLETED)
  const handleCompleteAppointment = (appt: AppointmentRecord) => {
    dialog.confirm({
      title: 'Hoàn thành phục vụ',
      message: `Tích hoàn thành cho lịch hẹn #${appt.id} của khách hàng ${appt.customerName}?\n\nSau khi hoàn thành, khách hàng sẽ nhận được thông báo và có thể đánh giá tay nghề của bạn!`,
      confirmText: 'Tích hoàn thành',
      cancelText: 'Để sau',
      type: 'success',
      onConfirm: async () => {
        setActionLoadingId(appt.id);
        try {
          const updated = await completeAppointmentApi(appt.id);
          setAppointments((prev) =>
            prev.map((item) => (item.id === appt.id ? updated : item)),
          );
          setStats((prev) => ({
            ...prev,
            confirmedCount: Math.max(0, prev.confirmedCount - 1),
            completedCount: prev.completedCount + 1,
          }));
          toast.success(
            `Đã đánh dấu hoàn thành dịch vụ cho ${appt.customerName}! Khách có thể gửi đánh giá cho bạn.`,
            'Đã hoàn thành',
          );
        } catch (err: any) {
          toast.error(err?.message || 'Không thể cập nhật trạng thái', 'Lỗi');
        } finally {
          setActionLoadingId(null);
        }
      },
    });
  };

  // Gọi điện cho khách hàng
  const handleCallCustomer = (phone?: string) => {
    if (!phone) {
      toast.info('Khách hàng chưa để lại số điện thoại');
      return;
    }
    Linking.openURL(`tel:${phone.replace(/\s+/g, '')}`).catch(() => {
      toast.info(`Số điện thoại khách hàng: ${phone}`, 'Liên hệ khách');
    });
  };

  const getStatusBadge = (status: AppointmentStatusType) => {
    switch (status) {
      case 'PENDING':
        return {
          bg: '#3A2810',
          border: '#B45309',
          color: '#FBBF24',
          label: 'Chờ bạn xác nhận',
        };
      case 'CONFIRMED':
        return {
          bg: '#102A45',
          border: '#2563EB',
          color: '#60A5FA',
          label: 'Đã xác nhận',
        };
      case 'COMPLETED':
        return {
          bg: '#0E312D',
          border: '#10B981',
          color: '#34D399',
          label: 'Đã hoàn thành',
        };
      case 'NO_SHOW':
        return {
          bg: '#3B2314',
          border: '#F97316',
          color: '#FB923C',
          label: 'Không đến',
        };
      case 'CANCELLED':
      default:
        return {
          bg: '#33141B',
          border: '#EF4444',
          color: '#F87171',
          label: 'Đã hủy',
        };
    }
  };

  return (
    <View style={styles.container}>
      {/* Top Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.iconButton}
          onPress={onMenuPress}
          activeOpacity={0.7}
        >
          <AppIcon name="menu" size={22} color="#FFFFFF" />
        </TouchableOpacity>

        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>GIAO DIỆN NHÂN VIÊN</Text>
          <Text style={styles.headerSubtitle}>Quản lý & xác nhận lịch hẹn</Text>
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
        ref={scrollViewRef}
        style={styles.scrollArea}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor="#38BDF8"
          />
        }
      >
        {/* Profile Card Header */}
        <View style={styles.staffCard}>
          <View style={styles.staffRow}>
            <StaffAvatar
              type="default"
              avatarUrl={user.avatarUrl}
              size={56}
            />
            <View style={styles.staffInfo}>
              <View style={styles.roleTagRow}>
                <View style={styles.roleBadge}>
                  <Text style={styles.roleBadgeText}>STYLIST / NHÂN VIÊN</Text>
                </View>
                <View style={styles.ratingBadge}>
                  <Text style={styles.ratingText}>
                    ★ {Number(user.ratingAvg ?? 0).toFixed(1)}
                  </Text>
                </View>
              </View>
              <Text style={styles.staffName}>{user.fullName || `Nhân viên #${staffId}`}</Text>
              <Text style={styles.staffRole}>
                {user.roleTitle || 'Stylist tại salon'}
                {user.experienceYears ? ` · ${user.experienceYears} năm KN` : ''}
              </Text>
            </View>
          </View>

          {/* Quick Demo Switcher */}
          {onSwitchToCustomerRole && (
            <TouchableOpacity
              style={styles.roleSwitchBtn}
              activeOpacity={0.8}
              onPress={onSwitchToCustomerRole}
            >
              <Text style={styles.roleSwitchBtnText}>
                🔄 Chuyển sang xem tài khoản Khách hàng
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Bộ chọn Stylist / Toàn salon */}
        <View style={styles.staffFilterSection}>
          <Text style={styles.staffFilterSectionLabel}>XEM LỊCH THEO NHÂN VIÊN:</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.staffFilterScroll}
          >
            {salonStaffs.map((st) => {
              const active = selectedStaffFilter === st.id;
              return (
                <TouchableOpacity
                  key={st.id}
                  style={[
                    styles.staffFilterPill,
                    active && styles.staffFilterPillActive,
                  ]}
                  onPress={() => handleSelectStaffFilter(st.id)}
                >
                  <Text
                    style={[
                      styles.staffFilterPillText,
                      active && styles.staffFilterPillTextActive,
                    ]}
                  >
                    {st.name}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        {/* Counter Stats */}
        <View style={styles.statsRow}>
          <TouchableOpacity
            style={[
              styles.statBox,
              statusFilter === 'PENDING' && styles.statBoxActive,
            ]}
            onPress={() => handleSelectStatusFilter('PENDING')}
          >
            <Text style={[styles.statValue, { color: '#FBBF24' }]}>
              {pendingCount}
            </Text>
            <Text style={styles.statLabel}>Chờ duyệt</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.statBox,
              statusFilter === 'CONFIRMED' && styles.statBoxActive,
            ]}
            onPress={() => handleSelectStatusFilter('CONFIRMED')}
          >
            <Text style={[styles.statValue, { color: '#60A5FA' }]}>
              {confirmedCount}
            </Text>
            <Text style={styles.statLabel}>Đã nhận</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.statBox,
              statusFilter === 'COMPLETED' && styles.statBoxActive,
            ]}
            onPress={() => handleSelectStatusFilter('COMPLETED')}
          >
            <Text style={[styles.statValue, { color: '#34D399' }]}>
              {completedCount}
            </Text>
            <Text style={styles.statLabel}>Đã xong</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.statBox,
              statusFilter === 'all' && styles.statBoxActive,
            ]}
            onPress={() => handleSelectStatusFilter('all')}
          >
            <Text style={styles.statValue}>{totalSummaryCount}</Text>
            <Text style={styles.statLabel}>Tổng số</Text>
          </TouchableOpacity>
        </View>

        {/* Status Filter Tabs */}
        <View style={styles.filterSection}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterScroll}
          >
            {[
              { id: 'all', label: 'Tất cả trạng thái' },
              { id: 'PENDING', label: `Cần xác nhận (${pendingCount})` },
              { id: 'CONFIRMED', label: `Đã xác nhận (${confirmedCount})` },
              { id: 'COMPLETED', label: `Đã hoàn thành (${completedCount})` },
            ].map((tab) => {
              const active = statusFilter === tab.id;
              return (
                <TouchableOpacity
                  key={tab.id}
                  style={[
                    styles.filterPill,
                    active && styles.filterPillActive,
                  ]}
                  onPress={() => handleSelectStatusFilter(tab.id as StatusFilter)}
                >
                  <Text
                    style={[
                      styles.filterPillText,
                      active && styles.filterPillTextActive,
                    ]}
                  >
                    {tab.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {/* Date Filter Quick Chips */}
          <View style={styles.dateFilterRow}>
            {[
              { id: 'all', label: 'Tất cả ngày' },
              { id: 'today', label: 'Hôm nay' },
              { id: 'tomorrow', label: 'Ngày mai' },
            ].map((d) => (
              <TouchableOpacity
                key={d.id}
                style={[
                  styles.dateChip,
                  dateFilter === d.id && styles.dateChipActive,
                ]}
                onPress={() => handleSelectDateFilter(d.id as DateFilter)}
              >
                <Text
                  style={[
                    styles.dateChipText,
                    dateFilter === d.id && styles.dateChipTextActive,
                  ]}
                >
                  {d.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Appointments List */}
        <View style={styles.listContainer}>
          <Text style={styles.listSectionTitle}>
            DANH SÁCH LỊCH HẸN ({total})
          </Text>

          {loading ? (
            <View style={styles.loadingBox}>
              <ActivityIndicator size="large" color="#38BDF8" />
              <Text style={styles.loadingText}>Đang tải lịch hẹn nhân viên...</Text>
            </View>
          ) : filteredAppointments.length === 0 ? (
            <View style={styles.emptyBox}>
              <AppIcon name="calendar" size={40} color="#475569" />
              <Text style={styles.emptyTitle}>Chưa có lịch hẹn nào</Text>
              <Text style={styles.emptyDesc}>
                {statusFilter === 'PENDING'
                  ? 'Hiện không có lịch hẹn nào đang chờ bạn duyệt.'
                  : 'Không tìm thấy lịch hẹn phù hợp với bộ lọc hiện tại.'}
              </Text>
            </View>
          ) : (
            filteredAppointments.map((appt) => {
              const badge = getStatusBadge(appt.status);
              const isActionLoading = actionLoadingId === appt.id;

              return (
                <View key={appt.id} style={styles.apptCard}>
                  {/* Card Header */}
                  <View style={styles.apptCardHeader}>
                    <View style={styles.codeRow}>
                      <Text style={styles.apptCode}>{appt.bookingCode || `#HS-${appt.id}`}</Text>
                      <View
                        style={[
                          styles.statusBadge,
                          {
                            backgroundColor: badge.bg,
                            borderColor: badge.border,
                          },
                        ]}
                      >
                        <Text style={[styles.statusText, { color: badge.color }]}>
                          {badge.label}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.timeRow}>
                      <AppIcon name="clock" size={14} color="#38BDF8" />
                      <Text style={styles.timeText}>
                        {appt.startTime} - {appt.endTime} · {appt.appointmentDate}
                      </Text>
                    </View>
                  </View>

                  {/* Customer Info */}
                  <View style={styles.customerBox}>
                    <View style={styles.customerAvatarMini}>
                      <Text style={styles.customerAvatarInitial}>
                        {(appt.customerName || 'K')[0]}
                      </Text>
                    </View>
                    <View style={styles.customerDetails}>
                      <Text style={styles.customerName}>{appt.customerName || 'Khách hàng'}</Text>
                      <Text style={styles.assignedStaffText}>
                        Stylist: <Text style={styles.assignedStaffHighlight}>{appt.staffName || 'Nguyễn Minh Anh'}</Text>
                      </Text>
                      <Text style={styles.customerLocation}>
                        {appt.location || 'Salon · 123 Nguyễn Huệ, Q.1'}
                      </Text>
                    </View>
                    <TouchableOpacity
                      style={styles.callButton}
                      onPress={() => handleCallCustomer('0901234567')}
                      activeOpacity={0.7}
                    >
                      <Text style={styles.callButtonText}>📞 Gọi</Text>
                    </TouchableOpacity>
                  </View>

                  {/* Services & Hair Style */}
                  <View style={styles.serviceSection}>
                    <Text style={styles.serviceSectionLabel}>Dịch vụ khách đặt:</Text>
                    {appt.services && appt.services.length > 0 ? (
                      appt.services.map((svc, idx) => (
                        <View key={idx} style={styles.serviceItemRow}>
                          <Text style={styles.serviceNameDot}>• {svc.name}</Text>
                          <Text style={styles.servicePrice}>
                            {svc.price ? svc.price.toLocaleString('vi-VN') + 'đ' : ''}
                          </Text>
                        </View>
                      ))
                    ) : (
                      <Text style={styles.serviceNameDot}>• Dịch vụ tạo kiểu tóc</Text>
                    )}

                    {appt.hairStyleName && (
                      <View style={styles.hairStyleRow}>
                        <Text style={styles.hairStyleLabel}>Mẫu tóc:</Text>
                        <Text style={styles.hairStyleValue}>{appt.hairStyleName}</Text>
                      </View>
                    )}

                    {appt.note ? (
                      <View style={styles.noteBox}>
                        <Text style={styles.noteLabel}>Ghi chú khách:</Text>
                        <Text style={styles.noteContent}>"{appt.note}"</Text>
                      </View>
                    ) : null}

                    {(() => {
                      const svcSubtotal = (appt.services || []).reduce(
                        (sum, s) => sum + Number(s.price || 0),
                        0,
                      );
                      const discountAmt = Math.max(
                        0,
                        svcSubtotal - Number(appt.totalPrice || 0),
                      );
                      return discountAmt > 0 ? (
                        <View style={styles.discountRow}>
                          <Text style={styles.discountLabel}>
                            Ưu đãi VIP (10%):
                          </Text>
                          <Text style={styles.discountValue}>
                            -{discountAmt.toLocaleString('vi-VN')}đ
                          </Text>
                        </View>
                      ) : null;
                    })()}

                    <View style={styles.totalRow}>
                      <Text style={styles.totalLabel}>Tổng tiền:</Text>
                      <Text style={styles.totalPrice}>
                        {Number(appt.totalPrice || 0).toLocaleString('vi-VN')}đ
                      </Text>
                    </View>
                  </View>

                  {/* Action Buttons: Tùy theo trạng thái lịch */}
                  <View style={styles.actionRow}>
                    {appt.status === 'PENDING' && (
                      <TouchableOpacity
                        style={[
                          styles.confirmBtn,
                          isActionLoading && styles.btnDisabled,
                        ]}
                        activeOpacity={0.8}
                        disabled={isActionLoading}
                        onPress={() => handleConfirmAppointment(appt)}
                      >
                        {isActionLoading ? (
                          <ActivityIndicator size="small" color="#FFFFFF" />
                        ) : (
                          <>
                            <Text style={styles.confirmBtnText}>
                              ✓ Xác nhận lịch hẹn này
                            </Text>
                          </>
                        )}
                      </TouchableOpacity>
                    )}

                    {appt.status === 'CONFIRMED' && (
                      <View style={{ flex: 1, gap: 8 }}>
                        <TouchableOpacity
                          style={styles.consultBtn}
                          activeOpacity={0.8}
                          disabled={isActionLoading}
                          onPress={() => {
                            setConsultAIContext(null);
                            setLastConsultAppt(appt);
                            setConsultTarget(appt);
                          }}
                        >
                          <AppIcon name="sparkle" size={14} color="#38BDF8" />
                          <Text style={styles.consultBtnText}>
                            Tư vấn & Chốt dịch vụ
                          </Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={[
                            styles.completeBtn,
                            isActionLoading && styles.btnDisabled,
                          ]}
                          activeOpacity={0.8}
                          disabled={isActionLoading}
                          onPress={() => handleCompleteAppointment(appt)}
                        >
                          {isActionLoading ? (
                            <ActivityIndicator size="small" color="#FFFFFF" />
                          ) : (
                            <>
                              <Text style={styles.completeBtnText}>
                                ✔ Tích đã hoàn thành lịch
                              </Text>
                            </>
                          )}
                        </TouchableOpacity>
                      </View>
                    )}

                    {appt.status === 'COMPLETED' && (
                      <View style={styles.completedNotice}>
                        <Text style={styles.completedNoticeText}>
                          ✓ Đã hoàn tất phục vụ · Khách hàng có thể đánh giá bên app của họ
                        </Text>
                      </View>
                    )}
                  </View>
                </View>
              );
            })
          )}

          {!loading && total > 0 && (
            <AdminPaginationBar
              page={page}
              totalPages={totalPages}
              total={total}
              limit={PAGE_LIMIT}
              onPageChange={handleChangePage}
            />
          )}
        </View>
      </ScrollView>

      <ConsultationModal
        visible={consultTarget !== null}
        appointment={consultTarget}
        aiContext={consultAIContext}
        onClose={() => setConsultTarget(null)}
        onSaved={() => {
          setConsultAIContext(null);
          loadAppointments();
        }}
        onOpenAITryOn={(hs) => {
          if (consultTarget) setLastConsultAppt(consultTarget);
          if (onOpenAITryOn) onOpenAITryOn(hs);
        }}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#050B17',
  },
  consultBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: 'rgba(56, 189, 248, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.45)',
  },
  consultBtnText: {
    color: '#38BDF8',
    fontSize: 13.5,
    fontWeight: '700',
  },
  discountRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 6,
  },
  discountLabel: {
    color: '#94A3B8',
    fontSize: 12.5,
  },
  discountValue: {
    color: '#F87171',
    fontSize: 12.5,
    fontWeight: '700',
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
  staffCard: {
    backgroundColor: '#0C1B33',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#1E3A66',
    padding: 14,
    marginBottom: 16,
  },
  staffRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  staffInfo: {
    marginLeft: 12,
    flex: 1,
  },
  roleTagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  roleBadge: {
    backgroundColor: '#1E3A8A',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    marginRight: 8,
  },
  roleBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#93C5FD',
  },
  ratingBadge: {
    backgroundColor: '#352815',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  ratingText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FBBF24',
  },
  staffName: {
    fontSize: 17,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  staffRole: {
    fontSize: 12,
    color: '#94A3B8',
    marginTop: 2,
  },
  roleSwitchBtn: {
    marginTop: 12,
    backgroundColor: '#132847',
    borderWidth: 1,
    borderColor: '#2563EB',
    borderRadius: 10,
    paddingVertical: 8,
    alignItems: 'center',
  },
  roleSwitchBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#60A5FA',
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  statBox: {
    flex: 1,
    backgroundColor: '#0C1A30',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#172A45',
    paddingVertical: 10,
    alignItems: 'center',
    marginHorizontal: 3,
  },
  statBoxActive: {
    borderColor: '#38BDF8',
    backgroundColor: '#112544',
  },
  statValue: {
    fontSize: 18,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  statLabel: {
    fontSize: 11,
    color: '#94A3B8',
    marginTop: 2,
  },
  filterSection: {
    marginBottom: 16,
  },
  filterScroll: {
    paddingBottom: 8,
  },
  filterPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: '#0F1D33',
    borderWidth: 1,
    borderColor: '#1E3250',
    marginRight: 8,
  },
  filterPillActive: {
    backgroundColor: '#1D4ED8',
    borderColor: '#3B82F6',
  },
  filterPillText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#94A3B8',
  },
  filterPillTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  dateFilterRow: {
    flexDirection: 'row',
    marginTop: 6,
  },
  dateChip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: '#12223B',
    marginRight: 8,
  },
  dateChipActive: {
    backgroundColor: '#0284C7',
  },
  dateChipText: {
    fontSize: 11,
    color: '#94A3B8',
  },
  dateChipTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  listContainer: {
    marginTop: 4,
  },
  listSectionTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#64748B',
    marginBottom: 10,
    letterSpacing: 0.5,
  },
  loadingBox: {
    paddingVertical: 40,
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 10,
    color: '#94A3B8',
    fontSize: 13,
  },
  emptyBox: {
    backgroundColor: '#0A1526',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#172A45',
    padding: 30,
    alignItems: 'center',
    marginVertical: 10,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
    marginTop: 12,
  },
  emptyDesc: {
    fontSize: 12,
    color: '#94A3B8',
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 18,
  },
  apptCard: {
    backgroundColor: '#0B172B',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#1E3250',
    padding: 14,
    marginBottom: 14,
  },
  apptCardHeader: {
    borderBottomWidth: 1,
    borderBottomColor: '#172A45',
    paddingBottom: 10,
    marginBottom: 10,
  },
  codeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  apptCode: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
  },
  timeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 6,
  },
  timeText: {
    fontSize: 12,
    color: '#38BDF8',
    fontWeight: '600',
    marginLeft: 6,
  },
  customerBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#11223B',
    borderRadius: 10,
    padding: 10,
    marginBottom: 12,
  },
  customerAvatarMini: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#2563EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  customerAvatarInitial: {
    fontSize: 15,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  customerDetails: {
    marginLeft: 10,
    flex: 1,
  },
  customerName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  customerLocation: {
    fontSize: 11,
    color: '#94A3B8',
    marginTop: 1,
  },
  callButton: {
    backgroundColor: '#1E3A8A',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
  },
  callButtonText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#93C5FD',
  },
  serviceSection: {
    marginBottom: 12,
  },
  serviceSectionLabel: {
    fontSize: 12,
    color: '#94A3B8',
    marginBottom: 4,
  },
  serviceItemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  serviceNameDot: {
    fontSize: 13,
    color: '#E2E8F0',
    fontWeight: '600',
  },
  servicePrice: {
    fontSize: 13,
    color: '#F8FAFC',
    fontWeight: '600',
  },
  hairStyleRow: {
    flexDirection: 'row',
    marginTop: 4,
  },
  hairStyleLabel: {
    fontSize: 12,
    color: '#94A3B8',
  },
  hairStyleValue: {
    fontSize: 12,
    color: '#38BDF8',
    fontWeight: '600',
    marginLeft: 4,
  },
  noteBox: {
    backgroundColor: '#13233D',
    borderRadius: 8,
    padding: 8,
    marginTop: 6,
  },
  noteLabel: {
    fontSize: 10,
    color: '#94A3B8',
    fontWeight: '700',
  },
  noteContent: {
    fontSize: 12,
    color: '#CBD5E1',
    fontStyle: 'italic',
    marginTop: 2,
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#172A45',
  },
  totalLabel: {
    fontSize: 13,
    color: '#94A3B8',
    fontWeight: '600',
  },
  totalPrice: {
    fontSize: 16,
    fontWeight: '800',
    color: '#38BDF8',
  },
  actionRow: {
    marginTop: 4,
  },
  confirmBtn: {
    backgroundColor: '#F59E0B',
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#F59E0B',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 3,
  },
  confirmBtnText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#000000',
  },
  completeBtn: {
    backgroundColor: '#10B981',
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#10B981',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 3,
  },
  completeBtnText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  completedNotice: {
    backgroundColor: '#0E2E25',
    borderWidth: 1,
    borderColor: '#10B981',
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 10,
    alignItems: 'center',
  },
  completedNoticeText: {
    fontSize: 11,
    color: '#34D399',
    fontWeight: '600',
    textAlign: 'center',
  },
  btnDisabled: {
    opacity: 0.6,
  },
  staffFilterSection: {
    marginBottom: 16,
  },
  staffFilterSectionLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#8C9BB5',
    marginBottom: 8,
    letterSpacing: 0.5,
  },
  staffFilterScroll: {
    paddingBottom: 4,
  },
  staffFilterPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: '#0F1D33',
    borderWidth: 1,
    borderColor: '#1E3250',
    marginRight: 8,
  },
  staffFilterPillActive: {
    backgroundColor: '#0284C7',
    borderColor: '#38BDF8',
  },
  staffFilterPillText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#94A3B8',
  },
  staffFilterPillTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  assignedStaffText: {
    fontSize: 11,
    color: '#94A3B8',
    marginTop: 2,
  },
  assignedStaffHighlight: {
    color: '#38BDF8',
    fontWeight: '700',
  },
});

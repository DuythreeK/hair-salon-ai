import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  SafeAreaView,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { ServiceItem } from '../types/service';
import { AuthUser } from '../types/auth';
import { HairStyleItem } from '../types/hairstyle';
import {
  StaffMember,
  TimeSlot,
  AppointmentRecord,
} from '../types/booking';
import { MOCK_SERVICES } from '../services/mockData';
import { fetchServices, groupServicesByCategory } from '../services/api';
import {
  fetchRecommendedStaffs,
  fetchAvailableTimeSlots,
  createAppointmentApi,
  fetchMyAppointmentsApi,
  cancelAppointmentApi,
  MOCK_STAFF_MEMBERS,
} from '../services/bookingApi';
import { reviewApi } from '../services/reviewApi';
import { HairstyleAvatar } from '../components/HairstyleAvatar';
import { StaffAvatar } from '../components/StaffAvatar';
import { AppIcon } from '../components/AppIcon';
import { CustomerInvoiceModal } from '../components/CustomerInvoiceModal';
import { CustomerAppointmentDetailModal } from '../components/CustomerAppointmentDetailModal';
import { StaffDetailScreen } from './StaffDetailScreen';
import { StaffItem } from '../types/staff';
import {
  getVietnamCalendarDay,
  getVietnamTodayStr,
} from '../utils/vietnamTime';
import { useToast } from '../components/Toast';
import { useDialog } from '../components/CustomDialog';

export type BookingViewMode = 'wizard' | 'success' | 'my_appointments';
export type AppointmentFilterTab =
  | 'upcoming'
  | 'completed'
  | 'cancelled'
  | 'history';

interface BookingScreenProps {
  user: AuthUser | null;
  initialService?: ServiceItem | null;
  initialServices?: ServiceItem[] | null;
  initialHairStyle?: HairStyleItem | null;
  onClearInitialService?: () => void;
  onClearInitialServices?: () => void;
  onClearInitialHairStyle?: () => void;
  onNavigateHome?: () => void;
  initialViewMode?: BookingViewMode;
  initialApptFilter?: AppointmentFilterTab;
  onMenuPress?: () => void;
  onOpenReview?: (appointment: AppointmentRecord) => void;
}
type WizardStep = 1 | 2 | 3 | 4;

const WEEKDAY_LABELS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

function formatCurrency(amount: number): string {
  return `${Math.round(amount).toLocaleString('vi-VN')}đ`;
}

function formatDateDisplay(dateStr: string): string {
  const [y, m, d] = dateStr.split('-');
  if (!y || !m || !d) return dateStr;
  return `${d}/${m}/${y}`;
}

function formatFullVietnameseDate(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  const dateObj = new Date(y, m - 1, d);
  const days = [
    'Chủ Nhật',
    'Thứ Hai',
    'Thứ Ba',
    'Thứ Tư',
    'Thứ Năm',
    'Thứ Sáu',
    'Thứ Bảy',
  ];
  const dayName = days[dateObj.getDay()];
  return `${dayName}, ${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${y}`;
}

function getDefaultFutureDate(): {
  year: number;
  month: number;
  dateStr: string;
} {
  const tomorrow = getVietnamCalendarDay(1);
  return {
    year: tomorrow.year,
    month: tomorrow.month,
    dateStr: tomorrow.dateStr,
  };
}

function getStaffAvatarType(staffName: string): string {
  const lower = staffName.toLowerCase();
  if (lower.includes('bảo')) return 'undercut';
  if (lower.includes('hà')) return 'toc_dai_gon_song';
  if (lower.includes('lan')) return 'uon_xoan_song';
  if (lower.includes('nam')) return 'bob_ngan';
  if (lower.includes('kiệt')) return 'fade_nam';
  return 'layer_nu';
}

export const BookingScreen: React.FC<BookingScreenProps> = ({
  user,
  initialService,
  initialServices,
  initialHairStyle,
  onClearInitialService,
  onClearInitialServices,
  onClearInitialHairStyle,
  onNavigateHome,
  initialViewMode,
  initialApptFilter,
  onMenuPress,
  onOpenReview,
}) => {
  const toast = useToast();
  const dialog = useDialog();
  const defaultDateInfo = useMemo(() => getDefaultFutureDate(), []);

  const [viewMode, setViewMode] = useState<BookingViewMode>(
    initialViewMode || 'wizard',
  );
  const [activeHairStyle, setActiveHairStyle] =
    useState<HairStyleItem | null>(initialHairStyle || null);

  useEffect(() => {
    if (initialViewMode) {
      setViewMode(initialViewMode);
    }
  }, [initialViewMode]);
  const [step, setStep] = useState<WizardStep>(1);

  // Danh sách dịch vụ (Bước 1)
  const [allServices, setAllServices] = useState<ServiceItem[]>(
    MOCK_SERVICES.slice(0, 8),
  );
  const [servicesLoaded, setServicesLoaded] = useState<boolean>(false);
  const [selectedServiceIds, setSelectedServiceIds] = useState<string[]>([
    '1',
    '8',
  ]);

  // Danh sách nhân viên (Bước 2) - hỗ trợ chọn nhân viên cụ thể hoặc 'any' (Bất kỳ)
  const [staffList, setStaffList] =
    useState<StaffMember[]>(MOCK_STAFF_MEMBERS);
  const [selectedStaffId, setSelectedStaffId] = useState<string>('1');

  // Chọn ngày & khung giờ (Bước 3)
  const [calYear, setCalYear] = useState<number>(defaultDateInfo.year);
  const [calMonth, setCalMonth] = useState<number>(defaultDateInfo.month);
  const [selectedDate, setSelectedDate] = useState<string>(
    defaultDateInfo.dateStr,
  );
  const [timeSlots, setTimeSlots] = useState<TimeSlot[]>([]);
  const [selectedTime, setSelectedTime] = useState<string>('14:00');
  const [loadingSlots, setLoadingSlots] = useState<boolean>(false);

  // Ghi chú & trạng thái đặt lịch (Bước 4 & Thành công)
  const [note, setNote] = useState<string>('Muốn giữ độ dài ngang vai...');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [createdAppointment, setCreatedAppointment] =
    useState<AppointmentRecord | null>(null);

  // Lịch hẹn của tôi (Ảnh 16 & 17)
  const [myAppointments, setMyAppointments] = useState<AppointmentRecord[]>([]);
  const [reviewedApptIds, setReviewedApptIds] = useState<string[]>([]);
  const [apptFilter, setApptFilter] = useState<AppointmentFilterTab>(
    initialApptFilter || 'upcoming',
  );

  useEffect(() => {
    if (initialApptFilter) {
      setApptFilter(initialApptFilter);
    }
  }, [initialApptFilter]);
  const [loadingAppts, setLoadingAppts] = useState<boolean>(false);
  const [selectedTrackerAppt, setSelectedTrackerAppt] =
    useState<AppointmentRecord | null>(null);
  const [invoiceModalAppt, setInvoiceModalAppt] =
    useState<AppointmentRecord | null>(null);
  const [detailModalAppt, setDetailModalAppt] =
    useState<AppointmentRecord | null>(null);
  const [viewingStaffDetail, setViewingStaffDetail] =
    useState<StaffItem | null>(null);

  const handleOpenStaffDetail = (st: StaffMember) => {
    setViewingStaffDetail({
      id: st.id,
      userId: st.userId || st.id,
      fullName: st.fullName,
      title: st.roleTitle,
      email: st.email || '',
      phoneNumber: st.phoneNumber || '',
      avatarUrl: st.avatarUrl || null,
      bio: st.bio,
      experienceYears: st.experienceYears,
      ratingAvg: st.ratingAvg,
      avatarType: 'default',
      reviewCount: 0,
      appointmentCount: '0',
      specializedHairStyles: [],
    });
  };

  // Tải danh sách dịch vụ từ Backend
  useEffect(() => {
    let mounted = true;
    fetchServices({ page: 1, limit: 50, category: 'all', search: '' })
      .then((res) => {
        if (mounted && res.data.length > 0) {
          setAllServices((prev) => {
            const incomingIds = new Set(res.data.map((s) => s.id));
            const extras = prev.filter(
              (p) => !incomingIds.has(p.id) && p.id.startsWith('hs_booking_'),
            );
            return [...extras, ...res.data];
          });
        }
      })
      .catch(() => {})
      .finally(() => {
        if (mounted) {
          setServicesLoaded(true);
        }
      });
    return () => {
      mounted = false;
    };
  }, []);

  // Nếu người dùng bấm "Đặt lịch với kiểu tóc này" từ AI Try-On hoặc Chi tiết kiểu tóc
  useEffect(() => {
    if (!servicesLoaded || !initialHairStyle) return;

    setActiveHairStyle(initialHairStyle);
    setNote(`Đặt lịch mẫu tóc: ${initialHairStyle.name}`);

    // Chỉ tự gợi ý nếu không có danh sách dịch vụ được chọn sẵn từ modal
    if (
      (!initialServices || initialServices.length === 0) &&
      !initialService
    ) {
      const relatedNames = (initialHairStyle.relatedServices || []).map((n) =>
        n.toLowerCase(),
      );
      const matchedServices = allServices.filter((svc) => {
        const sName = svc.name.toLowerCase();
        return (
          relatedNames.some((r) => sName.includes(r) || r.includes(sName)) ||
          (initialHairStyle.genderCategory === 'MALE' &&
            sName.includes('cắt tóc nam')) ||
          (initialHairStyle.genderCategory !== 'MALE' &&
            sName.includes('cắt tóc nữ'))
        );
      });

      if (matchedServices.length > 0) {
        setSelectedServiceIds(matchedServices.slice(0, 2).map((s) => s.id));
      }
    }

    setViewMode('wizard');
    setStep(1);
    if (onClearInitialHairStyle) {
      onClearInitialHairStyle();
    }
  }, [
    servicesLoaded,
    initialHairStyle,
    initialService,
    initialServices,
    allServices,
    onClearInitialHairStyle,
  ]);

  // Nếu người dùng chọn nhiều dịch vụ đi kèm từ Modal chi tiết kiểu tóc
  useEffect(() => {
    if (!servicesLoaded || !initialServices || initialServices.length === 0) {
      return;
    }

    const missing: ServiceItem[] = [];
    const resolvedIds: string[] = [];

    initialServices.forEach((svc) => {
      const cleanId = svc.id.replace('hs_booking_', '');
      const matchedById = allServices.find((s) => s.id === cleanId);
      const matchedByName = !matchedById
        ? allServices.find(
            (s) => s.name.toLowerCase() === svc.name.toLowerCase(),
          )
        : undefined;
      const matched = matchedById || matchedByName;

      if (matched) {
        resolvedIds.push(matched.id);
      } else {
        missing.push(svc);
        resolvedIds.push(svc.id);
      }
    });

    if (missing.length > 0) {
      setAllServices((prev) => {
        const existingIds = new Set(prev.map((p) => p.id));
        const toAdd = missing.filter((m) => !existingIds.has(m.id));
        return toAdd.length > 0 ? [...toAdd, ...prev] : prev;
      });
    }

    const seenCategories = new Set<string>();
    const uniqueByCategoryIds: string[] = [];
    Array.from(new Set(resolvedIds)).forEach((id) => {
      const svc =
        allServices.find((s) => s.id === id) ||
        missing.find((m) => m.id === id);
      const cat = svc?.category || 'other';
      if (!seenCategories.has(cat)) {
        seenCategories.add(cat);
        uniqueByCategoryIds.push(id);
      }
    });

    setSelectedServiceIds(uniqueByCategoryIds);
    setViewMode('wizard');
    setStep(1);
    if (onClearInitialServices) {
      onClearInitialServices();
    }
  }, [servicesLoaded, initialServices, allServices, onClearInitialServices]);

  // Nếu người dùng bấm "Đặt lịch" từ một Dịch vụ hoặc Kiểu tóc cụ thể
  useEffect(() => {
    if (!servicesLoaded || !initialService) return;

    const cleanId = initialService.id.replace('hs_booking_', '');
    const matched =
      allServices.find((s) => s.id === cleanId) ||
      allServices.find(
        (s) => s.name.toLowerCase() === initialService.name.toLowerCase(),
      );
    if (matched) {
      setSelectedServiceIds([matched.id]);
    } else {
      setAllServices((prev) => {
        if (prev.some((p) => p.id === initialService.id)) return prev;
        return [initialService, ...prev];
      });
      setSelectedServiceIds([initialService.id]);
    }
    setViewMode('wizard');
    setStep(1);
    if (onClearInitialService) {
      onClearInitialService();
    }
  }, [servicesLoaded, initialService, allServices, onClearInitialService]);

  // Các dịch vụ đã chọn + tổng tiền + tổng thời lượng
  const selectedServices = useMemo(() => {
    return allServices.filter((s) => selectedServiceIds.includes(s.id));
  }, [allServices, selectedServiceIds]);

  const totalDurationMinutes = useMemo(() => {
    return selectedServices.reduce(
      (sum, s) => sum + (s.durationMinutes || 45),
      0,
    );
  }, [selectedServices]);

  const subtotalPrice = useMemo(() => {
    return selectedServices.reduce((sum, s) => sum + (s.price || 0), 0);
  }, [selectedServices]);

  const discountAmount = useMemo(() => {
    if (
      user?.membershipLevel &&
      (user.membershipLevel.toLowerCase().includes('vàng') ||
        user.membershipLevel.toUpperCase().includes('VIP'))
    ) {
      return Math.round(subtotalPrice * 0.1);
    }
    return 0;
  }, [subtotalPrice, user]);

  const finalTotalPrice = useMemo(() => {
    return Math.max(0, subtotalPrice - discountAmount);
  }, [subtotalPrice, discountAmount]);

  const selectedStaffObj = useMemo(() => {
    if (selectedStaffId === 'any') return null;
    return (
      staffList.find((s) => s.id === selectedStaffId) || staffList[0] || null
    );
  }, [staffList, selectedStaffId]);

  const estimatedEndTime = useMemo(() => {
    const [h, m] = selectedTime.split(':').map(Number);
    const endMins = (h || 0) * 60 + (m || 0) + totalDurationMinutes;
    const endH = Math.floor(endMins / 60);
    const endM = endMins % 60;
    return `${String(endH).padStart(2, '0')}:${String(endM).padStart(2, '0')}`;
  }, [selectedTime, totalDurationMinutes]);

  // Tải danh sách nhân viên gợi ý khi sang Bước 2
  useEffect(() => {
    const names = selectedServices.map((s) => s.name);
    fetchRecommendedStaffs(names).then((list) => {
      if (list.length > 0) {
        setStaffList(list);
      }
    });
  }, [selectedServices]);

  // Tải khung giờ trống khi thay đổi Nhân viên, Ngày hoặc Tổng thời lượng
  const loadAvailableSlots = useCallback(async () => {
    if (totalDurationMinutes <= 0) return;
    setLoadingSlots(true);
    try {
      const res = await fetchAvailableTimeSlots({
        staffId: selectedStaffId,
        date: selectedDate,
        durationMinutes: totalDurationMinutes,
        serviceIds: selectedServiceIds,
      });
      setTimeSlots(res.slots);

      // Nếu khung giờ đang chọn bị kín lịch, tự động chuyển sang khung giờ trống đầu tiên
      const currentSlot = res.slots.find((sl) => sl.time === selectedTime);
      if (!currentSlot || !currentSlot.available) {
        const firstAvailable = res.slots.find((sl) => sl.available);
        setSelectedTime(firstAvailable ? firstAvailable.time : '');
      }
    } finally {
      setLoadingSlots(false);
    }
  }, [selectedStaffId, selectedDate, totalDurationMinutes, selectedServiceIds, selectedTime]);

  useEffect(() => {
    loadAvailableSlots();
  }, [loadAvailableSlots]);

  // Tải danh sách Lịch hẹn của tôi (không phụ thuộc selectedTrackerAppt để không reload lại trang khi bấm Chi tiết)
  const loadMyAppointments = useCallback(async () => {
    setLoadingAppts(true);
    try {
      const cid = user?.customerId || '1';
      const [list, myReviews] = await Promise.all([
        fetchMyAppointmentsApi(cid),
        reviewApi.getMyReviews(cid).catch(() => []),
      ]);
      setMyAppointments(list);
      setReviewedApptIds(
        myReviews
          .map((r) => String(r.appointmentId || ''))
          .filter((id) => id.length > 0),
      );
      if (list.length > 0) {
        setSelectedTrackerAppt((prev) => prev || list[0]);
      }
    } finally {
      setLoadingAppts(false);
    }
  }, [user?.customerId]);

  const isApptReviewed = (apptId?: string | null) =>
    Boolean(apptId && reviewedApptIds.includes(String(apptId)));

  useEffect(() => {
    if (viewMode === 'my_appointments') {
      loadMyAppointments();
    }
  }, [viewMode, loadMyAppointments]);

  const groupedAllServices = useMemo(
    () => groupServicesByCategory(allServices),
    [allServices],
  );

  const toggleService = (id: string) => {
    const target = allServices.find((s) => s.id === id);
    const targetCategory = target?.category || 'other';

    setSelectedServiceIds((prev) => {
      if (prev.includes(id)) {
        return prev.filter((item) => item !== id);
      }
      // Mỗi category chỉ được chọn tối đa 1 dịch vụ (chọn dịch vụ mới sẽ thay thế dịch vụ cũ cùng nhóm)
      const withoutSameCategory = prev.filter((existingId) => {
        const existingSvc = allServices.find((s) => s.id === existingId);
        return (existingSvc?.category || 'other') !== targetCategory;
      });
      return [...withoutSameCategory, id];
    });
  };

  const handleGoToStep = (targetStep: 1 | 2 | 3 | 4) => {
    if (targetStep <= step) {
      setStep(targetStep);
      return;
    }
    if (targetStep >= 2 && selectedServices.length === 0) {
      toast.warning(
        'Vui lòng chọn ít nhất 1 dịch vụ trước khi sang bước tiếp theo.',
        'Chưa chọn dịch vụ',
      );
      return;
    }
    if (targetStep >= 3 && !selectedStaffId) {
      toast.warning(
        'Vui lòng chọn nhân viên thực hiện (hoặc "Bất kỳ nhân viên nào") trước khi tiếp tục.',
        'Chưa chọn nhân viên',
      );
      return;
    }
    if (targetStep >= 4) {
      if (step < 3) {
        toast.warning(
          'Vui lòng chọn ngày và khung giờ ở Bước 3 trước khi sang Bước 4 (Xác nhận).',
          'Chưa chọn ngày & giờ',
        );
        return;
      }
      const validSlot = timeSlots.find(
        (s) => s.time === selectedTime && s.available,
      );
      if (!selectedDate || !selectedTime || !validSlot) {
        toast.warning(
          'Vui lòng chọn một khung giờ còn trống trước khi sang bước xác nhận.',
          'Chưa chọn khung giờ trống',
        );
        return;
      }
    }
    setStep(targetStep);
  };

  // Điều hướng tháng trên lịch
  const handlePrevMonth = () => {
    if (calMonth === 1) {
      setCalMonth(12);
      setCalYear((y) => y - 1);
    } else {
      setCalMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (calMonth === 12) {
      setCalMonth(1);
      setCalYear((y) => y + 1);
    } else {
      setCalMonth((m) => m + 1);
    }
  };

  // Sinh các ô ngày trong tháng
  const calendarDays = useMemo(() => {
    const daysInMonth = new Date(calYear, calMonth, 0).getDate();
    const firstDayJS = new Date(calYear, calMonth - 1, 1).getDay(); // 0=CN, 1=T2...
    const leadingEmpty = firstDayJS === 0 ? 6 : firstDayJS - 1;

    const todayStr = getVietnamTodayStr();

    const cells: Array<{
      key: string;
      day: number | null;
      dateStr: string;
      isPast: boolean;
    }> = [];

    for (let i = 0; i < leadingEmpty; i++) {
      cells.push({ key: `empty_${i}`, day: null, dateStr: '', isPast: true });
    }

    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${calYear}-${String(calMonth).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({
        key: dateStr,
        day: d,
        dateStr,
        isPast: dateStr < todayStr,
      });
    }

    return cells;
  }, [calYear, calMonth]);

  // Xử lý xác nhận đặt lịch ở Bước 4
  const handleConfirmBooking = async () => {
    if (selectedServices.length === 0) {
      toast.warning('Vui lòng chọn ít nhất một dịch vụ.', 'Thiếu thông tin');
      setStep(1);
      return;
    }
    if (!selectedTime) {
      toast.warning(
        'Vui lòng chọn ngày hoặc khung giờ còn trống.',
        'Hết khung giờ trống',
      );
      setStep(3);
      return;
    }

    setSubmitting(true);
    try {
      const created = await createAppointmentApi({
        customerId: user?.customerId || '1',
        serviceIds: selectedServiceIds,
        staffId: selectedStaffId,
        hairStyleId: activeHairStyle?.id || null,
        appointmentDate: selectedDate,
        startTime: selectedTime,
        discountAmount,
        note,
      });

      setCreatedAppointment(created);
      setSelectedTrackerAppt(created);
      setViewMode('success');
      toast.success(
        `Lịch hẹn ${created.bookingCode} đã được tạo thành công!`,
        'Đặt lịch thành công',
      );
    } catch (err: any) {
      dialog.alert(
        'Đặt lịch không thành công',
        err?.message ||
          'Khung giờ đã có người đặt hoặc không hợp lệ. Vui lòng kiểm tra lại.',
        'warning',
      );
      // Tải lại danh sách khung giờ trống để cập nhật trạng thái mới nhất
      loadAvailableSlots();
    } finally {
      setSubmitting(false);
    }
  };

  // Xử lý Hủy lịch hẹn
  const handleCancelAppointment = (appt: AppointmentRecord) => {
    dialog.confirm({
      title: 'Xác nhận hủy lịch hẹn',
      message: `Bạn có chắc chắn muốn hủy lịch hẹn ${appt.bookingCode} (${appt.services.map((s) => s.name).join(', ')}) vào lúc ${appt.startTime} ngày ${formatDateDisplay(appt.appointmentDate)} không?`,
      type: 'danger',
      confirmText: 'Hủy lịch hẹn',
      cancelText: 'Không',
      onConfirm: async () => {
        try {
          const updated = await cancelAppointmentApi(appt.id);
          setMyAppointments((prev) =>
            prev.map((item) => (item.id === appt.id ? updated : item)),
          );
          if (selectedTrackerAppt?.id === appt.id) {
            setSelectedTrackerAppt(updated);
          }
          toast.success(
            `Lịch hẹn ${appt.bookingCode} đã được hủy thành công.`,
            'Đã hủy lịch hẹn',
          );
        } catch (err: any) {
          dialog.alert(
            'Không thể hủy lịch',
            err?.message || 'Đã có lỗi xảy ra khi hủy lịch hẹn.',
            'danger',
          );
        }
      },
    });
  };

  // Thanh Stepper 4 bước chuẩn ảnh 11 -> 14
  const renderStepIndicator = () => {
    const steps: Array<{ num: WizardStep; label: string }> = [
      { num: 1, label: 'Dịch vụ' },
      { num: 2, label: 'Nhân viên' },
      { num: 3, label: 'Ngày & giờ' },
      { num: 4, label: 'Xác nhận' },
    ];

    return (
      <View>
        {activeHairStyle ? (
          <View style={styles.selectedHairStyleBanner}>
            <View style={styles.selectedHairStyleLeft}>
              <Text style={styles.selectedHairStyleTag}>
                ✨ KIỂU TÓC ĐÃ CHỌN TỪ AI TRY-ON
              </Text>
              <Text style={styles.selectedHairStyleName}>
                {activeHairStyle.name} ({activeHairStyle.subtitle})
              </Text>
              {activeHairStyle.relatedServices?.length > 0 ? (
                <Text style={styles.selectedHairStyleHint}>
                  Dịch vụ gợi ý: {activeHairStyle.relatedServices.join(' · ')}
                </Text>
              ) : null}
            </View>
            <TouchableOpacity
              style={styles.clearHairStyleBtn}
              onPress={() => setActiveHairStyle(null)}
              activeOpacity={0.75}
            >
              <Text style={styles.clearHairStyleBtnText}>✕</Text>
            </TouchableOpacity>
          </View>
        ) : null}
        <View style={styles.stepperRow}>
        {steps.map((item) => {
          const isActive = step === item.num;
          const isCompleted = step > item.num;

          if (isActive) {
            return (
              <TouchableOpacity
                key={item.num}
                style={styles.stepPillActive}
                onPress={() => setStep(item.num)}
                activeOpacity={0.85}
              >
                <View style={styles.stepCircleActive}>
                  <Text style={styles.stepNumTextActive}>{item.num}</Text>
                </View>
                <Text style={styles.stepLabelActive}>{item.label}</Text>
              </TouchableOpacity>
            );
          }

          return (
            <TouchableOpacity
              key={item.num}
              style={[
                styles.stepCircleInactive,
                isCompleted && styles.stepCircleCompleted,
              ]}
              onPress={() => handleGoToStep(item.num)}
              activeOpacity={0.8}
            >
              <Text
                style={[
                  styles.stepNumTextInactive,
                  isCompleted && styles.stepNumTextCompleted,
                ]}
              >
                {item.num}
              </Text>
            </TouchableOpacity>
          );
        })}
        </View>
      </View>
    );
  };

  // ================= BƯỚC 1: CHỌN DỊCH VỤ (11_dat_lich_chon_dich_vu.png) =================
  const renderStep1Services = () => (
    <View>
      <View style={styles.pageTitleBox}>
        <Text style={styles.pageH1}>Đặt lịch hẹn</Text>
        <Text style={styles.pageSub}>Chọn dịch vụ bạn muốn sử dụng</Text>
      </View>

      {renderStepIndicator()}

      <View style={styles.serviceListContainer}>
        {groupedAllServices.map((group) => (
          <View key={group.category} style={styles.serviceCategorySection}>
            <View style={styles.serviceCategoryHeader}>
              <Text style={styles.serviceCategoryTitle}>{group.title}</Text>
              <Text style={styles.serviceCategoryHint}>Chọn tối đa 1</Text>
            </View>
            {group.services.map((svc) => {
              const isSelected = selectedServiceIds.includes(svc.id);
              return (
                <TouchableOpacity
                  key={svc.id}
                  style={[
                    styles.selectableServiceCard,
                    isSelected && styles.selectableServiceCardActive,
                  ]}
                  onPress={() => toggleService(svc.id)}
                  activeOpacity={0.82}
                >
                  <View style={styles.serviceCardLeft}>
                    <Text style={styles.serviceItemName}>{svc.name}</Text>
                    <Text style={styles.serviceItemDuration}>
                      ⏱ {svc.durationMinutes} phút
                    </Text>
                    <Text style={styles.serviceItemPrice}>
                      {formatCurrency(svc.price)}
                    </Text>
                  </View>

                  <View
                    style={[
                      styles.checkboxCircle,
                      isSelected && styles.checkboxCircleChecked,
                    ]}
                  >
                    {isSelected && <Text style={styles.checkmarkText}>✓</Text>}
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        ))}
      </View>

      {/* Thẻ Tóm tắt chuẩn ảnh 11 */}
      <View style={styles.summaryCard}>
        <Text style={styles.summaryHeading}>Tóm tắt</Text>

        {selectedServices.map((svc) => (
          <View key={svc.id} style={styles.summaryRow}>
            <Text style={styles.summaryItemLabel}>{svc.name}</Text>
            <Text style={styles.summaryItemValue}>
              {formatCurrency(svc.price)}
            </Text>
          </View>
        ))}

        <View style={styles.summaryDivider} />

        <View style={styles.summaryTotalRow}>
          <Text style={styles.summaryTotalLabel}>Tổng cộng</Text>
          <Text style={styles.summaryTotalValue}>
            {formatCurrency(subtotalPrice)}
          </Text>
        </View>
        <Text style={styles.summaryDurationText}>
          ⏱ Khoảng {totalDurationMinutes} phút
        </Text>

        <TouchableOpacity
          style={[
            styles.primaryFullButton,
            selectedServices.length === 0 && { opacity: 0.45 },
          ]}
          disabled={selectedServices.length === 0}
          onPress={() => handleGoToStep(2)}
          activeOpacity={0.85}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Text style={styles.primaryFullButtonText}>Tiếp tục</Text>
            <AppIcon name="arrow-right" size={14} color="#FFFFFF" />
          </View>
        </TouchableOpacity>
      </View>
    </View>
  );

  // ================= BƯỚC 2: ĐỀ XUẤT NHÂN VIÊN (12_dat_lich_de_xuat_nhan_vien.png) =================
  const renderStep2Staff = () => (
    <View>
      <View style={styles.pageTitleBox}>
        <Text style={styles.pageH1}>Đặt lịch hẹn</Text>
        <Text style={styles.pageSub}>
          Hệ thống đề xuất nhân viên phù hợp nhất cho bạn
        </Text>
      </View>

      {renderStepIndicator()}

      {/* AI Smart Recommendation Banner */}
      <View style={styles.aiRecommendBanner}>
        <View style={styles.aiRecommendIconWrap}>
          <AppIcon name="sparkle" size={16} color="#38BDF8" />
        </View>
        <Text style={styles.aiRecommendText}>
          <Text style={styles.aiRecommendBold}>Đề xuất thông minh</Text> — dựa
          trên chuyên môn, kinh nghiệm, đánh giá và lịch trống.
        </Text>
      </View>

      {/* Tùy chọn "Bất kỳ thành viên nào" */}
      <TouchableOpacity
        style={[
          styles.staffRecommendCard,
          selectedStaffId === 'any' && styles.staffRecommendCardSelected,
        ]}
        onPress={() => setSelectedStaffId('any')}
        activeOpacity={0.85}
      >
        <View style={styles.anyStaffCompactRow}>
          <View style={styles.anyStaffIconCircle}>
            <AppIcon name="users" size={24} color="#38BDF8" />
          </View>
          <View style={styles.staffCardHeaderInfo}>
            <Text style={styles.staffNameText}>Bất kỳ thành viên nào</Text>
            <Text style={styles.staffRoleText}>
              Tự động phân công Stylist phù hợp và còn lịch trống
            </Text>
          </View>
          <View style={styles.matchBadge}>
            <Text style={styles.matchBadgeText}>Linh hoạt</Text>
          </View>
        </View>
      </TouchableOpacity>

      {/* Danh sách nhân viên gợi ý */}
      {staffList.map((st) => {
        const isSelected = selectedStaffId === st.id;
        const cleanSpecialty = (
          st.specialtyStatusText || 'Chuyên môn phù hợp'
        ).replace(/^[✓✔]\s*/, '');
        const cleanAvailability = (
          st.availabilityStatusText || 'Còn lịch trống hôm nay'
        ).replace(/^[✓✔]\s*/, '');
        return (
          <TouchableOpacity
            key={st.id}
            style={[
              styles.staffRecommendCard,
              isSelected && styles.staffRecommendCardSelected,
            ]}
            onPress={() => setSelectedStaffId(st.id)}
            activeOpacity={0.85}
          >
            <View style={styles.staffCardTopRow}>
              <TouchableOpacity
                style={styles.staffAvatarCircle}
                activeOpacity={0.8}
                onPress={() => handleOpenStaffDetail(st)}
              >
                <StaffAvatar
                  type="default"
                  avatarUrl={st.avatarUrl}
                  size={54}
                />
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.staffCardHeaderInfo}
                activeOpacity={0.8}
                onPress={() => handleOpenStaffDetail(st)}
              >
                <Text style={styles.staffNameText}>{st.fullName}</Text>
                <Text style={styles.staffRoleText}>{st.roleTitle}</Text>
                <View style={styles.staffRatingRow}>
                  <AppIcon name="star" size={12} color="#FBBF24" />
                  <Text style={styles.staffRatingBold}>
                    {st.ratingAvg.toFixed(1)}
                  </Text>
                  <Text style={styles.viewStaffLinkText}>· Xem hồ sơ ›</Text>
                </View>
              </TouchableOpacity>

              <View style={styles.matchBadge}>
                <Text style={styles.matchBadgeText}>
                  Phù hợp {st.matchPercentage}%
                </Text>
              </View>
            </View>

            {/* Thanh tiến độ độ phù hợp */}
            <View style={styles.matchBarTrack}>
              <View
                style={[
                  styles.matchBarFill,
                  { width: `${Math.min(100, st.matchPercentage)}%` },
                ]}
              />
            </View>

            <View style={styles.staffFooterMetaRow}>
              <View style={styles.staffFooterItem}>
                <AppIcon name="check" size={12} color="#10B981" />
                <Text style={styles.staffReadyFooter}>{cleanSpecialty}</Text>
              </View>
              <View style={styles.staffFooterItem}>
                <AppIcon name="check" size={12} color="#10B981" />
                <Text style={styles.staffReadyFooter}>{cleanAvailability}</Text>
              </View>
            </View>
          </TouchableOpacity>
        );
      })}

      {/* Nút điều hướng Bước 2 */}
      <View style={styles.stepNavButtonsRow}>
        <TouchableOpacity
          style={styles.backOutlineButton}
          onPress={() => setStep(1)}
          activeOpacity={0.8}
        >
          <View style={styles.stepNavBtnContent}>
            <AppIcon name="chevron-left" size={14} color="#CBD5E1" />
            <Text style={styles.backOutlineButtonText}>Quay lại</Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.nextPrimaryButton}
          onPress={() => setStep(3)}
          activeOpacity={0.85}
        >
          <View style={styles.stepNavBtnContent}>
            <Text style={styles.nextPrimaryButtonText}>Tiếp tục</Text>
            <AppIcon name="arrow-right" size={14} color="#FFFFFF" />
          </View>
        </TouchableOpacity>
      </View>
    </View>
  );

  // ================= BƯỚC 3: CHỌN NGÀY & GIỜ (13_dat_lich_chon_ngay_gio.png) =================
  const renderStep3DateTime = () => {
    const [, mStr, dStr] = selectedDate.split('-');
    const shortDateLabel = `${dStr}/${mStr}`;

    return (
      <View>
        <View style={styles.pageTitleBox}>
          <Text style={styles.pageH1}>Đặt lịch hẹn</Text>
          <Text style={styles.pageSub}>Chọn ngày và khung giờ phù hợp</Text>
        </View>

        {renderStepIndicator()}

        {/* Card 1: Lịch chọn ngày */}
        <View style={styles.calendarCard}>
          <View style={styles.calendarHeaderRow}>
            <Text style={styles.calendarMonthTitle}>
              Tháng {calMonth}, {calYear}
            </Text>
            <View style={styles.calendarNavArrows}>
              <TouchableOpacity
                style={styles.calArrowBtn}
                onPress={handlePrevMonth}
              >
                <Text style={styles.calArrowText}>‹</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.calArrowBtn}
                onPress={handleNextMonth}
              >
                <Text style={styles.calArrowText}>›</Text>
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.weekdaysRow}>
            {WEEKDAY_LABELS.map((w) => (
              <Text key={w} style={styles.weekdayLabel}>
                {w}
              </Text>
            ))}
          </View>

          <View style={styles.daysGrid}>
            {calendarDays.map((cell) => {
              if (!cell.day) {
                return <View key={cell.key} style={styles.dayCellEmpty} />;
              }
              const isSelected = cell.dateStr === selectedDate;
              return (
                <TouchableOpacity
                  key={cell.key}
                  disabled={cell.isPast}
                  style={[
                    styles.dayCell,
                    cell.isPast && styles.dayCellDisabled,
                    isSelected && styles.dayCellSelected,
                  ]}
                  onPress={() => setSelectedDate(cell.dateStr)}
                  activeOpacity={0.75}
                >
                  <Text
                    style={[
                      styles.dayCellText,
                      cell.isPast && styles.dayCellTextDisabled,
                      isSelected && styles.dayCellTextSelected,
                    ]}
                  >
                    {cell.day}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Card 2: Khung giờ trống */}
        <View style={styles.timeSlotsCard}>
          <View style={styles.timeSlotsHeaderRow}>
            <Text style={styles.timeSlotsHeading}>
              Khung giờ trống — {shortDateLabel}
            </Text>
            {loadingSlots && (
              <ActivityIndicator size="small" color="#5591FF" />
            )}
          </View>

          <View style={styles.slotsGrid}>
            {timeSlots.map((slot) => {
              const isSelected =
                slot.available && selectedTime === slot.time;
              return (
                <TouchableOpacity
                  key={slot.time}
                  disabled={!slot.available}
                  style={[
                    styles.slotPill,
                    !slot.available && styles.slotPillDisabled,
                    isSelected && styles.slotPillSelected,
                  ]}
                  onPress={() => setSelectedTime(slot.time)}
                  activeOpacity={0.8}
                >
                  <Text
                    style={[
                      styles.slotText,
                      !slot.available && styles.slotTextDisabled,
                      isSelected && styles.slotTextSelected,
                    ]}
                  >
                    {slot.time}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={styles.slotStaffFooter}>
            Nhân viên:{' '}
            {selectedStaffObj
              ? selectedStaffObj.fullName
              : 'Bất kỳ nhân viên trống lịch'}{' '}
            · Thời lượng: {totalDurationMinutes} phút
          </Text>
        </View>

        {/* Nút điều hướng Bước 3 */}
        <View style={styles.stepNavButtonsRow}>
          <TouchableOpacity
            style={styles.backOutlineButton}
            onPress={() => setStep(2)}
            activeOpacity={0.8}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <AppIcon name="chevron-left" size={14} color="#CBD5E1" />
              <Text style={styles.backOutlineButtonText}>Quay lại</Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.nextPrimaryButton,
              !selectedTime && { opacity: 0.5 },
            ]}
            disabled={!selectedTime}
            onPress={() => setStep(4)}
            activeOpacity={0.85}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Text style={styles.nextPrimaryButtonText}>Tiếp tục</Text>
              <AppIcon name="arrow-right" size={14} color="#FFFFFF" />
            </View>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  // ================= BƯỚC 4: XÁC NHẬN (14_dat_lich_xac_nhan.png) =================
  const renderStep4Confirm = () => (
    <View>
      <View style={styles.pageTitleBox}>
        <Text style={styles.pageH1}>Đặt lịch hẹn</Text>
        <Text style={styles.pageSub}>
          Kiểm tra lại thông tin trước khi xác nhận
        </Text>
      </View>

      {renderStepIndicator()}

      {/* Card 1: Chi tiết lịch hẹn */}
      <View style={styles.confirmDetailsCard}>
        <Text style={styles.confirmSectionHeading}>Chi tiết lịch hẹn</Text>

        <View style={styles.confirmInfoRow}>
          <Text style={styles.confirmLabel}>Dịch vụ</Text>
          <Text style={styles.confirmValue}>
            {selectedServices.map((s) => s.name).join(', ')}
          </Text>
        </View>
        <View style={styles.confirmDivider} />

        <View style={styles.confirmInfoRow}>
          <Text style={styles.confirmLabel}>Nhân viên</Text>
          <Text style={styles.confirmValue}>
            {selectedStaffObj
              ? selectedStaffObj.fullName
              : 'Bất kỳ nhân viên trống lịch'}
          </Text>
        </View>
        <View style={styles.confirmDivider} />

        <View style={styles.confirmInfoRow}>
          <Text style={styles.confirmLabel}>Ngày</Text>
          <Text style={styles.confirmValue}>
            {formatFullVietnameseDate(selectedDate)}
          </Text>
        </View>
        <View style={styles.confirmDivider} />

        <View style={styles.confirmInfoRow}>
          <Text style={styles.confirmLabel}>Giờ</Text>
          <Text style={styles.confirmValue}>
            {selectedTime} – {estimatedEndTime}
          </Text>
        </View>
        <View style={styles.confirmDivider} />

        <View style={styles.confirmInfoRow}>
          <Text style={styles.confirmLabel}>Địa điểm</Text>
          <Text style={styles.confirmValue}>
            Hair Salon · 123 Nguyễn Huệ, Q.1
          </Text>
        </View>

        <Text style={styles.noteInputLabel}>Ghi chú</Text>
        <TextInput
          style={styles.noteInputBox}
          value={note}
          onChangeText={setNote}
          placeholder="Nhập yêu cầu thêm cho stylist..."
          placeholderTextColor="#64748B"
          multiline
        />
      </View>

      {/* Card 2: Thanh toán */}
      <View style={styles.paymentSummaryCard}>
        <Text style={styles.confirmSectionHeading}>Thanh toán</Text>

        <View style={styles.paymentRow}>
          <Text style={styles.paymentLabel}>Tạm tính</Text>
          <Text style={styles.paymentValue}>
            {formatCurrency(subtotalPrice)}
          </Text>
        </View>

        <View style={styles.paymentRow}>
          <Text style={styles.paymentLabel}>Ưu đãi thành viên</Text>
          <Text style={styles.paymentValue}>
            -{formatCurrency(discountAmount)}
          </Text>
        </View>

        <View style={styles.summaryDivider} />

        <View style={styles.paymentTotalRow}>
          <Text style={styles.paymentTotalLabel}>Tổng</Text>
          <Text style={styles.paymentTotalPrice}>
            {formatCurrency(finalTotalPrice)}
          </Text>
        </View>

        <TouchableOpacity
          style={styles.primaryFullButton}
          onPress={handleConfirmBooking}
          disabled={submitting}
          activeOpacity={0.85}
        >
          {submitting ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Text style={styles.primaryFullButtonText}>Xác nhận đặt lịch</Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.secondaryFullOutlineButton}
          onPress={() => setStep(1)}
          disabled={submitting}
          activeOpacity={0.8}
        >
          <Text style={styles.secondaryFullOutlineButtonText}>Chỉnh sửa</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  // ================= MÀN HÌNH ĐẶT LỊCH THÀNH CÔNG (15_dat_lich_thanh_cong.png) =================
  const renderBookingSuccess = () => {
    const appt = createdAppointment;
    const shortStaffName = appt?.staffName
      ? appt.staffName.split(' ').slice(-2).join(' ')
      : 'Minh Anh';

    return (
      <View style={styles.successCard}>
        <View style={styles.successCheckCircle}>
          <Text style={styles.successCheckIcon}>✓</Text>
        </View>

        <Text style={styles.successTitle}>Đặt lịch thành công!</Text>
        <Text style={styles.successSubtitle}>
          Mã lịch hẹn{' '}
          <Text style={styles.successCodeBold}>
            {appt?.bookingCode || '#HS-20261014-07'}
          </Text>
          . Chúng tôi đã gửi xác nhận qua email.
        </Text>

        <View style={styles.successSummary3Cols}>
          <View style={styles.successColItem}>
            <Text style={styles.successColLabel}>Ngày</Text>
            <Text style={styles.successColValue}>
              {formatDateDisplay(appt?.appointmentDate || selectedDate)}
            </Text>
          </View>

          <View style={styles.successColItem}>
            <Text style={styles.successColLabel}>Giờ</Text>
            <Text style={styles.successColValue}>
              {appt?.startTime || selectedTime}
            </Text>
          </View>

          <View style={styles.successColItem}>
            <Text style={styles.successColLabel}>Nhân viên</Text>
            <Text style={styles.successColValue}>{shortStaffName}</Text>
          </View>
        </View>

        <View style={styles.successActionsRow}>
          <TouchableOpacity
            style={styles.successPrimaryBtn}
            onPress={() => {
              setViewMode('my_appointments');
              setApptFilter('upcoming');
            }}
            activeOpacity={0.85}
          >
            <Text style={styles.successPrimaryBtnText}>
              Xem lịch hẹn của tôi
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.successOutlineBtn}
            onPress={() => {
              setStep(1);
              setViewMode('wizard');
              if (onNavigateHome) onNavigateHome();
            }}
            activeOpacity={0.8}
          >
            <Text style={styles.successOutlineBtnText}>Về trang chủ</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  // ================= MÀN HÌNH LỊCH HẸN CỦA TÔI & LỊCH SỬ (16 & 17) =================
  const renderMyAppointments = () => {
    const filteredAppts = myAppointments.filter((a) => {
      if (apptFilter === 'upcoming') {
        return a.status === 'PENDING' || a.status === 'CONFIRMED';
      }
      if (apptFilter === 'completed') {
        return a.status === 'COMPLETED';
      }
      if (apptFilter === 'cancelled') {
        return a.status === 'CANCELLED';
      }
      return true;
    });

    const getStatusBadgeStyle = (status: string) => {
      switch (status) {
        case 'CONFIRMED':
          return {
            bg: '#142A4F',
            border: '#2B549A',
            text: '#60A5FA',
            label: 'Đã xác nhận',
          };
        case 'COMPLETED':
          return {
            bg: '#0E312D',
            border: '#1A5C4E',
            text: '#34D399',
            label: 'Hoàn thành',
          };
        case 'CANCELLED':
          return {
            bg: '#3A1A23',
            border: '#6E2A38',
            text: '#F87171',
            label: 'Đã hủy',
          };
        default:
          return {
            bg: '#352815',
            border: '#6B4E1E',
            text: '#FBBF24',
            label: 'Chờ xác nhận',
          };
      }
    };

    const trackerTarget = selectedTrackerAppt || myAppointments[0];
    const trackerStep =
      trackerTarget?.status === 'COMPLETED'
        ? 4
        : trackerTarget?.status === 'CONFIRMED'
          ? 2
          : trackerTarget?.status === 'PENDING'
            ? 1
            : 0;

    return (
      <View>
        <View style={styles.pageTitleBox}>
          <Text style={styles.pageH1}>
            {apptFilter === 'history' ? 'Lịch sử lịch hẹn' : 'Lịch hẹn của tôi'}
          </Text>
          <Text style={styles.pageSub}>
            {apptFilter === 'history'
              ? 'Toàn bộ dịch vụ bạn đã sử dụng'
              : 'Theo dõi trạng thái các lịch hẹn'}
          </Text>
        </View>

        {/* Filter Tabs (Sắp tới | Hoàn thành | Đã hủy | Lịch sử) */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.apptFilterTabsRow}
        >
          {[
            { id: 'upcoming', label: 'Sắp tới' },
            { id: 'completed', label: 'Hoàn thành' },
            { id: 'cancelled', label: 'Đã hủy' },
            { id: 'history', label: 'Lịch sử' },
          ].map((tab) => {
            const active = apptFilter === tab.id;
            return (
              <TouchableOpacity
                key={tab.id}
                style={[
                  styles.apptFilterTabPill,
                  active && styles.apptFilterTabPillActive,
                ]}
                onPress={() =>
                  setApptFilter(tab.id as AppointmentFilterTab)
                }
              >
                <Text
                  style={[
                    styles.apptFilterTabText,
                    active && styles.apptFilterTabTextActive,
                  ]}
                >
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {apptFilter === 'completed' && (
          <View style={styles.completedHeaderBanner}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 }}>
              
              <Text style={[styles.completedHeaderBannerTitle, { marginBottom: 0 }]}>
                CÁC LỊCH HẸN ĐÃ HOÀN THÀNH
              </Text>
            </View>
            <Text style={styles.completedHeaderBannerDesc}>
              Nhân viên đã phục vụ xong lịch hẹn của bạn. Hãy gửi đánh giá nhân viên và chất lượng dịch vụ bên dưới nhé!
            </Text>
          </View>
        )}

        {loadingAppts ? (
          <View style={{ paddingVertical: 40, alignItems: 'center' }}>
            <ActivityIndicator size="large" color="#5591FF" />
          </View>
        ) : apptFilter === 'history' ? (
          /* Giao diện Lịch sử lịch hẹn chuẩn ảnh 17_lich_su_lich_hen.png */
          <View style={styles.historyOuterCard}>
            {myAppointments.map((appt) => {
              const badge = getStatusBadgeStyle(appt.status);
              return (
                <View key={appt.id} style={styles.historyInnerCard}>
                  <Text style={styles.historyCodeHeader}>
                    {appt.bookingCode}
                  </Text>
                  <View style={styles.historyDivider} />

                  <View style={styles.historyKeyValueRow}>
                    <Text style={styles.historyKeyText}>DỊCH VỤ</Text>
                    <Text style={styles.historyValText}>
                      {appt.services.map((s) => s.name).join(' + ')}
                    </Text>
                  </View>

                  <View style={styles.historyKeyValueRow}>
                    <Text style={styles.historyKeyText}>NHÂN VIÊN</Text>
                    <Text style={styles.historyValText}>{appt.staffName}</Text>
                  </View>

                  <View style={styles.historyKeyValueRow}>
                    <Text style={styles.historyKeyText}>NGÀY</Text>
                    <Text style={styles.historyValText}>
                      {formatDateDisplay(appt.appointmentDate)}
                    </Text>
                  </View>

                  <View style={styles.historyKeyValueRow}>
                    <Text style={styles.historyKeyText}>GIÁ</Text>
                    <Text style={styles.historyValText}>
                      {formatCurrency(appt.totalPrice)}
                    </Text>
                  </View>

                  <View style={styles.historyKeyValueRow}>
                    <Text style={styles.historyKeyText}>TRẠNG THÁI</Text>
                    <View
                      style={[
                        styles.statusBadgePill,
                        {
                          backgroundColor: badge.bg,
                          borderColor: badge.border,
                        },
                      ]}
                    >
                      <Text
                        style={[styles.statusBadgeText, { color: badge.text }]}
                      >
                        {badge.label}
                      </Text>
                    </View>
                  </View>

                      <View style={{ marginTop: 12, flexDirection: 'row', justifyContent: 'flex-end', flexWrap: 'wrap', gap: 8 }}>
                        <TouchableOpacity
                          style={styles.apptActionOutlineBtn}
                          onPress={() => {
                            setSelectedTrackerAppt(appt);
                            setDetailModalAppt(appt);
                          }}
                        >
                          <Text style={styles.apptActionOutlineText}>
                            {appt.aiTryOnResultImageUrl ? 'Chi tiết · Ảnh AI' : 'Chi tiết'}
                          </Text>
                        </TouchableOpacity>
                        {appt.status === 'COMPLETED' && (
                          <>
                            <TouchableOpacity
                              style={[
                                styles.apptActionSolidBtn,
                                {
                                  backgroundColor:
                                    appt.invoice?.paymentStatus === 'PAID'
                                      ? '#059669'
                                      : '#0284C7',
                                },
                              ]}
                              onPress={() => setInvoiceModalAppt(appt)}
                            >
                              <Text style={[styles.apptActionSolidText, { color: '#FFFFFF', fontWeight: '700' }]}>
                                {appt.invoice?.paymentStatus === 'PAID'
                                  ? 'Xem hóa đơn (Đã TT)'
                                  : 'Thanh toán / Hóa đơn'}
                              </Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                              style={[
                                styles.apptActionSolidBtn,
                                isApptReviewed(appt.id)
                                  ? {
                                      backgroundColor: '#1E3A5F',
                                      borderWidth: 1,
                                      borderColor: '#3B82F6',
                                    }
                                  : { backgroundColor: '#F59E0B' },
                              ]}
                              onPress={() => {
                                if (onOpenReview) {
                                  onOpenReview(appt);
                                }
                              }}
                            >
                              <Text
                                style={[
                                  styles.apptActionSolidText,
                                  {
                                    color: isApptReviewed(appt.id)
                                      ? '#E0F2FE'
                                      : '#000000',
                                    fontWeight: '800',
                                  },
                                ]}
                              >
                                {isApptReviewed(appt.id)
                                  ? 'Xem đánh giá'
                                  : '★ Đánh giá nhân viên & dịch vụ'}
                              </Text>
                            </TouchableOpacity>
                          </>
                        )}
                      </View>
                </View>
              );
            })}
          </View>
        ) : (
          /* Giao diện Lịch hẹn của tôi chuẩn ảnh 16_lich_hen_cua_toi_trang_thai.png */
          <View>
            {filteredAppts.length === 0 ? (
              <View style={styles.emptyApptsBox}>
                <Text style={styles.emptyApptsText}>
                  Không có lịch hẹn nào trong mục này.
                </Text>
              </View>
            ) : (
              filteredAppts.map((appt) => {
                const badge = getStatusBadgeStyle(appt.status);
                const canCancel =
                  appt.status === 'PENDING' || appt.status === 'CONFIRMED';

                return (
                  <TouchableOpacity
                    key={appt.id}
                    style={styles.myApptCard}
                    onPress={() => setSelectedTrackerAppt(appt)}
                    activeOpacity={0.85}
                  >
                    <View style={styles.myApptHeaderRow}>
                      <View style={{ flex: 1 }}>
                        <View style={styles.myApptCodeRow}>
                          <View style={styles.myApptCodeBadge}>
                            <Text style={styles.myApptCodeText}>
                              {appt.bookingCode || `#${appt.id}`}
                            </Text>
                          </View>
                          {appt.aiTryOnResultImageUrl ? (
                            <View style={styles.myApptAiBadge}>
                              <AppIcon name="sparkle" size={11} color="#93C5FD" />
                              <Text style={styles.myApptAiBadgeText}>Ảnh AI</Text>
                            </View>
                          ) : null}
                        </View>
                        <Text style={styles.myApptServiceTitle}>
                          {appt.services.map((s) => s.name).join(' + ')}
                        </Text>
                        <Text style={styles.myApptSubInfo}>
                          {appt.staffName} ·{' '}
                          {formatDateDisplay(appt.appointmentDate)} ·{' '}
                          {appt.startTime}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.myApptActionsRow}>
                      <View
                        style={[
                          styles.statusBadgePill,
                          {
                            backgroundColor: badge.bg,
                            borderColor: badge.border,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.statusBadgeText,
                            { color: badge.text },
                          ]}
                        >
                          {badge.label}
                        </Text>
                      </View>

                      <TouchableOpacity
                        style={styles.apptActionOutlineBtn}
                        onPress={() => {
                          setSelectedTrackerAppt(appt);
                          setDetailModalAppt(appt);
                        }}
                      >
                        <Text style={styles.apptActionOutlineText}>
                          Chi tiết
                        </Text>
                      </TouchableOpacity>

                      {canCancel ? (
                        <TouchableOpacity
                          style={styles.apptActionOutlineBtn}
                          onPress={() => handleCancelAppointment(appt)}
                        >
                          <Text style={styles.apptActionOutlineText}>
                            Hủy lịch
                          </Text>
                        </TouchableOpacity>
                      ) : appt.status === 'COMPLETED' ? (
                        <>
                          <TouchableOpacity
                            style={[
                              styles.apptActionSolidBtn,
                              {
                                backgroundColor:
                                  appt.invoice?.paymentStatus === 'PAID'
                                    ? '#059669'
                                    : '#0284C7',
                              },
                            ]}
                            onPress={() => setInvoiceModalAppt(appt)}
                          >
                            <Text style={[styles.apptActionSolidText, { color: '#FFFFFF', fontWeight: '700' }]}>
                              {appt.invoice?.paymentStatus === 'PAID'
                                ? 'Hóa đơn (Đã TT)'
                                : 'Thanh toán QR'}
                            </Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            style={[
                              styles.apptActionSolidBtn,
                              isApptReviewed(appt.id)
                                ? {
                                    backgroundColor: '#1E3A5F',
                                    borderWidth: 1,
                                    borderColor: '#3B82F6',
                                  }
                                : { backgroundColor: '#F59E0B' },
                            ]}
                            onPress={() => {
                              if (onOpenReview) {
                                onOpenReview(appt);
                              } else {
                                toast.success(
                                  `Cảm ơn bạn đã sử dụng dịch vụ cùng ${appt.staffName}!`,
                                  'Đánh giá nhân viên',
                                );
                              }
                            }}
                          >
                            <Text
                              style={[
                                styles.apptActionSolidText,
                                {
                                  color: isApptReviewed(appt.id)
                                    ? '#E0F2FE'
                                    : '#000000',
                                  fontWeight: '800',
                                },
                              ]}
                            >
                              {isApptReviewed(appt.id)
                                ? 'Xem đánh giá'
                                : '★ Đánh giá'}
                            </Text>
                          </TouchableOpacity>
                        </>
                      ) : null}
                    </View>
                  </TouchableOpacity>
                );
              })
            )}

            {/* Thẻ Tiến trình lịch hẹn chuẩn ảnh 16 */}
            {trackerTarget && (
              <View style={styles.trackerCard}>
                <Text style={styles.trackerTitle}>
                  Tiến trình lịch hẹn {trackerTarget.bookingCode}
                </Text>

                <View style={styles.trackerNodesRow}>
                  {[
                    { idx: 1, label: 'Đã đặt' },
                    { idx: 2, label: 'Xác nhận' },
                    { idx: 3, label: 'Đang thực hiện' },
                    { idx: 4, label: 'Hoàn thành' },
                  ].map((node, index) => {
                    const reached = trackerStep >= node.idx;
                    return (
                      <React.Fragment key={node.idx}>
                        <View style={styles.trackerNodeItem}>
                          <View
                            style={[
                              styles.trackerDot,
                              reached && styles.trackerDotActive,
                            ]}
                          />
                          <Text
                            style={[
                              styles.trackerNodeLabel,
                              reached && styles.trackerNodeLabelActive,
                            ]}
                          >
                            {node.label}
                          </Text>
                        </View>
                        {index < 3 && (
                          <View
                            style={[
                              styles.trackerLine,
                              trackerStep > node.idx &&
                                styles.trackerLineActive,
                            ]}
                          />
                        )}
                      </React.Fragment>
                    );
                  })}
                </View>

                {trackerTarget.status === 'COMPLETED' && (
                  <View style={{ marginTop: 16 }}>
                    <TouchableOpacity
                      style={[
                        styles.apptActionSolidBtn,
                        {
                          width: '100%',
                          paddingVertical: 12,
                          backgroundColor: isApptReviewed(trackerTarget.id)
                            ? '#1E3A5F'
                            : '#2563EB',
                          borderWidth: isApptReviewed(trackerTarget.id) ? 1 : 0,
                          borderColor: '#3B82F6',
                        },
                      ]}
                      onPress={() => {
                        if (onOpenReview) {
                          onOpenReview(trackerTarget);
                        }
                      }}
                    >
                      <Text
                        style={[
                          styles.apptActionSolidText,
                          { fontSize: 15, textAlign: 'center' },
                        ]}
                      >
                        {isApptReviewed(trackerTarget.id)
                          ? 'Xem đánh giá của bạn'
                          : '★ Đánh giá dịch vụ & nhân viên ngay'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            )}
          </View>
        )}
      </View>
    );
  };

  return (
    <View style={styles.safeArea}>
      {/* Top App Bar */}
      <View style={styles.topAppBar}>
        <TouchableOpacity
          style={styles.topIconBtn}
          onPress={() => {
            if (viewMode === 'wizard' && step > 1) {
              setStep((s) => (s - 1) as WizardStep);
            } else if (onMenuPress) {
              onMenuPress();
            } else if (viewMode !== 'wizard') {
              setViewMode('wizard');
            } else if (onNavigateHome) {
              onNavigateHome();
            }
          }}
        >
          <AppIcon
            name={viewMode === 'wizard' && step > 1 ? 'chevron-left' : 'menu'}
            size={18}
            color="#FFFFFF"
          />
        </TouchableOpacity>

        <Text style={styles.topBarTitle}>
          {viewMode === 'my_appointments' ? 'Lịch hẹn' : 'Đặt lịch'}
        </Text>

        <TouchableOpacity
          style={styles.topModeToggleBtn}
          onPress={() =>
            setViewMode((m) =>
              m === 'my_appointments' ? 'wizard' : 'my_appointments',
            )
          }
        >
          {viewMode === 'my_appointments' ? (
            <Text style={styles.topModeToggleText}>+ Đặt mới</Text>
          ) : (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              <AppIcon name="calendar" size={14} color="#60A5FA" />
              <Text style={styles.topModeToggleText}>Lịch hẹn</Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {viewMode === 'wizard' && step === 1 && renderStep1Services()}
        {viewMode === 'wizard' && step === 2 && renderStep2Staff()}
        {viewMode === 'wizard' && step === 3 && renderStep3DateTime()}
        {viewMode === 'wizard' && step === 4 && renderStep4Confirm()}
        {viewMode === 'success' && renderBookingSuccess()}
        {viewMode === 'my_appointments' && renderMyAppointments()}
      </ScrollView>

      {/* Customer Invoice & VietQR Payment Modal */}
      <CustomerInvoiceModal
        visible={invoiceModalAppt !== null}
        appointment={invoiceModalAppt}
        isReviewed={
          invoiceModalAppt ? isApptReviewed(invoiceModalAppt.id) : false
        }
        onClose={() => setInvoiceModalAppt(null)}
        onOpenReview={onOpenReview}
        onInvoiceCreated={(appointmentId, inv) => {
          setMyAppointments((prev) =>
            prev.map((a) => (a.id === appointmentId ? { ...a, invoice: inv } : a)),
          );
          setInvoiceModalAppt((prev) =>
            prev && prev.id === appointmentId ? { ...prev, invoice: inv } : prev,
          );
        }}
      />

      {/* Customer Appointment Detail Modal (kèm kết quả thử kiểu tóc AI) */}
      <CustomerAppointmentDetailModal
        visible={detailModalAppt !== null}
        appointment={detailModalAppt}
        onClose={() => setDetailModalAppt(null)}
      />

      {/* Staff Detail Overlay (ấn Back quay lại đúng Bước 2 đặt lịch) */}
      {viewingStaffDetail && (
        <View style={[StyleSheet.absoluteFill, { zIndex: 25 }]}>
          <StaffDetailScreen
            staffItem={viewingStaffDetail}
            onBack={() => setViewingStaffDetail(null)}
            onBookStaff={(staff) => {
              setSelectedStaffId(staff.id);
              setViewingStaffDetail(null);
              toast.success(
                `Đã chọn stylist ${staff.fullName} cho lịch hẹn`,
                'Chọn nhân viên',
              );
            }}
          />
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#0A1122',
  },
  topAppBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: '#111C35',
    borderBottomWidth: 1,
    borderBottomColor: '#1E2D4F',
  },
  topIconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#1B2B4E',
    alignItems: 'center',
    justifyContent: 'center',
  },
  topIconText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  topBarTitle: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '700',
  },
  topModeToggleBtn: {
    backgroundColor: '#1B2B4E',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#2B4478',
  },
  topModeToggleText: {
    color: '#60A5FA',
    fontSize: 12,
    fontWeight: '700',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 36,
  },
  pageTitleBox: {
    marginBottom: 14,
  },
  pageH1: {
    fontSize: 24,
    fontWeight: '800',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  pageSub: {
    fontSize: 13.5,
    color: '#8C9BB5',
  },
  /* Stepper 4 bước */
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 18,
  },
  stepPillActive: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#132242',
    borderWidth: 1.2,
    borderColor: '#4E8CFF',
    borderRadius: 24,
    paddingVertical: 5,
    paddingHorizontal: 10,
    gap: 8,
  },
  stepCircleActive: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#5591FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNumTextActive: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '800',
  },
  stepLabelActive: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700',
    paddingRight: 4,
  },
  stepCircleInactive: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#131F3A',
    borderWidth: 1,
    borderColor: '#23365E',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepCircleCompleted: {
    backgroundColor: '#193260',
    borderColor: '#5591FF',
  },
  stepNumTextInactive: {
    color: '#8C9BB5',
    fontSize: 13,
    fontWeight: '700',
  },
  stepNumTextCompleted: {
    color: '#FFFFFF',
  },
  /* Bước 1: Danh sách dịch vụ */
  serviceListContainer: {
    gap: 16,
    marginBottom: 16,
  },
  serviceCategorySection: {
    gap: 10,
  },
  serviceCategoryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
    paddingBottom: 2,
    borderBottomWidth: 1,
    borderBottomColor: '#1B2D4F',
  },
  serviceCategoryTitle: {
    color: '#93C5FD',
    fontSize: 13.5,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  serviceCategoryHint: {
    color: '#64748B',
    fontSize: 11.5,
    fontWeight: '600',
  },
  selectableServiceCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#131F3A',
    borderRadius: 16,
    borderWidth: 1.2,
    borderColor: '#1E2F52',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  selectableServiceCardActive: {
    borderColor: '#5591FF',
    backgroundColor: '#162647',
  },
  serviceCardLeft: {
    flex: 1,
  },
  serviceItemName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 3,
  },
  serviceItemDuration: {
    fontSize: 12.5,
    color: '#8C9BB5',
    marginBottom: 4,
  },
  serviceItemPrice: {
    fontSize: 15,
    fontWeight: '800',
    color: '#5591FF',
  },
  checkboxCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#364F7D',
    backgroundColor: '#0D162B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxCircleChecked: {
    backgroundColor: '#5591FF',
    borderColor: '#5591FF',
  },
  checkmarkText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  /* Thẻ Tóm tắt Bước 1 */
  summaryCard: {
    backgroundColor: '#131F3A',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#1E2F52',
    padding: 18,
  },
  summaryHeading: {
    fontSize: 18,
    fontWeight: '800',
    color: '#FFFFFF',
    marginBottom: 12,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  summaryItemLabel: {
    fontSize: 14,
    color: '#94A3B8',
  },
  summaryItemValue: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  summaryDivider: {
    height: 1,
    backgroundColor: '#22355B',
    marginVertical: 12,
  },
  summaryTotalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  summaryTotalLabel: {
    fontSize: 15.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  summaryTotalValue: {
    fontSize: 20,
    fontWeight: '800',
    color: '#5591FF',
  },
  summaryDurationText: {
    fontSize: 12.5,
    color: '#8C9BB5',
    marginBottom: 16,
  },
  primaryFullButton: {
    backgroundColor: '#5591FF',
    borderRadius: 24,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#5591FF',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 5,
  },
  primaryFullButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  /* Bước 2: Đề xuất nhân viên */
  aiRecommendBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: '#131F3A',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#23365E',
    padding: 14,
    marginBottom: 14,
  },
  aiRecommendIconWrap: {
    marginTop: 2,
  },
  aiRecommendText: {
    flex: 1,
    color: '#94A3B8',
    fontSize: 13.5,
    lineHeight: 20,
  },
  aiRecommendBold: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  staffRecommendCard: {
    backgroundColor: '#131F3A',
    borderRadius: 18,
    borderWidth: 1.2,
    borderColor: '#1E2F52',
    padding: 16,
    marginBottom: 12,
  },
  staffRecommendCardSelected: {
    borderColor: '#5591FF',
    backgroundColor: '#162647',
  },
  staffCardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  anyStaffCompactRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  staffAvatarCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#1B3156',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  anyStaffIconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#1B3156',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
    borderWidth: 1,
    borderColor: '#3B82F6',
  },
  anyStaffEmoji: {
    fontSize: 24,
  },
  staffCardHeaderInfo: {
    flex: 1,
  },
  staffNameText: {
    fontSize: 16,
    fontWeight: '800',
    color: '#FFFFFF',
    marginBottom: 2,
  },
  staffRoleText: {
    fontSize: 12.5,
    color: '#8C9BB5',
    marginBottom: 4,
  },
  staffRatingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  staffRatingBold: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  viewStaffLinkText: {
    color: '#38BDF8',
    fontSize: 11.5,
    fontWeight: '600',
    marginLeft: 4,
  },
  staffFooterMetaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 12,
  },
  staffFooterItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  stepNavBtnContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  matchBadge: {
    backgroundColor: '#1A3464',
    borderWidth: 1,
    borderColor: '#2E569E',
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  matchBadgeText: {
    color: '#60A5FA',
    fontSize: 12,
    fontWeight: '700',
  },
  matchBarTrack: {
    height: 6,
    backgroundColor: '#0D162B',
    borderRadius: 3,
    overflow: 'hidden',
    marginBottom: 10,
  },
  matchBarFill: {
    height: '100%',
    backgroundColor: '#5591FF',
    borderRadius: 3,
  },
  staffReadyFooter: {
    fontSize: 12.5,
    color: '#8C9BB5',
  },
  stepNavButtonsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
    gap: 12,
  },
  backOutlineButton: {
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 22,
    borderWidth: 1.2,
    borderColor: '#3B66B8',
    backgroundColor: '#111D35',
  },
  backOutlineButtonText: {
    color: '#60A5FA',
    fontSize: 14,
    fontWeight: '700',
  },
  nextPrimaryButton: {
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 22,
    backgroundColor: '#5591FF',
  },
  nextPrimaryButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  /* Bước 3: Lịch & Khung giờ */
  calendarCard: {
    backgroundColor: '#131F3A',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#1E2F52',
    padding: 16,
    marginBottom: 14,
  },
  calendarHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  calendarMonthTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  calendarNavArrows: {
    flexDirection: 'row',
    gap: 8,
  },
  calArrowBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: '#192B4D',
    borderWidth: 1,
    borderColor: '#2B4478',
    alignItems: 'center',
    justifyContent: 'center',
  },
  calArrowText: {
    color: '#60A5FA',
    fontSize: 18,
    fontWeight: '800',
  },
  weekdaysRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  weekdayLabel: {
    width: '13.5%',
    textAlign: 'center',
    fontSize: 12,
    fontWeight: '700',
    color: '#8C9BB5',
  },
  daysGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-start',
    rowGap: 8,
  },
  dayCellEmpty: {
    width: '14.28%',
    height: 38,
  },
  dayCell: {
    width: '14.28%',
    height: 38,
    borderRadius: 10,
    backgroundColor: '#0D162B',
    borderWidth: 1,
    borderColor: '#1E2F52',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayCellDisabled: {
    opacity: 0.35,
  },
  dayCellSelected: {
    backgroundColor: '#5591FF',
    borderColor: '#5591FF',
  },
  dayCellText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '600',
  },
  dayCellTextDisabled: {
    color: '#64748B',
  },
  dayCellTextSelected: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  timeSlotsCard: {
    backgroundColor: '#131F3A',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#1E2F52',
    padding: 16,
    marginBottom: 14,
  },
  timeSlotsHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  timeSlotsHeading: {
    fontSize: 17,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  slotsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 10,
    marginBottom: 12,
  },
  slotPill: {
    width: '31.5%',
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: '#0D162B',
    borderWidth: 1,
    borderColor: '#23365E',
    alignItems: 'center',
    justifyContent: 'center',
  },
  slotPillDisabled: {
    opacity: 0.38,
    backgroundColor: '#0A1224',
  },
  slotPillSelected: {
    backgroundColor: '#5591FF',
    borderColor: '#5591FF',
  },
  slotText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700',
  },
  slotTextDisabled: {
    color: '#64748B',
    textDecorationLine: 'line-through',
  },
  slotTextSelected: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  slotStaffFooter: {
    fontSize: 12.5,
    color: '#8C9BB5',
  },
  /* Bước 4: Xác nhận */
  confirmDetailsCard: {
    backgroundColor: '#131F3A',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#1E2F52',
    padding: 18,
    marginBottom: 14,
  },
  confirmSectionHeading: {
    fontSize: 18,
    fontWeight: '800',
    color: '#FFFFFF',
    marginBottom: 14,
  },
  confirmInfoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6,
  },
  confirmLabel: {
    fontSize: 13.5,
    color: '#8C9BB5',
    flex: 0.9,
  },
  confirmValue: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
    flex: 1.5,
    textAlign: 'right',
  },
  confirmDivider: {
    height: 1,
    backgroundColor: '#1E2F52',
    marginVertical: 6,
  },
  noteInputLabel: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#FFFFFF',
    marginTop: 14,
    marginBottom: 8,
  },
  noteInputBox: {
    backgroundColor: '#0D162B',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#23365E',
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: '#FFFFFF',
    fontSize: 13.5,
    minHeight: 70,
    textAlignVertical: 'top',
  },
  paymentSummaryCard: {
    backgroundColor: '#131F3A',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#1E2F52',
    padding: 18,
  },
  paymentRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  paymentLabel: {
    fontSize: 14,
    color: '#8C9BB5',
  },
  paymentValue: {
    fontSize: 14,
    color: '#FFFFFF',
    fontWeight: '600',
  },
  paymentTotalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  paymentTotalLabel: {
    fontSize: 16,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  paymentTotalPrice: {
    fontSize: 22,
    fontWeight: '800',
    color: '#5591FF',
  },
  secondaryFullOutlineButton: {
    marginTop: 10,
    borderRadius: 24,
    borderWidth: 1.2,
    borderColor: '#3B66B8',
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryFullOutlineButtonText: {
    color: '#60A5FA',
    fontSize: 14.5,
    fontWeight: '700',
  },
  /* Màn hình Đặt lịch thành công (15) */
  successCard: {
    backgroundColor: '#131F3A',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#1E2F52',
    padding: 24,
    alignItems: 'center',
    marginTop: 8,
  },
  successCheckCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: '#5591FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    shadowColor: '#5591FF',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.45,
    shadowRadius: 12,
    elevation: 8,
  },
  successCheckIcon: {
    color: '#FFFFFF',
    fontSize: 32,
    fontWeight: '800',
  },
  successTitle: {
    fontSize: 23,
    fontWeight: '800',
    color: '#FFFFFF',
    marginBottom: 8,
    textAlign: 'center',
  },
  successSubtitle: {
    fontSize: 14,
    color: '#8C9BB5',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 22,
  },
  successCodeBold: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  successSummary3Cols: {
    flexDirection: 'row',
    width: '100%',
    justifyContent: 'space-around',
    marginBottom: 24,
  },
  successColItem: {
    alignItems: 'center',
  },
  successColLabel: {
    fontSize: 12.5,
    color: '#8C9BB5',
    marginBottom: 4,
  },
  successColValue: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  successActionsRow: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
  },
  successPrimaryBtn: {
    flex: 1.3,
    backgroundColor: '#5591FF',
    borderRadius: 22,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  successPrimaryBtnText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '800',
  },
  successOutlineBtn: {
    flex: 1,
    borderRadius: 22,
    borderWidth: 1.2,
    borderColor: '#3B66B8',
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  successOutlineBtnText: {
    color: '#60A5FA',
    fontSize: 13.5,
    fontWeight: '700',
  },
  /* Lịch hẹn của tôi (16 & 17) */
  apptFilterTabsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
  },
  apptFilterTabPill: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#131F3A',
    borderWidth: 1,
    borderColor: '#23365E',
  },
  apptFilterTabPillActive: {
    backgroundColor: '#5591FF',
    borderColor: '#5591FF',
  },
  apptFilterTabText: {
    color: '#8C9BB5',
    fontSize: 13,
    fontWeight: '700',
  },
  apptFilterTabTextActive: {
    color: '#FFFFFF',
  },
  myApptCard: {
    backgroundColor: '#131F3A',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#1E2F52',
    padding: 16,
    marginBottom: 12,
  },
  myApptHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  myApptCodeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 6,
  },
  myApptCodeBadge: {
    backgroundColor: 'rgba(56, 189, 248, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.4)',
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  myApptCodeText: {
    color: '#38BDF8',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  myApptAiBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(59, 130, 246, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(96, 165, 250, 0.4)',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  myApptAiBadgeText: {
    color: '#93C5FD',
    fontSize: 11.5,
    fontWeight: '700',
  },
  staffAvatarCircleSmall: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: '#1B3156',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  myApptServiceTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#FFFFFF',
    marginBottom: 3,
  },
  myApptSubInfo: {
    fontSize: 13,
    color: '#8C9BB5',
  },
  myApptActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  statusBadgePill: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 14,
    borderWidth: 1,
  },
  statusBadgeText: {
    fontSize: 12,
    fontWeight: '700',
  },
  apptActionOutlineBtn: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#3B66B8',
    backgroundColor: '#101C34',
  },
  apptActionOutlineText: {
    color: '#60A5FA',
    fontSize: 12.5,
    fontWeight: '700',
  },
  apptActionSolidBtn: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: '#5591FF',
  },
  apptActionSolidText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '700',
  },
  emptyApptsBox: {
    backgroundColor: '#131F3A',
    borderRadius: 16,
    padding: 28,
    alignItems: 'center',
    marginBottom: 14,
  },
  emptyApptsText: {
    color: '#8C9BB5',
    fontSize: 14,
  },
  /* Tracker Card */
  trackerCard: {
    backgroundColor: '#131F3A',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#1E2F52',
    padding: 18,
    marginTop: 4,
  },
  trackerTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#FFFFFF',
    marginBottom: 16,
  },
  trackerNodesRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  trackerNodeItem: {
    alignItems: 'center',
    width: 68,
  },
  trackerDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: '#23365E',
    marginBottom: 6,
  },
  trackerDotActive: {
    backgroundColor: '#5591FF',
  },
  trackerNodeLabel: {
    fontSize: 11,
    color: '#8C9BB5',
    textAlign: 'center',
  },
  trackerNodeLabelActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  trackerLine: {
    flex: 1,
    height: 3,
    backgroundColor: '#23365E',
    marginTop: 5.5,
  },
  trackerLineActive: {
    backgroundColor: '#5591FF',
  },
  /* History Outer & Inner Cards (17) */
  historyOuterCard: {
    backgroundColor: '#131F3A',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#1E2F52',
    padding: 14,
    gap: 12,
  },
  historyInnerCard: {
    backgroundColor: '#0F1A32',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#23365E',
    padding: 14,
  },
  historyCodeHeader: {
    fontSize: 15.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  historyDivider: {
    height: 1,
    backgroundColor: '#1E2F52',
    marginVertical: 10,
  },
  historyKeyValueRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
    marginVertical: 4,
  },
  historyKeyText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#8C9BB5',
    flexShrink: 0,
    paddingTop: 1,
  },
  historyValText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#FFFFFF',
    flex: 1,
    flexShrink: 1,
    textAlign: 'right',
    lineHeight: 19,
  },
  selectedHairStyleBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#112240',
    borderWidth: 1,
    borderColor: '#3B82F6',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 12,
  },
  selectedHairStyleLeft: {
    flex: 1,
    paddingRight: 8,
  },
  selectedHairStyleTag: {
    color: '#38BDF8',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  selectedHairStyleName: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  selectedHairStyleHint: {
    color: '#93C5FD',
    fontSize: 11.5,
    marginTop: 2,
  },
  clearHairStyleBtn: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#1E3254',
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearHairStyleBtnText: {
    color: '#CBD5E1',
    fontSize: 11,
    fontWeight: '700',
  },
  completedHeaderBanner: {
    backgroundColor: '#0D2722',
    borderWidth: 1,
    borderColor: '#10B981',
    borderRadius: 14,
    padding: 12,
    marginBottom: 14,
  },
  completedHeaderBannerTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#34D399',
    marginBottom: 4,
  },
  completedHeaderBannerDesc: {
    fontSize: 12,
    color: '#A7F3D0',
    lineHeight: 17,
  },
});


import axios from 'axios';
import { API_BASE_URL } from './api';
import {
  getVietnamNowMinutes,
  getVietnamTodayStr,
} from '../utils/vietnamTime';
import { MOCK_SERVICES } from './mockData';
import {
  StaffMember,
  AvailableSlotsResult,
  TimeSlot,
  AppointmentRecord,
  AppointmentInvoiceSummary,
  CreateAppointmentPayload,
  AppointmentStatusType,
} from '../types/booking';

const STANDARD_SLOTS = [
  '08:00',
  '09:00',
  '09:30',
  '10:30',
  '11:00',
  '13:30',
  '14:00',
  '15:00',
  '16:30',
  '17:00',
  '18:00',
  '19:00',
];

export const MOCK_STAFF_MEMBERS: StaffMember[] = [
  {
    id: '1',
    fullName: 'Nguyễn Minh Anh',
    roleTitle: 'Stylist cao cấp',
    bio: 'Chuyên cắt layer, uốn sóng và tạo kiểu hiện đại. Đạt giải Stylist của năm.',
    experienceYears: 8,
    ratingAvg: 4.9,
    specialties: ['Layer nữ', 'Tóc dài gợn sóng', 'Cắt tóc nữ', 'Tạo kiểu dự tiệc'],
    matchPercentage: 98,
    avatarType: 'layer',
    hairColor: '#3E2723',
    skinColor: '#F8C7A0',
  },
  {
    id: '2',
    fullName: 'Trần Quốc Bảo',
    roleTitle: 'Barber',
    bio: 'Barber chuyên nghiệp · Chuyên Undercut, Skin Fade và tạo kiểu nam lịch lãm.',
    experienceYears: 6,
    ratingAvg: 4.8,
    specialties: ['Undercut', 'Fade nam', 'Cắt tóc nam'],
    matchPercentage: 92,
    avatarType: 'undercut',
    hairColor: '#B45309',
    skinColor: '#FCD5B5',
  },
  {
    id: '3',
    fullName: 'Lê Thu Hà',
    roleTitle: 'Chuyên gia nhuộm',
    bio: 'Chuyên Balayage, Ombre và phục hồi tóc chuyên sâu Nano Keratin.',
    experienceYears: 7,
    ratingAvg: 4.7,
    specialties: ['Tóc dài gợn sóng', 'Uốn xoăn sóng', 'Nhuộm tóc', 'Phục hồi tóc'],
    matchPercentage: 86,
    avatarType: 'long_wavy',
    hairColor: '#171717',
    skinColor: '#DCA57C',
  },
  {
    id: '4',
    fullName: 'Vũ Ngọc Lan',
    roleTitle: 'Chuyên gia uốn',
    bio: '9 năm kinh nghiệm uốn sóng lơi Hàn Quốc và duỗi phồng tự nhiên.',
    experienceYears: 9,
    ratingAvg: 4.9,
    specialties: ['Uốn xoăn sóng', 'Tóc dài gợn sóng', 'Uốn tóc', 'Duỗi tóc'],
    matchPercentage: 95,
    avatarType: 'curly',
    hairColor: '#5C3317',
    skinColor: '#FAD4B2',
  },
  {
    id: '5',
    fullName: 'Phạm Hoàng Nam',
    roleTitle: 'Stylist',
    bio: 'Stylist trẻ sáng tạo · Chuyên tóc ngắn cá tính Bob, Pixie và tạo kiểu.',
    experienceYears: 4,
    ratingAvg: 4.6,
    specialties: ['Bob ngắn', 'Pixie', 'Cắt tóc nữ', 'Gội đầu dưỡng sinh'],
    matchPercentage: 84,
    avatarType: 'bob',
    hairColor: '#A06E35',
    skinColor: '#F8C7A0',
  },
  {
    id: '6',
    fullName: 'Đặng Tuấn Kiệt',
    roleTitle: 'Barber',
    bio: 'Chuyên cắt Fade nam, Undercut và cạo viền nghệ thuật.',
    experienceYears: 5,
    ratingAvg: 4.5,
    specialties: ['Fade nam', 'Undercut', 'Cắt tóc nam'],
    matchPercentage: 82,
    avatarType: 'fade',
    hairColor: '#CA8A04',
    skinColor: '#FBE0C8',
  },
];

// Dữ liệu lịch hẹn mẫu ban đầu (khớp ảnh 16 & 17)
let localAppointmentsStore: AppointmentRecord[] = [
  {
    id: '1028',
    bookingCode: '#HS-1028',
    customerId: '1',
    customerName: 'Nguyễn Thị Mai',
    staffId: '4',
    staffName: 'Vũ Ngọc Lan',
    staffRole: 'Chuyên gia uốn',
    staffRating: 4.9,
    appointmentDate: '2026-11-29',
    startTime: '14:00',
    endTime: '16:00',
    totalDurationMinutes: 120,
    subtotalPrice: 800000,
    discountAmount: 0,
    totalPrice: 800000,
    status: 'PENDING',
    services: [
      { id: '3', name: 'Uốn tóc', price: 800000, durationMinutes: 120 },
    ],
    note: 'Uốn sóng lơi nhẹ tự nhiên',
    location: 'Hair Salon · 123 Nguyễn Huệ, Q.1',
  },
  {
    id: '1025',
    bookingCode: '#HS-1025',
    customerId: '1',
    customerName: 'Trần Thị Thu Thảo',
    staffId: '4',
    staffName: 'Vũ Ngọc Lan',
    staffRole: 'Chuyên gia uốn',
    staffRating: 4.9,
    appointmentDate: '2026-11-29',
    startTime: '10:00',
    endTime: '11:00',
    totalDurationMinutes: 60,
    subtotalPrice: 500000,
    discountAmount: 50000,
    totalPrice: 450000,
    status: 'CONFIRMED',
    services: [
      { id: '5', name: 'Phục hồi tóc', price: 500000, durationMinutes: 60 },
    ],
    note: 'Phục hồi keratin collagen',
    location: 'Hair Salon · 123 Nguyễn Huệ, Q.1',
  },
  {
    id: '1014',
    bookingCode: '#HS-1014',
    customerId: '1',
    customerName: 'Nguyễn Thị Mai',
    staffId: '1',
    staffName: 'Nguyễn Minh Anh',
    staffRole: 'Stylist cao cấp',
    staffRating: 4.9,
    appointmentDate: '2026-11-14',
    startTime: '09:30',
    endTime: '10:15',
    totalDurationMinutes: 45,
    subtotalPrice: 150000,
    discountAmount: 0,
    totalPrice: 150000,
    status: 'CONFIRMED',
    services: [
      { id: '1', name: 'Cắt tóc nữ', price: 150000, durationMinutes: 45 },
    ],
    note: 'Giữ độ dài ngang vai',
    location: 'Hair Salon · 123 Nguyễn Huệ, Q.1',
  },
  {
    id: '1015',
    bookingCode: '#HS-1015',
    customerId: '1',
    customerName: 'Nguyễn Thị Mai',
    staffId: '3',
    staffName: 'Lê Thu Hà',
    staffRole: 'Chuyên gia nhuộm',
    staffRating: 4.7,
    appointmentDate: '2026-11-20',
    startTime: '10:30',
    endTime: '13:00',
    totalDurationMinutes: 150,
    subtotalPrice: 900000,
    discountAmount: 90000,
    totalPrice: 810000,
    status: 'PENDING',
    services: [
      { id: '4', name: 'Nhuộm tóc', price: 900000, durationMinutes: 150 },
    ],
    note: 'Nhuộm nâu tây tôn da',
    location: 'Hair Salon · 123 Nguyễn Huệ, Q.1',
  },
  {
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
    status: 'COMPLETED',
    services: [
      { id: '3', name: 'Uốn tóc', price: 800000, durationMinutes: 120 },
    ],
    note: 'Uốn sóng lơi Hàn Quốc',
    location: 'Hair Salon · 123 Nguyễn Huệ, Q.1',
  },
  {
    id: '730',
    bookingCode: '#HS-0730',
    customerId: '1',
    customerName: 'Nguyễn Thị Mai',
    staffId: '1',
    staffName: 'Nguyễn Minh Anh',
    staffRole: 'Stylist cao cấp',
    staffRating: 4.9,
    appointmentDate: '2026-09-30',
    startTime: '15:00',
    endTime: '16:00',
    totalDurationMinutes: 60,
    subtotalPrice: 500000,
    discountAmount: 0,
    totalPrice: 500000,
    status: 'CANCELLED',
    services: [
      { id: '5', name: 'Phục hồi tóc', price: 500000, durationMinutes: 60 },
    ],
    note: '',
    location: 'Hair Salon · 123 Nguyễn Huệ, Q.1',
  },
];

function timeToMinutes(t: string): number {
  const [h, m] = t.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

function minutesToTime(totalMinutes: number): string {
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function isOverlapping(
  startA: number,
  endA: number,
  startB: number,
  endB: number,
): boolean {
  return startA < endB && endA > startB;
}

function getTodayDateString(): { todayStr: string; nowMinutes: number } {
  return {
    todayStr: getVietnamTodayStr(),
    nowMinutes: getVietnamNowMinutes(),
  };
}

function enrichStaffAvatar(raw: any, index: number): StaffMember {
  const preset =
    MOCK_STAFF_MEMBERS.find(
      (m) =>
        m.fullName.toLowerCase() === String(raw.fullName || '').toLowerCase(),
    ) || MOCK_STAFF_MEMBERS[index % MOCK_STAFF_MEMBERS.length];

  return {
    id: String(raw.id),
    userId: raw.userId ? String(raw.userId) : undefined,
    fullName: raw.fullName || preset.fullName,
    email: raw.email || '',
    phoneNumber: raw.phoneNumber || '',
    avatarUrl: raw.avatarUrl || null,
    roleTitle: raw.roleTitle || preset.roleTitle,
    bio: raw.bio || preset.bio,
    experienceYears: Number(raw.experienceYears ?? preset.experienceYears),
    ratingAvg: Number(raw.ratingAvg ?? preset.ratingAvg),
    specialties:
      Array.isArray(raw.specialties) && raw.specialties.length > 0
        ? raw.specialties
        : preset.specialties,
    matchPercentage: Number(raw.matchPercentage ?? preset.matchPercentage),
    isSpecialtyMatched:
      typeof raw.isSpecialtyMatched === 'boolean'
        ? raw.isSpecialtyMatched
        : true,
    specialtyStatusText:
      raw.specialtyStatusText || '✓ Chuyên môn phù hợp',
    hasAvailableSlotToday:
      typeof raw.hasAvailableSlotToday === 'boolean'
        ? raw.hasAvailableSlotToday
        : true,
    availableSlotsCount: Number(raw.availableSlotsCount ?? 8),
    availabilityStatusText:
      raw.availabilityStatusText || '✓ Còn lịch trống hôm nay',
    avatarType: preset.avatarType,
    hairColor: preset.hairColor,
    skinColor: preset.skinColor,
  };
}

/**
 * Lấy danh sách nhân viên gợi ý từ Backend (kèm độ phù hợp %)
 */
export async function fetchRecommendedStaffs(
  serviceNames?: string[],
): Promise<StaffMember[]> {
  try {
    const response = await axios.get(`${API_BASE_URL}/staffs`, {
      params:
        serviceNames && serviceNames.length > 0
          ? { services: serviceNames.join(',') }
          : undefined,
      timeout: 3500,
    });
    if (Array.isArray(response.data) && response.data.length > 0) {
      return response.data.map((item: any, idx: number) =>
        enrichStaffAvatar(item, idx),
      );
    }
  } catch {
    // Fallback to MOCK_STAFF_MEMBERS
  }
  return MOCK_STAFF_MEMBERS;
}

/**
 * Lấy danh sách khung giờ trống theo nhân viên + ngày + tổng thời lượng dịch vụ
 */
export async function fetchAvailableTimeSlots(params: {
  staffId: string;
  date: string;
  durationMinutes: number;
  serviceIds?: string[];
}): Promise<AvailableSlotsResult> {
  const { staffId, date, durationMinutes, serviceIds } = params;

  try {
    const response = await axios.get(
      `${API_BASE_URL}/appointments/available-slots`,
      {
        params: {
          staffId: staffId || 'any',
          date,
          durationMinutes,
          serviceIds: serviceIds?.join(','),
        },
        timeout: 3500,
      },
    );

    if (response.data && Array.isArray(response.data.slots)) {
      return {
        ...response.data,
        isFromBackend: true,
      };
    }
  } catch {
    // Fallback to local slot calculation
  }

  const { todayStr, nowMinutes } = getTodayDateString();
  const isPastDate = date < todayStr;
  const isToday = date === todayStr;

  // Các khung giờ bận mặc định (09:30 và 15:00) giống ảnh 13_dat_lich_chon_ngay_gio.png + các lịch hẹn đã đặt trong local store
  const activeAppts = localAppointmentsStore.filter(
    (a) =>
      a.appointmentDate === date &&
      (a.status === 'PENDING' || a.status === 'CONFIRMED'),
  );

  const slots: TimeSlot[] = STANDARD_SLOTS.map((slotTime) => {
    const startMins = timeToMinutes(slotTime);
    const endMins = startMins + durationMinutes;
    const endTime = minutesToTime(endMins);

    if (isPastDate) {
      return {
        time: slotTime,
        endTime,
        available: false,
        reason: 'PAST_DATE',
        availableStaffIds: [],
      };
    }

    if (isToday && startMins <= nowMinutes) {
      return {
        time: slotTime,
        endTime,
        available: false,
        reason: 'PAST_TIME',
        availableStaffIds: [],
      };
    }

    const candidateIds =
      staffId === 'any'
        ? MOCK_STAFF_MEMBERS.map((s) => s.id)
        : [String(staffId)];

    const freeStaffIds = candidateIds.filter((sId) => {
      const hasOverlap = activeAppts.some(
        (appt) =>
          String(appt.staffId) === sId &&
          isOverlapping(
            startMins,
            endMins,
            timeToMinutes(appt.startTime),
            timeToMinutes(appt.endTime),
          ),
      );
      return !hasOverlap;
    });

    return {
      time: slotTime,
      endTime,
      available: freeStaffIds.length > 0,
      reason: freeStaffIds.length > 0 ? undefined : 'BOOKED',
      availableStaffIds: freeStaffIds,
    };
  });

  return {
    date,
    staffId,
    durationMinutes,
    slots,
    isFromBackend: false,
  };
}

/**
 * Tạo lịch hẹn mới (chặn trùng lịch, chặn giờ quá khứ)
 */
export async function createAppointmentApi(
  payload: CreateAppointmentPayload,
): Promise<AppointmentRecord> {
  try {
    const response = await axios.post(`${API_BASE_URL}/appointments`, payload, {
      timeout: 5000,
    });
    if (response.data && response.data.id) {
      const created: AppointmentRecord = response.data;
      localAppointmentsStore = [
        created,
        ...localAppointmentsStore.filter((a) => a.id !== created.id),
      ];
      return created;
    }
  } catch (error: any) {
    // Nếu Backend trả về lỗi 400 (giờ quá khứ) hoặc 409 (trùng lịch), ném lỗi thật ra UI
    if (error?.response?.status && error?.response?.data?.message) {
      const msg = Array.isArray(error.response.data.message)
        ? error.response.data.message.join(', ')
        : error.response.data.message;
      throw new Error(msg);
    }
  }

  // Fallback xử lý đặt lịch cục bộ khi offline (vẫn kiểm tra chặt chẽ giờ quá khứ & trùng lịch)
  const { todayStr, nowMinutes } = getTodayDateString();
  const startMins = timeToMinutes(payload.startTime);

  if (payload.appointmentDate < todayStr) {
    throw new Error('Không thể đặt lịch hẹn vào ngày trong quá khứ.');
  }
  if (payload.appointmentDate === todayStr && startMins <= nowMinutes) {
    throw new Error(
      'Không thể đặt lịch hẹn vào khung giờ đã qua trong ngày hôm nay.',
    );
  }

  const chosenServices = MOCK_SERVICES.filter((s) =>
    payload.serviceIds.includes(s.id),
  );
  const servicesList =
    chosenServices.length > 0 ? chosenServices : [MOCK_SERVICES[0]];

  const totalDurationMinutes = servicesList.reduce(
    (sum, s) => sum + s.durationMinutes,
    0,
  );
  const subtotalPrice = servicesList.reduce((sum, s) => sum + s.price, 0);
  const discountAmount = payload.discountAmount ?? 0;
  const totalPrice = Math.max(0, subtotalPrice - discountAmount);
  const endMins = startMins + totalDurationMinutes;
  const endTime = minutesToTime(endMins);

  let assignedStaff =
    payload.staffId === 'any'
      ? null
      : MOCK_STAFF_MEMBERS.find((s) => s.id === payload.staffId) || null;

  const sameDayActiveAppts = localAppointmentsStore.filter(
    (a) =>
      a.appointmentDate === payload.appointmentDate &&
      (a.status === 'PENDING' || a.status === 'CONFIRMED'),
  );

  if (assignedStaff) {
    const conflict = sameDayActiveAppts.find(
      (a) =>
        a.staffId === assignedStaff!.id &&
        isOverlapping(
          startMins,
          endMins,
          timeToMinutes(a.startTime),
          timeToMinutes(a.endTime),
        ),
    );
    if (conflict) {
      throw new Error(
        `Nhân viên ${assignedStaff.fullName} đã có lịch hẹn từ ${conflict.startTime} đến ${conflict.endTime}. Vui lòng chọn khung giờ hoặc nhân viên khác!`,
      );
    }
  } else {
    for (const candidate of MOCK_STAFF_MEMBERS) {
      const hasConflict = sameDayActiveAppts.some(
        (a) =>
          a.staffId === candidate.id &&
          isOverlapping(
            startMins,
            endMins,
            timeToMinutes(a.startTime),
            timeToMinutes(a.endTime),
          ),
      );
      if (!hasConflict) {
        assignedStaff = candidate;
        break;
      }
    }
    if (!assignedStaff) {
      throw new Error(
        'Tất cả nhân viên đều đã kín lịch trong khung giờ này. Vui lòng chọn khung giờ khác!',
      );
    }
  }

  const newId = String(Math.floor(1020 + Math.random() * 8900));
  const compactDate = payload.appointmentDate.replace(/-/g, '');
  const newRecord: AppointmentRecord = {
    id: newId,
    bookingCode: `#HS-${compactDate}-${newId.slice(-2)}`,
    customerId: payload.customerId || '1',
    customerName: 'Nguyễn Thị Mai',
    staffId: assignedStaff.id,
    staffName: assignedStaff.fullName,
    staffRole: assignedStaff.roleTitle,
    staffRating: assignedStaff.ratingAvg,
    hairStyleId: payload.hairStyleId || null,
    appointmentDate: payload.appointmentDate,
    startTime: payload.startTime,
    endTime,
    totalDurationMinutes,
    subtotalPrice,
    discountAmount,
    totalPrice,
    status: 'PENDING',
    services: servicesList.map((s) => ({
      id: s.id,
      name: s.name,
      price: s.price,
      durationMinutes: s.durationMinutes,
    })),
    note: payload.note || '',
    location: 'Hair Salon · 123 Nguyễn Huệ, Q.1',
  };

  localAppointmentsStore = [newRecord, ...localAppointmentsStore];
  return newRecord;
}

/**
 * Lấy danh sách lịch hẹn của khách hàng
 */
export async function fetchMyAppointmentsApi(
  customerId?: string,
): Promise<AppointmentRecord[]> {
  try {
    const response = await axios.get(
      `${API_BASE_URL}/appointments/my-history`,
      {
        params: customerId ? { customerId } : undefined,
        timeout: 4500,
      },
    );
    if (Array.isArray(response.data)) {
      return response.data;
    }
  } catch {
    // Fallback to empty list if backend unreachable
  }
  return [];
}

/**
 * Hủy lịch hẹn
 */
export async function cancelAppointmentApi(
  appointmentId: string,
): Promise<AppointmentRecord> {
  try {
    const response = await axios.patch(
      `${API_BASE_URL}/appointments/${appointmentId}/cancel`,
      {},
      { timeout: 4000 },
    );
    if (response.data && response.data.id) {
      localAppointmentsStore = localAppointmentsStore.map((a) =>
        a.id === String(appointmentId)
          ? { ...a, status: 'CANCELLED' }
          : a,
      );
      return response.data;
    }
  } catch (error: any) {
    if (error?.response?.status && error?.response?.data?.message) {
      const msg = Array.isArray(error.response.data.message)
        ? error.response.data.message.join(', ')
        : error.response.data.message;
      throw new Error(msg);
    }
  }

  const target = localAppointmentsStore.find(
    (a) => a.id === String(appointmentId),
  );
  if (!target) {
    throw new Error('Không tìm thấy lịch hẹn cần hủy.');
  }
  if (target.status === 'COMPLETED') {
    throw new Error('Không thể hủy lịch hẹn đã hoàn thành.');
  }
  if (target.status === 'CANCELLED') {
    throw new Error('Lịch hẹn này đã được hủy trước đó.');
  }

  const updated: AppointmentRecord = {
    ...target,
    status: 'CANCELLED',
  };
  localAppointmentsStore = localAppointmentsStore.map((a) =>
    a.id === String(appointmentId) ? updated : a,
  );
  return updated;
}

/**
 * Đánh dấu thông báo của 1 lịch hẹn là đã đọc trong DB
 */
export async function markAppointmentNotificationReadApi(
  appointmentId: string,
): Promise<boolean> {
  localAppointmentsStore = localAppointmentsStore.map((a) =>
    a.id === String(appointmentId) ? { ...a, isNotificationRead: true } : a,
  );
  try {
    await axios.patch(
      `${API_BASE_URL}/appointments/${appointmentId}/notification-read`,
      {},
      { timeout: 4000 },
    );
    return true;
  } catch {
    return false;
  }
}

/**
 * Đánh dấu tất cả thông báo lịch hẹn của khách hàng là đã đọc trong DB
 */
export async function markAllAppointmentNotificationsReadApi(
  customerId?: string,
): Promise<boolean> {
  localAppointmentsStore = localAppointmentsStore.map((a) => ({
    ...a,
    isNotificationRead: true,
  }));
  try {
    await axios.patch(
      `${API_BASE_URL}/appointments/notifications/read-all`,
      customerId ? { customerId } : {},
      {
        params: customerId ? { customerId } : undefined,
        timeout: 4000,
      },
    );
    return true;
  } catch {
    return false;
  }
}

export interface StaffAppointmentsPagedResult {
  data: AppointmentRecord[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  stats: {
    pendingCount: number;
    confirmedCount: number;
    completedCount: number;
  };
}

/**
 * Lấy danh sách nhân viên rút gọn (chỉ id + fullName) cho thanh lọc nhanh ở màn hình Nhân viên
 */
export async function fetchSimpleStaffOptionsApi(): Promise<
  Array<{ id: string; fullName: string }>
> {
  try {
    const response = await axios.get(`${API_BASE_URL}/staffs/options`, {
      timeout: 4500,
    });
    if (Array.isArray(response.data)) {
      return response.data.map((s: any) => ({
        id: String(s.id),
        fullName: s.fullName || `Nhân viên #${s.id}`,
      }));
    }
  } catch {
    // Fallback sang /staffs nếu server chưa restart route mới
    try {
      const fallback = await axios.get(`${API_BASE_URL}/staffs`, {
        timeout: 4500,
      });
      const list = Array.isArray(fallback.data)
        ? fallback.data
        : Array.isArray(fallback.data?.data)
        ? fallback.data.data
        : [];
      return list.map((s: any) => ({
        id: String(s.id),
        fullName: s.fullName || `Nhân viên #${s.id}`,
      }));
    } catch {
      return [];
    }
  }
  return [];
}

/**
 * Lấy danh sách lịch hẹn của nhân viên có lọc & phân trang phía Server (siêu nhanh)
 */
export async function fetchStaffAppointmentsPagedApi(params: {
  staffId?: string;
  status?: string;
  date?: string;
  page?: number;
  limit?: number;
}): Promise<StaffAppointmentsPagedResult> {
  const isAllStaff =
    !params.staffId || params.staffId === 'all' || params.staffId === '0';
  const page = params.page || 1;
  const limit = params.limit || 10;

  const response = await axios.get(`${API_BASE_URL}/appointments/staff-history`, {
    params: {
      ...(isAllStaff ? {} : { staffId: params.staffId }),
      ...(params.status && params.status !== 'all'
        ? { status: params.status }
        : {}),
      ...(params.date ? { date: params.date } : {}),
      page,
      limit,
    },
    timeout: 8000,
  });

  if (response.data && Array.isArray(response.data.data)) {
    return {
      data: response.data.data,
      total: Number(response.data.total ?? response.data.data.length),
      page: Number(response.data.page ?? page),
      limit: Number(response.data.limit ?? limit),
      totalPages: Math.max(1, Number(response.data.totalPages ?? 1)),
      stats: {
        pendingCount: Number(response.data.stats?.pendingCount ?? 0),
        confirmedCount: Number(response.data.stats?.confirmedCount ?? 0),
        completedCount: Number(response.data.stats?.completedCount ?? 0),
      },
    };
  }

  // Tương thích ngược nếu backend trả mảng cũ
  const fallbackList: AppointmentRecord[] = Array.isArray(response.data)
    ? response.data
    : [];
  return {
    data: fallbackList,
    total: fallbackList.length,
    page: 1,
    limit: fallbackList.length || limit,
    totalPages: 1,
    stats: {
      pendingCount: fallbackList.filter((a) => a.status === 'PENDING').length,
      confirmedCount: fallbackList.filter((a) => a.status === 'CONFIRMED').length,
      completedCount: fallbackList.filter((a) => a.status === 'COMPLETED').length,
    },
  };
}

/**
 * Lấy danh sách lịch hẹn của một nhân viên (Staff) hoặc toàn bộ salon ('all')
 */
export async function fetchStaffAppointmentsApi(
  staffId: string = 'all',
  status?: string,
): Promise<AppointmentRecord[]> {
  const isAll = !staffId || staffId === 'all' || staffId === '0';

  const response = await axios.get(`${API_BASE_URL}/appointments/staff-history`, {
    params: {
      ...(isAll ? {} : { staffId }),
      ...(status && status !== 'all' ? { status } : {}),
    },
    timeout: 4500,
  });

  if (Array.isArray(response.data)) {
    return response.data;
  }

  return [];
}

/**
 * Cập nhật trạng thái lịch hẹn (PENDING, CONFIRMED, COMPLETED, CANCELLED)
 */
export async function updateAppointmentStatusApi(
  appointmentId: string,
  status: AppointmentStatusType,
): Promise<AppointmentRecord> {
  try {
    const response = await axios.patch(
      `${API_BASE_URL}/appointments/${appointmentId}/status`,
      { status },
      { timeout: 4000 },
    );
    if (response.data && response.data.id) {
      localAppointmentsStore = localAppointmentsStore.map((a) =>
        a.id === String(appointmentId)
          ? { ...a, status, isNotificationRead: false }
          : a,
      );
      return response.data;
    }
  } catch (error: any) {
    if (error?.response?.status && error?.response?.data?.message) {
      const msg = Array.isArray(error.response.data.message)
        ? error.response.data.message.join(', ')
        : error.response.data.message;
      throw new Error(msg);
    }
  }

  // Fallback cập nhật bộ nhớ cục bộ
  const target = localAppointmentsStore.find(
    (a) => a.id === String(appointmentId),
  );
  if (!target) {
    throw new Error(`Không tìm thấy lịch hẹn #${appointmentId}`);
  }

  const updated: AppointmentRecord = {
    ...target,
    status,
    isNotificationRead: false,
  };

  localAppointmentsStore = localAppointmentsStore.map((a) =>
    a.id === String(appointmentId) ? updated : a,
  );
  return updated;
}

/**
 * Nhân viên xác nhận lịch hẹn (PENDING -> CONFIRMED)
 */
export async function confirmAppointmentApi(
  appointmentId: string,
): Promise<AppointmentRecord> {
  return updateAppointmentStatusApi(appointmentId, 'CONFIRMED');
}

/**
 * Nhân viên tích đã hoàn thành lịch hẹn (CONFIRMED -> COMPLETED)
 */
export async function completeAppointmentApi(
  appointmentId: string,
): Promise<AppointmentRecord> {
  return updateAppointmentStatusApi(appointmentId, 'COMPLETED');
}

/**
 * Nhân viên / Admin tư vấn tại quán & chốt lại kiểu tóc, danh sách dịch vụ thực tế, ghi chú
 */
export async function consultAppointmentServicesApi(
  appointmentId: string,
  payload: {
    hairStyleId?: string | null;
    serviceIds: string[];
    consultationNote?: string;
    aiTryOnResultId?: string | null;
  },
): Promise<AppointmentRecord> {
  try {
    const response = await axios.patch<AppointmentRecord>(
      `${API_BASE_URL}/appointments/${appointmentId}/consult`,
      payload,
      { timeout: 30000 },
    );
    return response.data;
  } catch (error: any) {
    const msg = error?.response?.data?.message;
    if (Array.isArray(msg)) throw new Error(msg.join(', '));
    if (typeof msg === 'string' && msg.trim()) throw new Error(msg);
    throw new Error('Không thể cập nhật dịch vụ tư vấn.');
  }
}

/**
 * Tự động tạo (hoặc lấy lại) hóa đơn UNPAID khi khách hàng bấm Thanh toán
 */
export async function ensureCustomerInvoiceApi(
  appointmentId: string,
): Promise<AppointmentInvoiceSummary> {
  try {
    const response = await axios.post<AppointmentInvoiceSummary>(
      `${API_BASE_URL}/appointments/${appointmentId}/invoice`,
      {},
      { timeout: 6000 },
    );
    return response.data;
  } catch (error: any) {
    const msg = error?.response?.data?.message;
    if (Array.isArray(msg)) throw new Error(msg.join(', '));
    if (typeof msg === 'string' && msg.trim()) throw new Error(msg);
    throw new Error('Không thể tạo hóa đơn thanh toán.');
  }
}

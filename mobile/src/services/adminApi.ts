import axios from 'axios';
import { API_BASE_URL } from './api';

export interface AdminCustomerItem {
  id: string;
  userId: string;
  fullName: string;
  email: string;
  phoneNumber: string;
  avatarUrl: string | null;
  membershipLevel: string;
  isActive: boolean;
  appointmentCount: number;
  createdAt: string;
}

export interface AdminCustomerDetail extends AdminCustomerItem {
  appointments: Array<{
    id: string;
    appointmentDate: string;
    startTime: string;
    endTime: string;
    status: string;
    totalPrice: number;
    staffName: string;
    hairStyleName: string | null;
    services: Array<{ id: string; name: string; price: number }>;
  }>;
}

export type WorkScheduleStatusType = 'AVAILABLE' | 'OFF' | 'BUSY';

export interface AdminWorkScheduleItem {
  id: string;
  staffId: string;
  staffName: string;
  workDate: string;
  startTime: string;
  endTime: string;
  status: WorkScheduleStatusType;
}

export type AdminAppointmentStatus =
  | 'PENDING'
  | 'CONFIRMED'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'NO_SHOW';

export interface AdminAppointmentItem {
  id: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  staffId: string;
  staffName: string;
  hairStyleId: string | null;
  hairStyleName: string | null;
  aiTryOnResultId?: string | null;
  aiTryOnResultImageUrl?: string | null;
  consultationNote?: string;
  appointmentDate: string;
  startTime: string;
  endTime: string;
  totalPrice: number;
  status: AdminAppointmentStatus;
  hasInvoice: boolean;
  invoiceId: string | null;
  invoiceStatus: string | null;
  allowedNextStatuses: AdminAppointmentStatus[];
  services: Array<{
    id: string;
    name: string;
    price: number;
    durationMinutes: number;
  }>;
  createdAt: string;
}

export interface AdminInvoiceItem {
  id: string;
  appointmentId: string;
  appointmentDate: string;
  startTime: string;
  customerName: string;
  customerPhone: string;
  staffName: string;
  subtotal: number;
  discount: number;
  amount: number;
  paymentStatus: 'UNPAID' | 'PAID' | 'REFUNDED';
  paidAt: string | null;
  services: Array<{ id: string; name: string; priceAtBooking: number }>;
  payments: Array<{
    id: string;
    amount: number;
    paymentMethod: string;
    transactionCode: string | null;
  }>;
}

export interface AdminDashboardStats {
  range: 'today' | 'week' | 'month' | 'all';
  fromDate: string | null;
  toDate: string;
  totalRevenue: number;
  unpaidRevenue: number;
  paidInvoicesCount: number;
  unpaidInvoicesCount: number;
  appointments: {
    total: number;
    pending: number;
    confirmed: number;
    completed: number;
    cancelled: number;
    noShow: number;
    cancelAndNoShowRate: number;
  };
  customers: {
    total: number;
    newInRange: number;
  };
  revenueSeries: Array<{ label: string; amount: number; count: number }>;
  topServices: Array<{
    id: string;
    name: string;
    bookings: number;
    revenue: number;
  }>;
  topHairStyles: Array<{ id: string; name: string; bookings: number }>;
  staffPerformance: Array<{
    staffId: string;
    fullName: string;
    avatarUrl: string | null;
    totalAppointments: number;
    completedAppointments: number;
    revenue: number;
    ratingAvg: number;
    reviewCount: number;
  }>;
}

export interface AdminStaffOption {
  id: string;
  fullName: string;
}

function extractErrorMessage(err: any, fallback: string): string {
  const msg = err?.response?.data?.message;
  if (Array.isArray(msg)) return msg.join(', ');
  if (typeof msg === 'string' && msg.trim()) return msg;
  return err?.message || fallback;
}

export async function fetchAdminStaffOptions(): Promise<AdminStaffOption[]> {
  const res = await axios.get(`${API_BASE_URL}/staffs`, { timeout: 5000 });
  const list = Array.isArray(res.data)
    ? res.data
    : Array.isArray(res.data?.data)
    ? res.data.data
    : [];
  return list.map((s: any) => ({
    id: String(s.id),
    fullName: s.fullName || `Nhân viên #${s.id}`,
  }));
}

// #26 Customers
export async function fetchAdminCustomersApi(params: {
  search?: string;
  membershipLevel?: string;
  isActive?: string;
  page?: number;
  limit?: number;
}) {
  try {
    const res = await axios.get(`${API_BASE_URL}/admin/customers`, {
      params,
      timeout: 5000,
    });
    return res.data as {
      data: AdminCustomerItem[];
      total: number;
      page: number;
      limit: number;
      totalPages: number;
    };
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Không thể tải danh sách khách hàng.'));
  }
}

export async function fetchAdminCustomerDetailApi(
  id: string,
): Promise<AdminCustomerDetail> {
  try {
    const res = await axios.get(`${API_BASE_URL}/admin/customers/${id}`, {
      timeout: 5000,
    });
    return res.data;
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Không thể tải chi tiết khách hàng.'));
  }
}

export async function updateAdminCustomerApi(
  id: string,
  payload: { fullName?: string; phoneNumber?: string; membershipLevel?: string },
) {
  try {
    const res = await axios.patch(
      `${API_BASE_URL}/admin/customers/${id}`,
      payload,
      { timeout: 5000 },
    );
    return res.data;
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Không thể cập nhật thông tin khách hàng.'));
  }
}

export async function toggleAdminCustomerLockApi(
  id: string,
  isActive: boolean,
) {
  try {
    const res = await axios.patch(
      `${API_BASE_URL}/admin/customers/${id}/lock`,
      { isActive },
      { timeout: 5000 },
    );
    return res.data;
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Không thể thay đổi trạng thái tài khoản.'));
  }
}

// #32 Work Schedules
export async function fetchAdminWorkSchedulesApi(params: {
  staffId?: string;
  from?: string;
  to?: string;
}): Promise<AdminWorkScheduleItem[]> {
  try {
    const res = await axios.get(`${API_BASE_URL}/admin/work-schedules`, {
      params,
      timeout: 5000,
    });
    return Array.isArray(res.data) ? res.data : [];
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Không thể tải lịch làm việc.'));
  }
}

export async function createAdminWorkScheduleApi(payload: {
  staffId: string;
  workDate: string;
  startTime: string;
  endTime: string;
  status: WorkScheduleStatusType;
}): Promise<AdminWorkScheduleItem> {
  try {
    const res = await axios.post(
      `${API_BASE_URL}/admin/work-schedules`,
      payload,
      { timeout: 5000 },
    );
    return res.data;
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Không thể tạo lịch làm việc.'));
  }
}

export async function updateAdminWorkScheduleApi(
  id: string,
  payload: {
    workDate?: string;
    startTime?: string;
    endTime?: string;
    status?: WorkScheduleStatusType;
  },
): Promise<AdminWorkScheduleItem> {
  try {
    const res = await axios.patch(
      `${API_BASE_URL}/admin/work-schedules/${id}`,
      payload,
      { timeout: 5000 },
    );
    return res.data;
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Không thể cập nhật lịch làm việc.'));
  }
}

export async function deleteAdminWorkScheduleApi(id: string): Promise<void> {
  try {
    await axios.delete(`${API_BASE_URL}/admin/work-schedules/${id}`, {
      timeout: 5000,
    });
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Không thể xóa lịch làm việc.'));
  }
}

export interface AdminPagedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

// #33 Appointments
export async function fetchAdminAppointmentsApi(params: {
  date?: string;
  staffId?: string;
  status?: string;
  search?: string;
}): Promise<AdminAppointmentItem[]> {
  try {
    const res = await axios.get(`${API_BASE_URL}/admin/appointments`, {
      params,
      timeout: 5000,
    });
    if (Array.isArray(res.data)) return res.data;
    if (Array.isArray(res.data?.data)) return res.data.data;
    return [];
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Không thể tải danh sách lịch hẹn.'));
  }
}

export async function fetchAdminAppointmentsPagedApi(params: {
  date?: string;
  staffId?: string;
  status?: string;
  search?: string;
  page?: number;
  limit?: number;
}): Promise<AdminPagedResponse<AdminAppointmentItem>> {
  try {
    const page = params.page || 1;
    const limit = params.limit || 10;
    const res = await axios.get(`${API_BASE_URL}/admin/appointments`, {
      params: { ...params, page, limit },
      timeout: 5000,
    });
    if (Array.isArray(res.data)) {
      return {
        data: res.data,
        total: res.data.length,
        page: 1,
        limit: res.data.length || limit,
        totalPages: 1,
      };
    }
    return res.data;
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Không thể tải danh sách lịch hẹn.'));
  }
}

export async function updateAdminAppointmentStatusApi(
  id: string,
  status: AdminAppointmentStatus,
) {
  try {
    const res = await axios.patch(
      `${API_BASE_URL}/admin/appointments/${id}/status`,
      { status },
      { timeout: 5000 },
    );
    return res.data;
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Không thể cập nhật trạng thái lịch hẹn.'));
  }
}

export interface AdminReassignCandidate {
  id: string;
  fullName: string;
  title: string;
  ratingAvg: number;
  experienceYears: number;
  isCurrentStaff: boolean;
  canAssign: boolean;
  availabilityStatus:
    | 'AVAILABLE'
    | 'INACTIVE'
    | 'OFF'
    | 'BUSY'
    | 'OUT_OF_SHIFT'
    | 'CONFLICT';
  availabilityReason: string;
  matchedServicesCount: number;
  totalServicesCount: number;
  specialtyMatched: boolean;
}

export interface AdminReassignCandidatesResponse {
  appointmentId: string;
  date: string;
  startTime: string;
  endTime: string;
  totalDurationMinutes: number;
  candidates: AdminReassignCandidate[];
}

export async function fetchAdminReassignCandidatesApi(
  appointmentId: string,
  params?: { date?: string; startTime?: string },
): Promise<AdminReassignCandidatesResponse> {
  try {
    const res = await axios.get<AdminReassignCandidatesResponse>(
      `${API_BASE_URL}/admin/appointments/${appointmentId}/reassign-candidates`,
      { params, timeout: 6000 },
    );
    return res.data;
  } catch (err) {
    throw new Error(
      extractErrorMessage(err, 'Không thể kiểm tra lịch trống của nhân viên.'),
    );
  }
}

export async function reassignAdminAppointmentApi(
  id: string,
  payload: { staffId?: string; appointmentDate?: string; startTime?: string },
) {
  try {
    const res = await axios.patch(
      `${API_BASE_URL}/admin/appointments/${id}/reassign`,
      payload,
      { timeout: 5000 },
    );
    return res.data;
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Không thể đổi nhân viên / khung giờ.'));
  }
}

// #34 Invoices & Payments
export async function fetchAdminInvoicesApi(params: {
  status?: string;
  search?: string;
}): Promise<AdminInvoiceItem[]> {
  try {
    const res = await axios.get(`${API_BASE_URL}/admin/invoices`, {
      params,
      timeout: 5000,
    });
    if (Array.isArray(res.data)) return res.data;
    if (Array.isArray(res.data?.data)) return res.data.data;
    return [];
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Không thể tải danh sách hóa đơn.'));
  }
}

export async function fetchAdminInvoicesPagedApi(params: {
  status?: string;
  search?: string;
  page?: number;
  limit?: number;
}): Promise<AdminPagedResponse<AdminInvoiceItem>> {
  try {
    const page = params.page || 1;
    const limit = params.limit || 10;
    const res = await axios.get(`${API_BASE_URL}/admin/invoices`, {
      params: { ...params, page, limit },
      timeout: 5000,
    });
    if (Array.isArray(res.data)) {
      return {
        data: res.data,
        total: res.data.length,
        page: 1,
        limit: res.data.length || limit,
        totalPages: 1,
      };
    }
    return res.data;
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Không thể tải danh sách hóa đơn.'));
  }
}

export async function createAdminInvoiceApi(payload: {
  appointmentId: string;
  discount?: number;
}): Promise<AdminInvoiceItem> {
  try {
    const res = await axios.post(`${API_BASE_URL}/admin/invoices`, payload, {
      timeout: 5000,
    });
    return res.data;
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Không thể tạo hóa đơn.'));
  }
}

export async function updateAdminInvoiceApi(
  invoiceId: string,
  payload: { discount: number },
): Promise<AdminInvoiceItem> {
  try {
    const res = await axios.patch(
      `${API_BASE_URL}/admin/invoices/${invoiceId}`,
      payload,
      { timeout: 5000 },
    );
    return res.data;
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Không thể cập nhật hóa đơn.'));
  }
}

export async function recordAdminPaymentApi(
  invoiceId: string,
  payload: { paymentMethod: string; transactionCode?: string },
): Promise<AdminInvoiceItem> {
  try {
    const res = await axios.post(
      `${API_BASE_URL}/admin/invoices/${invoiceId}/payments`,
      payload,
      { timeout: 5000 },
    );
    return res.data;
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Không thể ghi nhận thanh toán.'));
  }
}

export async function refundAdminInvoiceApi(
  invoiceId: string,
): Promise<AdminInvoiceItem> {
  try {
    const res = await axios.patch(
      `${API_BASE_URL}/admin/invoices/${invoiceId}/refund`,
      {},
      { timeout: 5000 },
    );
    return res.data;
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Không thể hoàn tiền hóa đơn.'));
  }
}

// #35 Dashboard Stats
export async function fetchAdminDashboardStatsApi(
  range: 'today' | 'week' | 'month' | 'all' = 'month',
): Promise<AdminDashboardStats> {
  try {
    const res = await axios.get(`${API_BASE_URL}/admin/stats/dashboard`, {
      params: { range },
      timeout: 6000,
    });
    return res.data;
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Không thể tải thống kê doanh thu.'));
  }
}

// =========================================================================
// #36: QUẢN LÝ NHÂN VIÊN & THÔNG TIN CHUYÊN MÔN
// =========================================================================
export interface AdminStaffItem {
  id: string;
  userId: string;
  fullName: string;
  email: string;
  phoneNumber: string;
  avatarUrl: string | null;
  title: string;
  bio: string;
  specialty: string;
  certificates: string;
  experienceYears: number;
  ratingAvg: number;
  isActive: boolean;
  skillCount?: number;
}

export async function fetchAdminStaffsApi(params?: {
  search?: string;
  isActive?: string;
}): Promise<AdminStaffItem[]> {
  try {
    const res = await axios.get(`${API_BASE_URL}/admin/staffs`, {
      params,
      timeout: 5000,
    });
    return res.data;
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Không thể tải danh sách nhân viên.'));
  }
}

export async function createAdminStaffApi(payload: {
  fullName: string;
  email: string;
  phoneNumber: string;
  password?: string;
  avatarUrl?: string;
  title?: string;
  experienceYears?: number;
  bio?: string;
  specialty?: string;
  certificates?: string;
}): Promise<AdminStaffItem> {
  try {
    const res = await axios.post(`${API_BASE_URL}/admin/staffs`, payload, {
      timeout: 5000,
    });
    return res.data;
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Không thể tạo nhân viên mới.'));
  }
}

export async function updateAdminStaffApi(
  id: string,
  payload: {
    fullName?: string;
    phoneNumber?: string;
    avatarUrl?: string;
    title?: string;
    experienceYears?: number;
    bio?: string;
    specialty?: string;
    certificates?: string;
  },
): Promise<AdminStaffItem> {
  try {
    const res = await axios.patch(`${API_BASE_URL}/admin/staffs/${id}`, payload, {
      timeout: 5000,
    });
    return res.data;
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Không thể cập nhật nhân viên.'));
  }
}

export async function toggleAdminStaffStatusApi(
  id: string,
  isActive: boolean,
): Promise<{ id: string; isActive: boolean; message: string }> {
  try {
    const res = await axios.patch(
      `${API_BASE_URL}/admin/staffs/${id}/status`,
      { isActive },
      { timeout: 5000 },
    );
    return res.data;
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Không thể cập nhật trạng thái nhân viên.'));
  }
}

// =========================================================================
// #37: QUẢN LÝ KIỂU TÓC
// =========================================================================
export interface AdminHairStyleItem {
  id: string;
  name: string;
  genderCategory: 'MALE' | 'FEMALE' | 'UNISEX';
  styleType: string;
  lengthCategory: string;
  description: string;
  imageUrl: string;
  relatedServiceIds: string[];
  relatedServiceNames?: string[];
  isActive: boolean;
}

export async function fetchAdminHairStylesApi(params?: {
  search?: string;
  genderCategory?: string;
  lengthCategory?: string;
  isActive?: string;
}): Promise<AdminHairStyleItem[]> {
  try {
    const res = await axios.get(`${API_BASE_URL}/admin/hair-styles`, {
      params,
      timeout: 5000,
    });
    return res.data;
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Không thể tải danh sách kiểu tóc.'));
  }
}

export async function createAdminHairStyleApi(payload: {
  name: string;
  genderCategory?: 'MALE' | 'FEMALE' | 'UNISEX';
  styleType?: string;
  lengthCategory?: string;
  description?: string;
  imageUrl?: string;
  relatedServiceIds?: string[];
}): Promise<AdminHairStyleItem> {
  try {
    const res = await axios.post(`${API_BASE_URL}/admin/hair-styles`, payload, {
      timeout: 5000,
    });
    return res.data;
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Không thể thêm kiểu tóc.'));
  }
}

export async function updateAdminHairStyleApi(
  id: string,
  payload: {
    name?: string;
    genderCategory?: 'MALE' | 'FEMALE' | 'UNISEX';
    styleType?: string;
    lengthCategory?: string;
    description?: string;
    imageUrl?: string;
    relatedServiceIds?: string[];
  },
): Promise<AdminHairStyleItem> {
  try {
    const res = await axios.patch(
      `${API_BASE_URL}/admin/hair-styles/${id}`,
      payload,
      { timeout: 5000 },
    );
    return res.data;
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Không thể cập nhật kiểu tóc.'));
  }
}

export async function toggleAdminHairStyleStatusApi(
  id: string,
  isActive: boolean,
): Promise<{ id: string; isActive: boolean; message: string }> {
  try {
    const res = await axios.patch(
      `${API_BASE_URL}/admin/hair-styles/${id}/status`,
      { isActive },
      { timeout: 5000 },
    );
    return res.data;
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Không thể cập nhật trạng thái kiểu tóc.'));
  }
}

// =========================================================================
// #38: QUẢN LÝ DỊCH VỤ & BẢNG GIÁ
// =========================================================================
export interface AdminServiceItem {
  id: string;
  name: string;
  category: string;
  description: string;
  price: number;
  durationMinutes: number;
  imageUrl: string | null;
  isAvailable: boolean;
  ratingAvg?: number;
  reviewCount?: number;
}

export interface AdminServicePriceHistoryItem {
  id: string;
  serviceId: string;
  oldPrice: number;
  newPrice: number;
  note: string;
  changedAt: string;
}

export async function fetchAdminServicesApi(params?: {
  search?: string;
  category?: string;
  isAvailable?: string;
}): Promise<AdminServiceItem[]> {
  try {
    const res = await axios.get(`${API_BASE_URL}/admin/services`, {
      params,
      timeout: 5000,
    });
    return res.data;
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Không thể tải danh sách dịch vụ.'));
  }
}

export async function createAdminServiceApi(payload: {
  name: string;
  category?: string;
  description?: string;
  price: number;
  durationMinutes: number;
  imageUrl?: string;
}): Promise<AdminServiceItem> {
  try {
    const res = await axios.post(`${API_BASE_URL}/admin/services`, payload, {
      timeout: 5000,
    });
    return res.data;
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Không thể thêm dịch vụ mới.'));
  }
}

export async function updateAdminServiceApi(
  id: string,
  payload: {
    name?: string;
    category?: string;
    description?: string;
    price?: number;
    durationMinutes?: number;
    imageUrl?: string;
    priceNote?: string;
  },
): Promise<AdminServiceItem> {
  try {
    const res = await axios.patch(
      `${API_BASE_URL}/admin/services/${id}`,
      payload,
      { timeout: 5000 },
    );
    return res.data;
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Không thể cập nhật dịch vụ.'));
  }
}

export async function toggleAdminServiceStatusApi(
  id: string,
  isAvailable: boolean,
): Promise<{ id: string; isAvailable: boolean; message: string }> {
  try {
    const res = await axios.patch(
      `${API_BASE_URL}/admin/services/${id}/status`,
      { isAvailable },
      { timeout: 5000 },
    );
    return res.data;
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Không thể cập nhật trạng thái dịch vụ.'));
  }
}

export async function fetchAdminServicePriceHistoryApi(
  serviceId: string,
): Promise<AdminServicePriceHistoryItem[]> {
  try {
    const res = await axios.get(
      `${API_BASE_URL}/admin/services/${serviceId}/price-history`,
      { timeout: 5000 },
    );
    return res.data;
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Không thể tải lịch sử thay đổi giá.'));
  }
}

// =========================================================================
// #39: QUẢN LÝ KỸ NĂNG NHÂN VIÊN
// =========================================================================
export interface AdminStaffSkillItem {
  id: string;
  staffId: string;
  staffName: string;
  hairStyleId: string | null;
  hairStyleName: string | null;
  serviceId: string | null;
  serviceName: string | null;
  proficiencyLevel: string;
}

export async function fetchAdminStaffSkillsApi(params?: {
  staffId?: string;
  hairStyleId?: string;
  serviceId?: string;
}): Promise<AdminStaffSkillItem[]> {
  try {
    const res = await axios.get(`${API_BASE_URL}/admin/staff-skills`, {
      params,
      timeout: 5000,
    });
    return res.data;
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Không thể tải kỹ năng nhân viên.'));
  }
}

export async function assignAdminStaffSkillsBulkApi(payload: {
  mode: 'by_staff' | 'by_target';
  staffId?: string;
  hairStyleIds?: string[];
  serviceIds?: string[];
  targetType?: 'hairstyle' | 'service';
  targetId?: string;
  staffIds?: string[];
  proficiencyLevel?: string;
}): Promise<{ success: boolean; count: number }> {
  try {
    const res = await axios.post(
      `${API_BASE_URL}/admin/staff-skills/bulk`,
      payload,
      { timeout: 5000 },
    );
    return res.data;
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Không thể gán kỹ năng nhân viên.'));
  }
}

export async function updateAdminStaffSkillApi(
  id: string,
  proficiencyLevel: string,
): Promise<{ id: string; proficiencyLevel: string }> {
  try {
    const res = await axios.patch(
      `${API_BASE_URL}/admin/staff-skills/${id}`,
      { proficiencyLevel },
      { timeout: 5000 },
    );
    return res.data;
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Không thể cập nhật mức độ thành thạo.'));
  }
}

export async function deleteAdminStaffSkillApi(id: string): Promise<void> {
  try {
    await axios.delete(`${API_BASE_URL}/admin/staff-skills/${id}`, {
      timeout: 5000,
    });
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Không thể gỡ kỹ năng.'));
  }
}

// =========================================================================
// #40: QUẢN LÝ ĐÁNH GIÁ KHÁCH HÀNG
// =========================================================================
export interface AdminReviewItem {
  id: string;
  appointmentId: string;
  customerId: string;
  customerName: string;
  staffId: string;
  staffName: string;
  serviceId: string;
  serviceName: string;
  rating: number;
  staffRating: number;
  tags: string[];
  comment: string;
  isHidden: boolean;
  createdAt: string;
}

export interface AdminReviewsResponse {
  stats: {
    totalReviews: number;
    visibleReviews: number;
    hiddenReviews: number;
    avgServiceRating: number;
    avgStaffRating: number;
    starDistribution: Record<number, number>;
  };
  data: AdminReviewItem[];
  total?: number;
  page?: number;
  limit?: number;
  totalPages?: number;
}

export async function fetchAdminReviewsApi(params?: {
  serviceId?: string;
  staffId?: string;
  rating?: string;
  isHidden?: string;
  page?: number;
  limit?: number;
}): Promise<AdminReviewsResponse> {
  try {
    const res = await axios.get(`${API_BASE_URL}/admin/reviews`, {
      params,
      timeout: 5000,
    });
    return res.data;
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Không thể tải danh sách đánh giá.'));
  }
}

export async function toggleAdminReviewVisibilityApi(
  id: string,
  isHidden: boolean,
): Promise<{ id: string; isHidden: boolean; message: string }> {
  try {
    const res = await axios.patch(
      `${API_BASE_URL}/admin/reviews/${id}/visibility`,
      { isHidden },
      { timeout: 5000 },
    );
    return res.data;
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Không thể cập nhật hiển thị đánh giá.'));
  }
}

export async function deleteAdminReviewApi(id: string): Promise<void> {
  try {
    await axios.delete(`${API_BASE_URL}/admin/reviews/${id}`, {
      timeout: 5000,
    });
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Không thể xóa đánh giá.'));
  }
}

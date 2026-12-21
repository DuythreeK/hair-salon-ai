import axios from 'axios';
import { API_BASE_URL } from './api';
import { ReviewItem, CreateReviewPayload } from '../types/review';
import { MOCK_STAFF_MEMBERS } from './bookingApi';
import { MOCK_SERVICES } from './mockData';

// Danh sách đánh giá mẫu ban đầu khớp với ảnh thiết kế
let localReviewsStore: ReviewItem[] = [
  {
    id: 'rev_1',
    appointmentId: '701',
    serviceId: '1',
    serviceName: 'Cắt tóc nữ',
    staffId: '1',
    staffName: 'Nguyễn Minh Anh',
    customerId: '1',
    customerName: 'Nguyễn Thị Mai',
    serviceRating: 5,
    staffRating: 5,
    rating: 5,
    tags: ['Tận tâm', 'Chuyên nghiệp'],
    comment: 'Dịch vụ rất tốt, nhân viên thân thiện.',
    createdAt: '2026-09-18T10:30:00Z',
    appointmentDate: '2026-09-18',
  },
  {
    id: 'rev_2',
    appointmentId: '702',
    serviceId: '2',
    serviceName: 'Cắt tóc nam',
    staffId: '2',
    staffName: 'Trần Quốc Bảo',
    customerId: '1',
    customerName: 'Nguyễn Thị Mai',
    serviceRating: 4,
    staffRating: 4,
    rating: 4,
    tags: ['Đúng giờ', 'Sạch sẽ'],
    comment: 'Dịch vụ rất tốt, nhân viên thân thiện.',
    createdAt: '2026-08-25T14:15:00Z',
    appointmentDate: '2026-08-25',
  },
  {
    id: 'rev_3',
    appointmentId: '703',
    serviceId: '3',
    serviceName: 'Uốn tóc',
    staffId: '4',
    staffName: 'Vũ Ngọc Lan',
    customerId: '1',
    customerName: 'Nguyễn Thị Mai',
    serviceRating: 3,
    staffRating: 4,
    rating: 3,
    tags: ['Tận tâm'],
    comment: 'Dịch vụ rất tốt, nhân viên thân thiện.',
    createdAt: '2026-07-10T16:00:00Z',
    appointmentDate: '2026-07-10',
  },
];

// Tập hợp các ID lịch hẹn đã được đánh giá
const reviewedAppointmentIds = new Set<string>(['701', '702', '703']);

export const reviewApi = {
  /**
   * Kiểm tra xem lịch hẹn đã được đánh giá chưa
   */
  async isAppointmentReviewed(appointmentId: string): Promise<boolean> {
    if (reviewedAppointmentIds.has(String(appointmentId))) {
      return true;
    }

    try {
      const response = await axios.get(
        `${API_BASE_URL}/reviews/appointment/${appointmentId}`,
        { timeout: 3000 },
      );
      if (response?.data?.hasReviewed) {
        reviewedAppointmentIds.add(String(appointmentId));
        return true;
      }
    } catch {
      // Fallback local store
    }

    return reviewedAppointmentIds.has(String(appointmentId));
  },

  /**
   * Lấy thông tin đánh giá (nếu có) của một lịch hẹn cụ thể
   */
  async getAppointmentReview(
    appointmentId: string,
  ): Promise<{ hasReviewed: boolean; review: ReviewItem | null }> {
    const cleanId = String(appointmentId);
    try {
      const response = await axios.get(
        `${API_BASE_URL}/reviews/appointment/${cleanId}`,
        { timeout: 3500 },
      );
      if (response?.data) {
        if (response.data.hasReviewed) {
          reviewedAppointmentIds.add(cleanId);
        }
        return {
          hasReviewed: Boolean(response.data.hasReviewed),
          review: response.data.review || null,
        };
      }
    } catch {
      // Fallback local store
    }

    const localMatch =
      localReviewsStore.find((r) => String(r.appointmentId) === cleanId) || null;
    return {
      hasReviewed: Boolean(localMatch) || reviewedAppointmentIds.has(cleanId),
      review: localMatch,
    };
  },

  /**
   * Lấy lịch sử đánh giá của người dùng ("Đánh giá của bạn trước đây")
   */
  async getMyReviews(customerId?: string): Promise<ReviewItem[]> {
    try {
      const response = await axios.get(
        `${API_BASE_URL}/reviews/my-reviews`,
        {
          params: customerId ? { customerId } : {},
          timeout: 3500,
        },
      );
      if (Array.isArray(response?.data)) {
        response.data.forEach((r: ReviewItem) => {
          if (r.appointmentId) reviewedAppointmentIds.add(String(r.appointmentId));
        });
        return response.data;
      }
    } catch {
      // Fallback local reviews store
    }

    return [...localReviewsStore];
  },

  /**
   * Gửi đánh giá cho dịch vụ và nhân viên
   * Ràng buộc:
   * - Chỉ cho đánh giá lịch hẹn đã hoàn thành
   * - Mỗi lịch hẹn chỉ được đánh giá 1 lần duy nhất
   * - Cập nhật điểm trung bình của Dịch vụ & Nhân viên
   */
  async submitReview(payload: CreateReviewPayload): Promise<{
    success: boolean;
    data: ReviewItem;
    message: string;
    updatedStaffRating?: number;
    updatedServiceRating?: number;
  }> {
    // 1. Thử gửi lên Backend API
    try {
      const response = await axios.post(
        `${API_BASE_URL}/reviews`,
        payload,
        { timeout: 5000 },
      );

      if (response?.data?.success) {
        reviewedAppointmentIds.add(String(payload.appointmentId));

        const reviewData: ReviewItem = {
          id: String(response.data.data.id),
          appointmentId: String(payload.appointmentId),
          serviceId: String(response.data.data.serviceId || payload.serviceId || '3'),
          serviceName: response.data.data.serviceName || 'Uốn tóc',
          staffId: String(response.data.data.staffId || payload.staffId || '4'),
          staffName: response.data.data.staffName || 'Vũ Ngọc Lan',
          customerId: String(payload.customerId || '1'),
          serviceRating: Number(payload.serviceRating),
          staffRating: Number(payload.staffRating),
          rating: Number(payload.serviceRating),
          tags: payload.tags || [],
          comment: payload.comment || '',
          createdAt: new Date().toISOString(),
          appointmentDate: '02/10/2026',
        };

        localReviewsStore.unshift(reviewData);

        return {
          success: true,
          data: reviewData,
          message: response.data.message || 'Gửi đánh giá thành công!',
          updatedStaffRating: response.data.data.updatedStaffRatingAvg,
          updatedServiceRating: response.data.data.updatedServiceRatingAvg,
        };
      }
    } catch (err: any) {
      if (err.response?.data?.message) {
        const errorMsg = Array.isArray(err.response.data.message)
          ? err.response.data.message.join(', ')
          : err.response.data.message;
        throw new Error(errorMsg);
      }
    }

    // 2. Fallback xử lý offline / local store
    if (reviewedAppointmentIds.has(String(payload.appointmentId))) {
      throw new Error(
        `Lịch hẹn #${payload.appointmentId} đã được đánh giá rồi. Mỗi lịch chỉ được đánh giá 1 lần.`,
      );
    }

    const newReview: ReviewItem = {
      id: `rev_${Date.now()}`,
      appointmentId: String(payload.appointmentId),
      serviceId: String(payload.serviceId || '3'),
      serviceName: 'Uốn tóc',
      staffId: String(payload.staffId || '4'),
      staffName: 'Vũ Ngọc Lan',
      customerId: String(payload.customerId || '1'),
      customerName: 'Nguyễn Thị Mai',
      serviceRating: Number(payload.serviceRating),
      staffRating: Number(payload.staffRating),
      rating: Number(payload.serviceRating),
      tags: payload.tags || [],
      comment: payload.comment || '',
      createdAt: new Date().toISOString(),
      appointmentDate: '2026-10-02',
    };

    reviewedAppointmentIds.add(String(payload.appointmentId));
    localReviewsStore.unshift(newReview);

    // Cập nhật điểm trung bình nhân viên trong bộ nhớ local
    const staffTarget = MOCK_STAFF_MEMBERS.find((s) => s.id === newReview.staffId);
    let updatedStaffRating = 4.9;
    if (staffTarget) {
      const allStaffReviews = localReviewsStore.filter(
        (r) => r.staffId === staffTarget.id,
      );
      const totalStaff = allStaffReviews.reduce((sum, r) => sum + r.staffRating, 0);
      updatedStaffRating =
        Math.round((totalStaff / allStaffReviews.length) * 10) / 10;
      staffTarget.ratingAvg = updatedStaffRating;
    }

    // Cập nhật điểm trung bình dịch vụ trong bộ nhớ local
    const serviceTarget = MOCK_SERVICES.find((s) => s.id === newReview.serviceId);
    let updatedServiceRating = 4.9;
    if (serviceTarget) {
      const allServiceReviews = localReviewsStore.filter(
        (r) => r.serviceId === serviceTarget.id,
      );
      const totalService = allServiceReviews.reduce((sum, r) => sum + r.serviceRating, 0);
      updatedServiceRating =
        Math.round((totalService / allServiceReviews.length) * 10) / 10;
      (serviceTarget as any).ratingAvg = updatedServiceRating;
    }

    return {
      success: true,
      data: newReview,
      message: 'Gửi đánh giá thành công! Cảm ơn bạn đã đóng góp ý kiến.',
      updatedStaffRating,
      updatedServiceRating,
    };
  },

  /**
   * Lấy danh sách đánh giá của một nhân viên
   */
  getStaffReviews: async (staffId: string): Promise<ReviewItem[]> => {
    try {
      const res = await axios.get(`${API_BASE_URL}/reviews/staff/${staffId}`, {
        timeout: 3000,
      });
      if (Array.isArray(res.data) && res.data.length > 0) {
        return res.data;
      }
    } catch {
      // Fallback
    }
    return localReviewsStore.filter((r) => String(r.staffId) === String(staffId));
  },
};


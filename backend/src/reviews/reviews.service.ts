<<<<<<< HEAD
import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
  OnModuleInit,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Review } from './entities/review.entity';
import { Appointment } from '../appointments/entities/appointment.entity';
import { Staff } from '../staffs/entities/staff.entity';
import { Service } from '../services/entities/service.entity';
import { Customer } from '../customers/entities/customer.entity';
import { AppointmentStatus } from '../common/enums/appointment-status.enum';
import { CreateReviewDto } from './dto/create-review.dto';

@Injectable()
export class ReviewsService implements OnModuleInit {
  constructor(
    @InjectRepository(Review)
    private readonly reviewRepository: Repository<Review>,
    @InjectRepository(Appointment)
    private readonly appointmentRepository: Repository<Appointment>,
    @InjectRepository(Staff)
    private readonly staffRepository: Repository<Staff>,
    @InjectRepository(Service)
    private readonly serviceRepository: Repository<Service>,
    @InjectRepository(Customer)
    private readonly customerRepository: Repository<Customer>,
  ) {}

  async onModuleInit(): Promise<void> {
    try {
      const staffRatingCol: any[] = await this.reviewRepository.query(
        'SHOW COLUMNS FROM `reviews` LIKE "staffRating"',
      );
      if (!staffRatingCol || staffRatingCol.length === 0) {
        await this.reviewRepository.query(
          'ALTER TABLE `reviews` ADD COLUMN `staffRating` INT NULL DEFAULT 5 AFTER `rating`',
        );
      }

      const tagsCol: any[] = await this.reviewRepository.query(
        'SHOW COLUMNS FROM `reviews` LIKE "tags"',
      );
      if (!tagsCol || tagsCol.length === 0) {
        await this.reviewRepository.query(
          'ALTER TABLE `reviews` ADD COLUMN `tags` VARCHAR(255) NULL AFTER `staffRating`',
        );
      }

      const serviceRatingCol: any[] = await this.serviceRepository.query(
        'SHOW COLUMNS FROM `services` LIKE "ratingAvg"',
      );
      if (!serviceRatingCol || serviceRatingCol.length === 0) {
        await this.serviceRepository.query(
          'ALTER TABLE `services` ADD COLUMN `ratingAvg` DECIMAL(3,2) NOT NULL DEFAULT 5.00, ADD COLUMN `reviewCount` INT NOT NULL DEFAULT 0',
        );
      }
    } catch {
      // Ignore in non-MySQL / mock environments
    }
  }

  /**
   * Helper giải quyết customerId từ ID khách hàng hoặc ID tài khoản user
   */
  private async resolveCustomerId(requestedId?: string | number): Promise<string | null> {
    if (!requestedId) return null;
    const strId = String(requestedId).trim();
    if (!/^\d+$/.test(strId)) return null;

    const byCustomerId = await this.customerRepository.findOne({
      where: { id: strId },
    });
    if (byCustomerId) return String(byCustomerId.id);

    const byUserId = await this.customerRepository.findOne({
      where: { userId: strId },
    });
    if (byUserId) return String(byUserId.id);

    return strId;
  }

  /**
   * Tạo đánh giá mới cho lịch hẹn
   * RÀNG BUỘC & TIÊU CHÍ HOÀN THÀNH:
   * 1. Chỉ cho đánh giá lịch hẹn đã 'Hoàn thành' (AppointmentStatus.COMPLETED)
   * 2. Không được đánh giá lịch hẹn của người khác
   * 3. Mỗi lịch hẹn chỉ được đánh giá 1 lần duy nhất
   * 4. Tự động tính toán & cập nhật điểm trung bình (ratingAvg) của Dịch vụ và Nhân viên
   */
  async createReview(dto: CreateReviewDto, requestingUserId?: string) {
    const appointmentId = String(dto.appointmentId).trim();
    if (!/^\d+$/.test(appointmentId)) {
      throw new BadRequestException(`Mã lịch hẹn "${appointmentId}" không hợp lệ.`);
    }

    // 1. Kiểm tra lịch hẹn tồn tại
    const appointment = await this.appointmentRepository.findOne({
      where: { id: appointmentId },
      relations: [
        'customer',
        'customer.user',
        'staff',
        'staff.user',
        'appointmentDetails',
        'appointmentDetails.service',
        'hairStyle',
        'review',
      ],
    });

    if (!appointment) {
      throw new NotFoundException(`Lịch hẹn #${appointmentId} không tồn tại trên hệ thống.`);
    }

    // 2. Tiêu chí 1: Chỉ cho đánh giá lịch hẹn đã 'Hoàn thành'
    if (appointment.status !== AppointmentStatus.COMPLETED) {
      const statusLabels: Record<string, string> = {
        [AppointmentStatus.PENDING]: 'Chờ xác nhận',
        [AppointmentStatus.CONFIRMED]: 'Đã xác nhận',
        [AppointmentStatus.CANCELLED]: 'Đã hủy',
      };
      const label = statusLabels[appointment.status] || appointment.status;
      throw new BadRequestException(
        `Chỉ có thể đánh giá lịch hẹn đã hoàn thành. Trạng thái hiện tại của lịch là: "${label}".`,
      );
    }

    // 3. Tiêu chí 2: Không cho đánh giá lịch của người khác
    const checkCustomerId = dto.customerId || requestingUserId;
    if (checkCustomerId) {
      const resolvedCustomerId = await this.resolveCustomerId(checkCustomerId);
      if (resolvedCustomerId && String(appointment.customerId) !== String(resolvedCustomerId)) {
        throw new ForbiddenException(
          'Bạn không có quyền đánh giá lịch hẹn của khách hàng khác.',
        );
      }
    }

    // 4. Tiêu chí 3: Mỗi lịch đánh giá 1 lần duy nhất
    if (appointment.review) {
      throw new BadRequestException(
        `Lịch hẹn #${appointmentId} đã được gửi đánh giá trước đó. Mỗi lịch hẹn chỉ được đánh giá 1 lần.`,
      );
    }

    const existingReview = await this.reviewRepository.findOne({
      where: { appointmentId: String(appointment.id) },
    });
    if (existingReview) {
      throw new BadRequestException(
        `Lịch hẹn #${appointmentId} đã được đánh giá rồi. Mỗi lịch chỉ được đánh giá 1 lần.`,
      );
    }

    // 5. Xác định Service ID
    let serviceId = dto.serviceId ? String(dto.serviceId) : null;
    if (!serviceId && appointment.appointmentDetails && appointment.appointmentDetails.length > 0) {
      serviceId = String(appointment.appointmentDetails[0].serviceId);
    }
    if (!serviceId) {
      // Fallback service đầu tiên nếu lịch hẹn không có detail
      const fallbackService = await this.serviceRepository.findOne({ where: {} });
      if (fallbackService) {
        serviceId = String(fallbackService.id);
      } else {
        throw new BadRequestException('Không tìm thấy thông tin dịch vụ để đánh giá.');
      }
    }

    const serviceRating = Number(dto.serviceRating || dto.rating || 5);
    const staffRating = Number(dto.staffRating || dto.rating || 5);
    const tagString = Array.isArray(dto.tags) ? dto.tags.join(', ') : (dto.tags || '');

    // 6. Lưu Review
    const newReview = this.reviewRepository.create({
      appointmentId: String(appointment.id),
      customerId: String(appointment.customerId),
      staffId: String(appointment.staffId),
      serviceId: String(serviceId),
      rating: serviceRating,
      staffRating: staffRating,
      tags: tagString || null,
      comment: dto.comment ? dto.comment.trim() : null,
    });

    const savedReview = await this.reviewRepository.save(newReview);

    // 7. Cập nhật điểm trung bình (ratingAvg) hiển thị ở Nhân viên
    let updatedStaffRatingAvg = 5.0;
    try {
      const staffAvgResult: any[] = await this.reviewRepository.query(
        'SELECT AVG(COALESCE(staffRating, rating)) as avgRating, COUNT(id) as count FROM `reviews` WHERE `staffId` = ?',
        [appointment.staffId],
      );
      if (staffAvgResult && staffAvgResult.length > 0 && staffAvgResult[0].avgRating !== null) {
        updatedStaffRatingAvg = Math.round(Number(staffAvgResult[0].avgRating) * 10) / 10;
        await this.staffRepository.update(appointment.staffId, {
          ratingAvg: updatedStaffRatingAvg,
        });
      }
    } catch {
      // Bỏ qua lỗi query thô nếu dùng mock repository
    }

    // 8. Cập nhật điểm trung bình (ratingAvg) hiển thị ở Dịch vụ
    let updatedServiceRatingAvg = 5.0;
    let updatedServiceReviewCount = 1;
    try {
      const serviceAvgResult: any[] = await this.reviewRepository.query(
        'SELECT AVG(rating) as avgRating, COUNT(id) as count FROM `reviews` WHERE `serviceId` = ?',
        [serviceId],
      );
      if (serviceAvgResult && serviceAvgResult.length > 0 && serviceAvgResult[0].avgRating !== null) {
        updatedServiceRatingAvg = Math.round(Number(serviceAvgResult[0].avgRating) * 10) / 10;
        updatedServiceReviewCount = Number(serviceAvgResult[0].count);
        await this.serviceRepository.update(serviceId, {
          ratingAvg: updatedServiceRatingAvg,
          reviewCount: updatedServiceReviewCount,
        });
      }
    } catch {
      // Bỏ qua lỗi query thô nếu dùng mock repository
    }

    const serviceName =
      appointment.appointmentDetails?.[0]?.service?.name ||
      (await this.serviceRepository.findOne({ where: { id: serviceId } }))?.name ||
      'Dịch vụ làm đẹp';

    const staffName =
      appointment.staff?.user?.fullName || `Nhân viên #${appointment.staffId}`;

    return {
      success: true,
      message: 'Gửi đánh giá thành công! Cảm ơn bạn đã đóng góp ý kiến.',
      data: {
        id: String(savedReview.id),
        appointmentId: String(appointment.id),
        bookingCode: `#HS-${String(appointment.appointmentDate).replace(/-/g, '')}-${String(appointment.id).padStart(2, '0')}`,
        serviceId: String(serviceId),
        serviceName,
        staffId: String(appointment.staffId),
        staffName,
        customerId: String(appointment.customerId),
        customerName: appointment.customer?.user?.fullName || 'Khách hàng',
        serviceRating: savedReview.rating,
        staffRating: savedReview.staffRating,
        tags: savedReview.tags ? savedReview.tags.split(',').map((t) => t.trim()) : [],
        comment: savedReview.comment || '',
        createdAt: savedReview.createdAt,
        updatedStaffRatingAvg,
        updatedServiceRatingAvg,
        updatedServiceReviewCount,
      },
    };
  }

  /**
   * Lấy danh sách đánh giá của khách hàng ("Đánh giá của bạn trước đây")
   */
  async findMyReviews(customerId?: string | number) {
    let whereCondition: any = {};
    if (customerId) {
      const resolvedId = await this.resolveCustomerId(customerId);
      if (resolvedId) {
        whereCondition = { customerId: resolvedId };
      }
    }

    const reviews = await this.reviewRepository.find({
      where: whereCondition,
      relations: [
        'service',
        'staff',
        'staff.user',
        'customer',
        'customer.user',
        'appointment',
      ],
      order: {
        createdAt: 'DESC',
        id: 'DESC',
      },
    });

    return reviews.map((r) => {
      const serviceName = r.service?.name || 'Dịch vụ làm đẹp';
      const staffName = r.staff?.user?.fullName || `Nhân viên #${r.staffId}`;
      const customerName = r.customer?.user?.fullName || 'Khách hàng';
      const serviceRating = Number(r.rating || 5);
      const staffRating = Number(r.staffRating || r.rating || 5);

      return {
        id: String(r.id),
        appointmentId: String(r.appointmentId),
        serviceId: String(r.serviceId),
        serviceName,
        staffId: String(r.staffId),
        staffName,
        customerId: String(r.customerId),
        customerName,
        serviceRating,
        staffRating,
        rating: serviceRating,
        tags: r.tags ? r.tags.split(',').map((t) => t.trim()).filter(Boolean) : [],
        comment: r.comment || '',
        createdAt: r.createdAt,
        appointmentDate: r.appointment?.appointmentDate || null,
      };
    });
  }

  /**
   * Kiểm tra xem lịch hẹn đã được đánh giá chưa
   */
  async findOneByAppointment(appointmentId: string) {
    if (!/^\d+$/.test(appointmentId)) {
      throw new BadRequestException('Mã lịch hẹn không hợp lệ.');
    }

    const review = await this.reviewRepository.findOne({
      where: { appointmentId },
      relations: ['service', 'staff', 'staff.user'],
    });

    if (!review) {
      return {
        hasReviewed: false,
        review: null,
      };
    }

    return {
      hasReviewed: true,
      review: {
        id: String(review.id),
        appointmentId: String(review.appointmentId),
        serviceId: String(review.serviceId),
        serviceName: review.service?.name || 'Dịch vụ làm đẹp',
        staffId: String(review.staffId),
        staffName: review.staff?.user?.fullName || `Nhân viên #${review.staffId}`,
        serviceRating: review.rating,
        staffRating: review.staffRating,
        tags: review.tags ? review.tags.split(',').map((t) => t.trim()) : [],
        comment: review.comment || '',
        createdAt: review.createdAt,
      },
    };
  }

  /**
   * Lấy danh sách đánh giá của nhân viên
   */
  async getStaffReviews(staffId: string) {
    const reviews = await this.reviewRepository.find({
      where: { staffId },
      relations: ['customer', 'customer.user', 'service'],
      order: { createdAt: 'DESC' },
    });

    const total = reviews.length;
    const avg =
      total > 0
        ? Math.round(
            (reviews.reduce((sum, r) => sum + Number(r.staffRating || r.rating), 0) /
              total) *
              10,
          ) / 10
        : 5.0;

    return {
      staffId,
      ratingAvg: avg,
      reviewCount: total,
      reviews: reviews.map((r) => ({
        id: String(r.id),
        customerName: r.customer?.user?.fullName || 'Khách hàng',
        serviceName: r.service?.name || 'Dịch vụ làm đẹp',
        rating: Number(r.staffRating || r.rating),
        tags: r.tags ? r.tags.split(',').map((t) => t.trim()) : [],
        comment: r.comment,
        createdAt: r.createdAt,
      })),
    };
  }

  /**
   * Lấy danh sách đánh giá của dịch vụ
   */
  async getServiceReviews(serviceId: string) {
    const reviews = await this.reviewRepository.find({
      where: { serviceId },
      relations: ['customer', 'customer.user', 'staff', 'staff.user'],
      order: { createdAt: 'DESC' },
    });

    const total = reviews.length;
    const avg =
      total > 0
        ? Math.round(
            (reviews.reduce((sum, r) => sum + Number(r.rating), 0) / total) * 10,
          ) / 10
        : 5.0;

    return {
      serviceId,
      ratingAvg: avg,
      reviewCount: total,
      reviews: reviews.map((r) => ({
        id: String(r.id),
        customerName: r.customer?.user?.fullName || 'Khách hàng',
        staffName: r.staff?.user?.fullName || 'Stylist',
        rating: Number(r.rating),
        tags: r.tags ? r.tags.split(',').map((t) => t.trim()) : [],
        comment: r.comment,
        createdAt: r.createdAt,
      })),
    };
  }
}
=======
import { Injectable } from '@nestjs/common';

@Injectable()
export class ReviewsService {}
>>>>>>> origin/dev

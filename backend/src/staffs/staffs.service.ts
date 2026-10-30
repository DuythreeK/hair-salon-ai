import { Injectable, NotFoundException, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Staff } from './entities/staff.entity';
import { StaffSkill } from '../staff-skills/entities/staff-skill.entity';
import { Review } from '../reviews/entities/review.entity';
import { Appointment } from '../appointments/entities/appointment.entity';
import { GetStaffsQueryDto } from './dto/get-staffs-query.dto';

export interface StaffListItem {
  id: string;
  userId: string;
  fullName: string;
  avatarUrl: string | null;
  title: string;
  bio: string | null;
  experienceYears: number;
  ratingAvg: number;
  reviewCount: number;
  appointmentCount: number;
  specializedHairStyles: Array<{ id: string; name: string }>;
  specializedServices: Array<{ id: string; name: string }>;
}

export interface PaginatedStaffsResponse {
  data: StaffListItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface StaffDetailResponse {
  id: string;
  userId: string;
  fullName: string;
  email: string;
  phoneNumber: string;
  avatarUrl: string | null;
  title: string;
  bio: string | null;
  experienceYears: number;
  ratingAvg: number;
  reviewCount: number;
  appointmentCount: number;
  hairStyles: Array<{
    id: string;
    name: string;
    genderCategory: string;
    description: string | null;
    imageUrl: string;
  }>;
  services: Array<{
    id: string;
    name: string;
    category: string | null;
    price: number;
    durationMinutes: number;
  }>;
  recentReviews: Array<{
    id: string;
    customerName: string;
    customerAvatar: string | null;
    rating: number;
    comment: string | null;
    createdAt: Date;
  }>;
}

@Injectable()
export class StaffsService {
  private readonly logger = new Logger(StaffsService.name);

  constructor(
    @InjectRepository(Staff)
    private readonly staffRepository: Repository<Staff>,
    @InjectRepository(StaffSkill)
    private readonly staffSkillRepository: Repository<StaffSkill>,
    @InjectRepository(Review)
    private readonly reviewRepository: Repository<Review>,
    @InjectRepository(Appointment)
    private readonly appointmentRepository: Repository<Appointment>,
  ) {}

  /**
   * Helper: Xác định chức danh (Title) phù hợp theo tiểu sử và kinh nghiệm
   */
  private deriveStaffTitle(bio: string | null, experienceYears: number): string {
    if (!bio) {
      return experienceYears >= 8 ? 'Stylist cao cấp' : 'Stylist';
    }
    const lowerBio = bio.toLowerCase();
    if (lowerBio.includes('nhuộm')) return 'Chuyên gia nhuộm';
    if (lowerBio.includes('barber')) return 'Barber';
    if (lowerBio.includes('stylist của năm') || experienceYears >= 8) return 'Stylist cao cấp';
    if (lowerBio.includes('uốn')) return 'Chuyên gia uốn';
    return 'Stylist';
  }

  /**
   * Lấy danh sách nhân viên có hỗ trợ tìm kiếm, lọc theo kiểu tóc / dịch vụ và phân trang
   */
  async findAll(query: GetStaffsQueryDto): Promise<PaginatedStaffsResponse> {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(query.limit) || 10));
    const skip = (page - 1) * limit;

    const queryBuilder = this.staffRepository
      .createQueryBuilder('staff')
      .leftJoinAndSelect('staff.user', 'user')
      .leftJoinAndSelect('staff.staffSkills', 'staffSkills')
      .leftJoinAndSelect('staffSkills.hairStyle', 'hairStyle')
      .leftJoinAndSelect('staffSkills.service', 'service')
      .leftJoinAndSelect('staff.reviews', 'reviews')
      .leftJoinAndSelect('staff.appointments', 'appointments')
      .where('staff.isActive = :isActive', { isActive: 1 });

    // Lọc theo kiểu tóc chuyên môn (dùng cho bước chọn nhân viên khi đặt lịch)
    if (query.hairStyleId && query.hairStyleId.trim() !== '') {
      queryBuilder.andWhere(
        'EXISTS (SELECT 1 FROM staff_skills sk WHERE sk.staffId = staff.id AND sk.hairStyleId = :hairStyleId)',
        { hairStyleId: query.hairStyleId.trim() },
      );
    }

    // Lọc theo dịch vụ chuyên môn (dùng cho bước chọn nhân viên khi đặt lịch)
    if (query.serviceId && query.serviceId.trim() !== '') {
      queryBuilder.andWhere(
        'EXISTS (SELECT 1 FROM staff_skills sk WHERE sk.staffId = staff.id AND sk.serviceId = :serviceId)',
        { serviceId: query.serviceId.trim() },
      );
    }

    // Tìm kiếm theo tên nhân viên hoặc tiểu sử
    if (query.search && query.search.trim() !== '') {
      const searchTerm = `%${query.search.trim()}%`;
      queryBuilder.andWhere(
        '(user.fullName LIKE :search OR staff.bio LIKE :search)',
        { search: searchTerm },
      );
    }

    queryBuilder
      .orderBy('staff.ratingAvg', 'DESC')
      .addOrderBy('staff.id', 'ASC')
      .skip(skip)
      .take(limit);

    try {
      const [staffs, total] = await queryBuilder.getManyAndCount();
      const totalPages = Math.max(1, Math.ceil(total / limit));

      const data: StaffListItem[] = staffs.map((staff) => {
        const hairStylesMap = new Map<string, string>();
        const servicesMap = new Map<string, string>();

        (staff.staffSkills || []).forEach((sk) => {
          if (sk.hairStyle) {
            hairStylesMap.set(sk.hairStyle.id, sk.hairStyle.name);
          }
          if (sk.service) {
            servicesMap.set(sk.service.id, sk.service.name);
          }
        });

        // Tính điểm đánh giá trung bình thực tế nếu có reviews
        const reviewsCount = (staff.reviews || []).length;
        let ratingAvg = Number(staff.ratingAvg) || 5.0;
        if (reviewsCount > 0) {
          const sum = staff.reviews.reduce((acc, r) => acc + (r.rating || 0), 0);
          ratingAvg = Math.round((sum / reviewsCount) * 10) / 10;
        }

        const appointmentCount = (staff.appointments || []).length;

        return {
          id: staff.id,
          userId: staff.userId,
          fullName: staff.user?.fullName || 'Chuyên viên Salon',
          avatarUrl: staff.user?.avatarUrl || null,
          title: this.deriveStaffTitle(staff.bio, staff.experienceYears),
          bio: staff.bio,
          experienceYears: staff.experienceYears,
          ratingAvg,
          reviewCount: reviewsCount,
          appointmentCount,
          specializedHairStyles: Array.from(hairStylesMap.entries()).map(([id, name]) => ({
            id,
            name,
          })),
          specializedServices: Array.from(servicesMap.entries()).map(([id, name]) => ({
            id,
            name,
          })),
        };
      });

      return {
        data,
        total,
        page,
        limit,
        totalPages,
      };
    } catch (error) {
      this.logger.error('Lỗi khi truy vấn danh sách nhân viên từ CSDL MySQL', error);
      throw error;
    }
  }

  /**
   * Lấy chi tiết thông tin một nhân viên kèm danh sách kiểu tóc chuyên môn và đánh giá
   */
  async findOne(id: string): Promise<StaffDetailResponse> {
    try {
      const staff = await this.staffRepository.findOne({
        where: { id },
        relations: [
          'user',
          'staffSkills',
          'staffSkills.hairStyle',
          'staffSkills.service',
          'reviews',
          'reviews.customer',
          'reviews.customer.user',
          'appointments',
        ],
      });

      if (!staff) {
        throw new NotFoundException(`Nhân viên với ID ${id} không tồn tại.`);
      }

      // Trích xuất danh sách kiểu tóc duy nhất mà nhân viên có chuyên môn
      const hairStylesMap = new Map<string, any>();
      const servicesMap = new Map<string, any>();

      (staff.staffSkills || []).forEach((sk) => {
        if (sk.hairStyle) {
          hairStylesMap.set(sk.hairStyle.id, {
            id: sk.hairStyle.id,
            name: sk.hairStyle.name,
            genderCategory: sk.hairStyle.genderCategory,
            description: sk.hairStyle.description,
            imageUrl: sk.hairStyle.imageUrl,
          });
        }
        if (sk.service) {
          servicesMap.set(sk.service.id, {
            id: sk.service.id,
            name: sk.service.name,
            category: sk.service.category,
            price: sk.service.price,
            durationMinutes: sk.service.durationMinutes,
          });
        }
      });

      // Tính toán điểm đánh giá trung bình
      const reviews = staff.reviews || [];
      const reviewCount = reviews.length;
      let ratingAvg = Number(staff.ratingAvg) || 5.0;
      if (reviewCount > 0) {
        const sum = reviews.reduce((acc, r) => acc + (r.rating || 0), 0);
        ratingAvg = Math.round((sum / reviewCount) * 10) / 10;
      }

      // Lấy các đánh giá gần nhất
      const recentReviews = reviews
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .slice(0, 10)
        .map((rev) => ({
          id: rev.id,
          customerName: rev.customer?.user?.fullName || 'Khách hàng ẩn danh',
          customerAvatar: rev.customer?.user?.avatarUrl || null,
          rating: rev.rating,
          comment: rev.comment,
          createdAt: rev.createdAt,
        }));

      return {
        id: staff.id,
        userId: staff.userId,
        fullName: staff.user?.fullName || 'Chuyên viên Salon',
        email: staff.user?.email || '',
        phoneNumber: staff.user?.phoneNumber || '',
        avatarUrl: staff.user?.avatarUrl || null,
        title: this.deriveStaffTitle(staff.bio, staff.experienceYears),
        bio: staff.bio,
        experienceYears: staff.experienceYears,
        ratingAvg,
        reviewCount,
        appointmentCount: (staff.appointments || []).length,
        hairStyles: Array.from(hairStylesMap.values()),
        services: Array.from(servicesMap.values()),
        recentReviews,
      };
    } catch (error) {
      if (error instanceof NotFoundException) {
        throw error;
      }
      this.logger.error(`Lỗi khi truy vấn chi tiết nhân viên ID ${id}`, error);
      throw error;
    }
  }

  /**
   * API chuyên biệt lọc nhanh nhân viên theo kiểu tóc hoặc dịch vụ (cho Modal / Bước đặt lịch)
   */
  async filterForBooking(hairStyleId?: string, serviceId?: string) {
    try {
      const queryBuilder = this.staffRepository
        .createQueryBuilder('staff')
        .leftJoinAndSelect('staff.user', 'user')
        .leftJoinAndSelect('staff.staffSkills', 'staffSkills')
        .leftJoinAndSelect('staffSkills.hairStyle', 'hairStyle')
        .leftJoinAndSelect('staffSkills.service', 'service')
        .where('staff.isActive = :isActive', { isActive: 1 });

      if (hairStyleId) {
        queryBuilder.andWhere(
          'EXISTS (SELECT 1 FROM staff_skills sk WHERE sk.staffId = staff.id AND sk.hairStyleId = :hairStyleId)',
          { hairStyleId },
        );
      }

      if (serviceId) {
        queryBuilder.andWhere(
          'EXISTS (SELECT 1 FROM staff_skills sk WHERE sk.staffId = staff.id AND sk.serviceId = :serviceId)',
          { serviceId },
        );
      }

      const staffs = await queryBuilder
        .orderBy('staff.ratingAvg', 'DESC')
        .take(20)
        .getMany();

      return staffs.map((staff) => ({
        id: staff.id,
        fullName: staff.user?.fullName || 'Chuyên viên Salon',
        avatarUrl: staff.user?.avatarUrl || null,
        title: this.deriveStaffTitle(staff.bio, staff.experienceYears),
        experienceYears: staff.experienceYears,
        ratingAvg: Number(staff.ratingAvg) || 5.0,
      }));
    } catch (error) {
      this.logger.error('Lỗi khi lọc nhân viên cho bước đặt lịch', error);
      throw error;
    }
  }
}

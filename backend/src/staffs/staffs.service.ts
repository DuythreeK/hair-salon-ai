import { Injectable, NotFoundException, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { Staff } from './entities/staff.entity';
import { User } from '../users/entities/user.entity';
import { StaffSkill } from '../staff-skills/entities/staff-skill.entity';
import { Service } from '../services/entities/service.entity';
import { HairStyle } from '../hair-styles/entities/hair-style.entity';
import { Appointment } from '../appointments/entities/appointment.entity';
import { WorkSchedule } from '../work-schedules/entities/work-schedule.entity';
import { Review } from '../reviews/entities/review.entity';
import { AppointmentStatus } from '../common/enums/appointment-status.enum';
import { WorkScheduleStatus } from '../common/enums/work-schedule-status.enum';

export interface RecommendStaffOptions {
  serviceIds?: string[];
  serviceNames?: string[];
  hairStyleId?: string;
  date?: string;
}

export interface StaffSpecializedHairStyle {
  id: string;
  name: string;
  imageUrl: string | null;
  description: string | null;
  genderCategory: string | null;
  priceFrom: number | null;
  ratingAvg: number | null;
}

export interface StaffSpecializedService {
  id: string;
  name: string;
  category: string | null;
  price: number;
  durationMinutes: number;
}

export interface StaffRecentReview {
  id: string;
  customerName: string;
  rating: number;
  comment: string;
  createdAt: Date | string;
}

export interface StaffProfileItem {
  id: string;
  userId: string;
  fullName: string;
  email: string;
  phoneNumber: string;
  roleTitle: string;
  bio: string;
  experienceYears: number;
  ratingAvg: number;
  reviewCount: number;
  appointmentCount: number;
  isActive: number;
  avatarUrl: string | null;
  specialties: string[];
  specializedHairStyles: StaffSpecializedHairStyle[];
  hairStyles: StaffSpecializedHairStyle[];
  specializedServices: StaffSpecializedService[];
  recentReviews: StaffRecentReview[];
  skillServiceIds: string[];
  skillHairStyleIds: string[];
  // Kết quả thuật toán đánh giá chuyên môn & lịch trống
  isSpecialtyMatched: boolean;
  matchedServices: string[];
  unmatchedServices: string[];
  specialtyScore: number;
  specialtyStatusText: string;
  hasAvailableSlotToday: boolean;
  availableSlotsCount: number;
  nextAvailableSlot: string | null;
  availabilityScore: number;
  availabilityStatusText: string;
  ratingScore: number;
  experienceScore: number;
  matchPercentage: number;
}

const STANDARD_TIME_SLOTS = [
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

const SALON_OPEN_MINUTES = 8 * 60; // 08:00
const SALON_CLOSE_MINUTES = 22 * 60; // 22:00

@Injectable()
export class StaffsService implements OnModuleInit {
  constructor(
    @InjectRepository(Staff)
    private readonly staffRepository: Repository<Staff>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @InjectRepository(StaffSkill)
    private readonly staffSkillRepository: Repository<StaffSkill>,
    @InjectRepository(Service)
    private readonly serviceRepository: Repository<Service>,
    @InjectRepository(HairStyle)
    private readonly hairStyleRepository: Repository<HairStyle>,
    @InjectRepository(Appointment)
    private readonly appointmentRepository: Repository<Appointment>,
    @InjectRepository(WorkSchedule)
    private readonly workScheduleRepository: Repository<WorkSchedule>,
    @InjectRepository(Review)
    private readonly reviewRepository: Repository<Review>,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.ensureInitialStaffSkills();
  }

  /**
   * Giữ phương thức no-op để tương thích ngược, không tự động chèn nhân viên mẫu
   */
  async ensureDefaultStaffs(): Promise<void> {
    return;
  }

  /**
   * Nếu bảng staff_skills trong MySQL đang trống, tự động liên kết kỹ năng thực tế
   * giữa các nhân viên hiện có trong bảng staffs với bảng services và hair_styles
   * dựa trên mô tả chuyên môn (bio) của từng nhân viên.
   */
  async ensureInitialStaffSkills(): Promise<void> {
    try {
      const skillCount = await this.staffSkillRepository.count();
      if (skillCount > 0) {
        return;
      }

      const staffs = await this.staffRepository.find({ where: { isActive: 1 } });
      const services = await this.serviceRepository.find({ where: { isAvailable: 1 } });
      const hairStyles = await this.hairStyleRepository.find();

      if (staffs.length === 0 || services.length === 0) {
        return;
      }

      const skillsToInsert: Partial<StaffSkill>[] = [];

      for (const staff of staffs) {
        const bioLower = (staff.bio || '').toLowerCase();
        const isCurlDyeSpecialist =
          bioLower.includes('uốn') ||
          bioLower.includes('nhuộm') ||
          bioLower.includes('phục hồi') ||
          bioLower.includes('duỗi') ||
          bioLower.includes('màu');

        for (const svc of services) {
          const cat = (svc.category || '').toLowerCase();
          const nameLower = svc.name.toLowerCase();

          let shouldAssign = false;
          if (isCurlDyeSpecialist) {
            // Chuyên gia uốn nhuộm: nhận Uốn - Duỗi, Nhuộm, Phục hồi, và Cắt tóc nữ
            shouldAssign =
              cat === 'curl-straighten' ||
              cat === 'dye' ||
              cat === 'treatment' ||
              nameLower.includes('uốn') ||
              nameLower.includes('nhuộm') ||
              nameLower.includes('duỗi') ||
              nameLower.includes('phục hồi') ||
              nameLower.includes('cắt tóc nữ');
          } else {
            // Stylist tạo kiểu / cắt: nhận Cắt nam/nữ, Gội đầu, Tạo kiểu
            shouldAssign =
              cat === 'cut' ||
              cat === 'shampoo' ||
              cat === 'styling' ||
              nameLower.includes('cắt') ||
              nameLower.includes('gội') ||
              nameLower.includes('tạo kiểu');
          }

          if (shouldAssign) {
            skillsToInsert.push({
              staffId: staff.id,
              serviceId: svc.id,
              hairStyleId: null,
            });
          }
        }

        for (const hs of hairStyles) {
          const hsName = hs.name.toLowerCase();
          const isCurlStyle = hsName.includes('xoăn') || hsName.includes('mullet');
          if ((isCurlDyeSpecialist && isCurlStyle) || (!isCurlDyeSpecialist && !isCurlStyle)) {
            skillsToInsert.push({
              staffId: staff.id,
              serviceId: null,
              hairStyleId: hs.id,
            });
          }
        }
      }

      if (skillsToInsert.length > 0) {
        await this.staffSkillRepository.save(
          skillsToInsert.map((item) => this.staffSkillRepository.create(item)),
        );
      }
    } catch {
      // Ignore if running in mock test environment
    }
  }

  private timeToMinutes(timeStr: string): number {
    const parts = (timeStr || '00:00').trim().split(':').map(Number);
    return (parts[0] || 0) * 60 + (parts[1] || 0);
  }

  private isOverlapping(
    startA: number,
    endA: number,
    startB: number,
    endB: number,
  ): boolean {
    return startA < endB && endA > startB;
  }

  private getCurrentVietnamDateTime(): {
    todayStr: string;
    tomorrowStr: string;
    nowMinutes: number;
  } {
    const now = new Date();
    const utcMs = now.getTime() + now.getTimezoneOffset() * 60000;
    const vnDate = new Date(utcMs + 7 * 3600000);
    const year = vnDate.getFullYear();
    const month = String(vnDate.getMonth() + 1).padStart(2, '0');
    const day = String(vnDate.getDate()).padStart(2, '0');
    const todayStr = `${year}-${month}-${day}`;

    const tmr = new Date(vnDate.getTime() + 24 * 3600000);
    const tomorrowStr = `${tmr.getFullYear()}-${String(tmr.getMonth() + 1).padStart(2, '0')}-${String(tmr.getDate()).padStart(2, '0')}`;

    const nowMinutes = vnDate.getHours() * 60 + vnDate.getMinutes();
    return { todayStr, tomorrowStr, nowMinutes };
  }

  /**
   * Thuật toán lấy danh sách nhân viên kèm đánh giá:
   * 1. Chuyên môn phù hợp (đối chiếu bảng staff_skills với các dịch vụ khách chọn)
   * 2. Còn trống lịch hôm nay (đối chiếu bảng work_schedules + appointments theo thời lượng dịch vụ)
   * 3. Điểm đánh giá thực tế (từ bảng reviews + staffs.ratingAvg)
   * 4. Kinh nghiệm làm việc (staffs.experienceYears)
   */
  async findAll(
    optionsOrServiceNames?: RecommendStaffOptions | string[],
  ): Promise<StaffProfileItem[]> {
    await this.ensureInitialStaffSkills();

    const options: RecommendStaffOptions = Array.isArray(optionsOrServiceNames)
      ? { serviceNames: optionsOrServiceNames }
      : optionsOrServiceNames || {};

    const staffs = await this.staffRepository.find({
      where: { isActive: 1 },
      relations: [
        'user',
        'staffSkills',
        'staffSkills.service',
        'staffSkills.hairStyle',
      ],
      order: { id: 'ASC' },
    });

    if (staffs.length === 0) {
      return [];
    }

    // 1. Xác định các dịch vụ mà khách đang chọn để đánh giá chuyên môn & tổng thời lượng
    let selectedServices: Service[] = [];
    const cleanServiceIds = (options.serviceIds || [])
      .map((id) => String(id).trim())
      .filter((id) => /^\d+$/.test(id));

    if (cleanServiceIds.length > 0 && this.serviceRepository?.find) {
      selectedServices = await this.serviceRepository.find({
        where: { id: In(cleanServiceIds) },
      });
    } else if (
      options.serviceNames &&
      options.serviceNames.length > 0 &&
      this.serviceRepository?.find
    ) {
      const allServices = await this.serviceRepository.find({
        where: { isAvailable: 1 },
      });
      selectedServices = allServices.filter((s) =>
        options.serviceNames!.some(
          (reqName) =>
            s.name.toLowerCase().includes(reqName.toLowerCase()) ||
            reqName.toLowerCase().includes(s.name.toLowerCase()),
        ),
      );
    }

    const totalDurationMinutes =
      selectedServices.reduce(
        (sum, s) => sum + Number(s.durationMinutes || 45),
        0,
      ) || 45;

    // 2. Xác định ngày kiểm tra lịch trống (ưu tiên kiểm tra hôm nay; nếu đã hết ca hôm nay thì kiểm tra ngày mai/ngày chọn)
    const { todayStr, tomorrowStr, nowMinutes } =
      this.getCurrentVietnamDateTime();
    const lastSlotMinutes = this.timeToMinutes(
      STANDARD_TIME_SLOTS[STANDARD_TIME_SLOTS.length - 1],
    );
    const isTodayPastWorkHours = nowMinutes >= lastSlotMinutes;
    const checkDate = options.date
      ? options.date
      : isTodayPastWorkHours
        ? tomorrowStr
        : todayStr;
    const isCheckingToday = checkDate === todayStr;

    const staffIds = staffs.map((s) => String(s.id));

    // 3. Truy vấn lịch hẹn (PENDING, CONFIRMED) và lịch làm việc (work_schedules) trong ngày kiểm tra
    const existingAppointments =
      this.appointmentRepository?.find
        ? await this.appointmentRepository.find({
            where: {
              appointmentDate: checkDate,
              staffId: In(staffIds),
              status: In([
                AppointmentStatus.PENDING,
                AppointmentStatus.CONFIRMED,
              ]),
            },
          })
        : [];

    const workSchedules =
      this.workScheduleRepository?.find
        ? await this.workScheduleRepository.find({
            where: {
              workDate: checkDate,
              staffId: In(staffIds),
            },
          })
        : [];

    // 4. Truy vấn đánh giá từ bảng reviews để tính điểm trung bình thực tế & lấy danh sách đánh giá gần đây
    const allReviews =
      this.reviewRepository?.find
        ? await this.reviewRepository.find({
            where: { staffId: In(staffIds) },
            relations: ['customer', 'customer.user'],
            order: { createdAt: 'DESC' },
          })
        : [];

    // 4b. Đếm tổng số lịch hẹn thực tế của từng nhân viên
    const appointmentCountMap = new Map<string, number>();
    if (this.appointmentRepository?.createQueryBuilder) {
      try {
        const countRows: Array<{ staffId: string; cnt: string }> =
          await this.appointmentRepository
            .createQueryBuilder('appt')
            .select('appt.staffId', 'staffId')
            .addSelect('COUNT(appt.id)', 'cnt')
            .where('appt.staffId IN (:...staffIds)', { staffIds })
            .andWhere('appt.status != :cancelled', {
              cancelled: AppointmentStatus.CANCELLED,
            })
            .groupBy('appt.staffId')
            .getRawMany();

        for (const row of countRows) {
          appointmentCountMap.set(String(row.staffId), Number(row.cnt || 0));
        }
      } catch {
        // Ignore in mock unit test environment
      }
    }

    const evaluated = staffs.map((staff) =>
      this.evaluateStaffProfile({
        staff,
        selectedServices,
        hairStyleId: options.hairStyleId,
        totalDurationMinutes,
        checkDate,
        isCheckingToday,
        nowMinutes,
        existingAppointments: existingAppointments.filter(
          (a) => String(a.staffId) === String(staff.id),
        ),
        staffSchedules: workSchedules.filter(
          (ws) => String(ws.staffId) === String(staff.id),
        ),
        staffReviews: allReviews.filter(
          (r) => String(r.staffId) === String(staff.id),
        ),
        appointmentCount: appointmentCountMap.get(String(staff.id)) ?? 0,
      }),
    );

    // 5. Sắp xếp nhân viên theo kết quả thuật toán:
    // Ưu tiên: Chuyên môn phù hợp -> Còn lịch trống -> Tổng điểm matchPercentage cao nhất
    return evaluated.sort((a, b) => {
      if (a.isSpecialtyMatched !== b.isSpecialtyMatched) {
        return a.isSpecialtyMatched ? -1 : 1;
      }
      if (a.hasAvailableSlotToday !== b.hasAvailableSlotToday) {
        return a.hasAvailableSlotToday ? -1 : 1;
      }
      return b.matchPercentage - a.matchPercentage;
    });
  }

  /**
   * Danh sách nhân viên rút gọn (chỉ id + fullName) cho bộ lọc nhanh,
   * không chạy thuật toán chấm điểm chuyên môn/lịch trống.
   */
  async getSimpleOptions(): Promise<Array<{ id: string; fullName: string }>> {
    const rows = await this.staffRepository
      .createQueryBuilder('staff')
      .leftJoin('staff.user', 'user')
      .select(['staff.id', 'user.fullName'])
      .where('staff.isActive = :active', { active: 1 })
      .orderBy('staff.id', 'ASC')
      .getMany();

    return rows.map((s) => ({
      id: String(s.id),
      fullName: s.user?.fullName || `Nhân viên #${s.id}`,
    }));
  }

  async findOne(id: string): Promise<StaffProfileItem> {
    const all = await this.findAll();
    const found = all.find((s) => String(s.id) === String(id));
    if (!found) {
      throw new NotFoundException(`Nhân viên với ID "${id}" không tồn tại.`);
    }
    return found;
  }

  /**
   * Lấy báo cáo hiệu suất, KPI tuần này, trạng thái ca làm việc và đánh giá thực tế từ DB cho nhân viên
   */
  async getDashboard(id: string) {
    const staff = await this.staffRepository.findOne({
      where: { id },
      relations: ['user'],
    });
    if (!staff) {
      throw new NotFoundException(`Nhân viên với ID "${id}" không tồn tại.`);
    }

    const { todayStr } = this.getCurrentVietnamDateTime();
    const todayDate = new Date(`${todayStr}T00:00:00Z`);
    const weekAgoDate = new Date(todayDate.getTime() - 6 * 24 * 3600 * 1000);
    const weekAgoStr = `${weekAgoDate.getUTCFullYear()}-${String(weekAgoDate.getUTCMonth() + 1).padStart(2, '0')}-${String(weekAgoDate.getUTCDate()).padStart(2, '0')}`;

    const [appointments, reviews] = await Promise.all([
      this.appointmentRepository.find({
        where: { staffId: String(staff.id) },
        order: { appointmentDate: 'DESC', startTime: 'DESC' },
      }),
      this.reviewRepository.find({
        where: { staffId: String(staff.id) },
        relations: ['customer', 'customer.user', 'appointment'],
        order: { createdAt: 'DESC' },
      }),
    ]);

    const weeklyAppointments = appointments.filter((a) => {
      const d = String(a.appointmentDate || '').slice(0, 10);
      return d >= weekAgoStr && d <= todayStr;
    });

    const nonCancelledWeekly = weeklyAppointments.filter(
      (a) => a.status !== AppointmentStatus.CANCELLED,
    );
    const completedWeekly = weeklyAppointments.filter(
      (a) => a.status === AppointmentStatus.COMPLETED,
    );

    const weeklyRevenue = nonCancelledWeekly.reduce(
      (sum, a) => sum + Number((a as any).totalPrice || 0),
      0,
    );

    const completionRate =
      nonCancelledWeekly.length > 0
        ? Math.round((completedWeekly.length / nonCancelledWeekly.length) * 100)
        : 0;

    const reviewCount = reviews.length;
    const ratingAvg =
      reviewCount > 0
        ? Math.round(
            (reviews.reduce(
              (sum, r) => sum + Number(r.staffRating ?? r.rating ?? 5),
              0,
            ) /
              reviewCount) *
              10,
          ) / 10
        : Number(staff.ratingAvg ?? 0);

    const satisfiedCount = reviews.filter(
      (r) => Number(r.staffRating ?? r.rating ?? 5) >= 4,
    ).length;
    const lowRatingCount = reviews.filter(
      (r) => Number(r.staffRating ?? r.rating ?? 5) <= 2,
    ).length;
    const satisfactionRate =
      reviewCount > 0 ? Math.round((satisfiedCount / reviewCount) * 100) : 0;

    return {
      staffId: String(staff.id),
      fullName: staff.user?.fullName || `Nhân viên #${staff.id}`,
      avatarUrl: staff.user?.avatarUrl || null,
      bio: staff.bio || '',
      experienceYears: Number(staff.experienceYears ?? 0),
      isActive: Number(staff.isActive ?? 1) === 1,
      ratingAvg,
      reviewCount,
      weeklyAppointmentsCount: nonCancelledWeekly.length,
      weeklyCompletedCount: completedWeekly.length,
      completionRate,
      weeklyRevenue,
      satisfactionRate,
      lowRatingCount,
      totalAppointmentsCount: appointments.filter(
        (a) => a.status !== AppointmentStatus.CANCELLED,
      ).length,
      reviews: reviews.map((r) => ({
        id: String(r.id),
        appointmentId: String(r.appointmentId || ''),
        customerId: String(r.customerId || ''),
        customerName: r.customer?.user?.fullName || 'Khách hàng',
        staffId: String(r.staffId || staff.id),
        staffName: staff.user?.fullName || `Nhân viên #${staff.id}`,
        serviceId: '',
        serviceName: 'Dịch vụ tại salon',
        serviceRating: Number(r.rating ?? 5),
        staffRating: Number(r.staffRating ?? r.rating ?? 5),
        rating: Number(r.staffRating ?? r.rating ?? 5),
        tags: Array.isArray((r as any).tags) ? (r as any).tags : [],
        comment: r.comment || '',
        createdAt: r.createdAt
          ? (() => {
              const vn = new Date(new Date(r.createdAt).getTime() + 7 * 3600000);
              const pad = (n: number) => String(n).padStart(2, '0');
              return `${vn.getUTCFullYear()}-${pad(vn.getUTCMonth() + 1)}-${pad(
                vn.getUTCDate(),
              )}`;
            })()
          : '',
      })),
    };
  }

  /**
   * Cập nhật trạng thái ca làm việc (staffs.isActive) vào MySQL
   */
  async updateWorkStatus(id: string, isActive: boolean) {
    const staff = await this.staffRepository.findOne({ where: { id } });
    if (!staff) {
      throw new NotFoundException(`Nhân viên với ID "${id}" không tồn tại.`);
    }
    staff.isActive = isActive ? 1 : 0;
    await this.staffRepository.save(staff);
    return {
      staffId: String(staff.id),
      isActive: staff.isActive === 1,
    };
  }

  /**
   * Thuật toán chấm điểm chi tiết cho từng nhân viên
   */
  private evaluateStaffProfile(params: {
    staff: Staff;
    selectedServices: Service[];
    hairStyleId?: string;
    totalDurationMinutes: number;
    checkDate: string;
    isCheckingToday: boolean;
    nowMinutes: number;
    existingAppointments: Appointment[];
    staffSchedules: WorkSchedule[];
    staffReviews: Review[];
    appointmentCount?: number;
  }): StaffProfileItem {
    const {
      staff,
      selectedServices,
      hairStyleId,
      totalDurationMinutes,
      checkDate,
      isCheckingToday,
      nowMinutes,
      existingAppointments,
      staffSchedules,
      staffReviews,
      appointmentCount = 0,
    } = params;

    const fullName = staff.user?.fullName || `Nhân viên #${staff.id}`;

    // --- A. Tập hợp kỹ năng chuyên môn của nhân viên từ bảng staff_skills ---
    const skillServiceIds = new Set<string>();
    const skillServiceNames: string[] = [];
    const skillHairStyleIds = new Set<string>();
    const skillHairStyleNames: string[] = [];
    const specializedHairStylesMap = new Map<string, StaffSpecializedHairStyle>();
    const specializedServicesMap = new Map<string, StaffSpecializedService>();

    if (staff.staffSkills?.length) {
      for (const sk of staff.staffSkills) {
        if (sk.serviceId) {
          skillServiceIds.add(String(sk.serviceId));
        }
        if (sk.service) {
          skillServiceNames.push(sk.service.name);
          if (!specializedServicesMap.has(String(sk.service.id))) {
            specializedServicesMap.set(String(sk.service.id), {
              id: String(sk.service.id),
              name: sk.service.name,
              category: sk.service.category ?? null,
              price: Number(sk.service.price ?? 0),
              durationMinutes: Number(sk.service.durationMinutes ?? 45),
            });
          }
        }
        if (sk.hairStyleId) {
          skillHairStyleIds.add(String(sk.hairStyleId));
        }
        if (sk.hairStyle) {
          skillHairStyleNames.push(sk.hairStyle.name);
          if (!specializedHairStylesMap.has(String(sk.hairStyle.id))) {
            specializedHairStylesMap.set(String(sk.hairStyle.id), {
              id: String(sk.hairStyle.id),
              name: sk.hairStyle.name,
              imageUrl: sk.hairStyle.imageUrl ?? null,
              description: sk.hairStyle.description ?? null,
              genderCategory: sk.hairStyle.genderCategory ?? null,
              priceFrom: null,
              ratingAvg: null,
            });
          }
        }
      }
    }

    const specializedHairStyles = Array.from(specializedHairStylesMap.values());
    const specializedServices = Array.from(specializedServicesMap.values());

    const specialties = Array.from(
      new Set([...skillServiceNames, ...skillHairStyleNames]),
    );

    // --- B. Đánh giá Tiêu chí 1: Chuyên môn phù hợp (Trọng số 45 điểm) ---
    const matchedServices: string[] = [];
    const unmatchedServices: string[] = [];

    if (selectedServices.length > 0) {
      for (const svc of selectedServices) {
        const hasDirectSkill = skillServiceIds.has(String(svc.id));
        const hasNameSkill = skillServiceNames.some(
          (sn) => sn.toLowerCase() === svc.name.toLowerCase(),
        );
        // Fallback so khớp từ khóa trong bio nếu nhân viên chưa gán staff_skills
        const bioLower = (staff.bio || '').toLowerCase();
        const svcNameLower = svc.name.toLowerCase();
        const hasBioKeyword =
          skillServiceIds.size === 0 &&
          ((svcNameLower.includes('uốn') && bioLower.includes('uốn')) ||
            (svcNameLower.includes('nhuộm') && bioLower.includes('nhuộm')) ||
            (svcNameLower.includes('cắt') && bioLower.includes('stylist')));

        if (hasDirectSkill || hasNameSkill || hasBioKeyword) {
          matchedServices.push(svc.name);
        } else {
          unmatchedServices.push(svc.name);
        }
      }
    }

    let skillRatio = 1;
    if (selectedServices.length > 0) {
      skillRatio = matchedServices.length / selectedServices.length;
    }

    if (hairStyleId && skillHairStyleIds.size > 0) {
      if (skillHairStyleIds.has(String(hairStyleId))) {
        skillRatio = Math.min(1, skillRatio + 0.15);
      }
    }

    const isSpecialtyMatched =
      selectedServices.length === 0 ? true : matchedServices.length > 0 && skillRatio >= 0.5;
    const specialtyScore = Math.round(skillRatio * 45);

    let specialtyStatusText = '';
    if (selectedServices.length === 0) {
      specialtyStatusText =
        specialties.length > 0
          ? `✓ Chuyên môn: ${specialties.slice(0, 3).join(', ')}`
          : `✓ Chuyên môn phù hợp`;
    } else if (matchedServices.length === selectedServices.length) {
      specialtyStatusText = `✓ Chuyên môn phù hợp (${matchedServices.join(', ')})`;
    } else if (matchedServices.length > 0) {
      specialtyStatusText = `✓ Phù hợp ${matchedServices.length}/${selectedServices.length} dịch vụ (${matchedServices.join(', ')})`;
    } else {
      const mainSpecs =
        skillServiceNames.length > 0
          ? skillServiceNames.slice(0, 2).join(', ')
          : staff.bio || 'Khác';
      specialtyStatusText = `⚠ Trái chuyên môn (Chuyên: ${mainSpecs})`;
    }

    // --- C. Đánh giá Tiêu chí 2: Còn trống lịch hôm nay / ngày chọn (Trọng số 25 điểm) ---
    const isOffAllDay =
      staffSchedules.length > 0 &&
      staffSchedules.every((ws) => ws.status === WorkScheduleStatus.OFF);

    const availableSlots: string[] = [];
    let totalCandidateSlots = 0;

    if (!isOffAllDay) {
      for (const slotTime of STANDARD_TIME_SLOTS) {
        const startMins = this.timeToMinutes(slotTime);
        const endMins = startMins + totalDurationMinutes;

        if (startMins < SALON_OPEN_MINUTES || endMins > SALON_CLOSE_MINUTES) {
          continue;
        }
        if (isCheckingToday && startMins <= nowMinutes) {
          continue;
        }

        totalCandidateSlots++;

        // Kiểm tra lịch bận trong work_schedules
        const hasBusySchedule = staffSchedules.some(
          (ws) =>
            ws.status === WorkScheduleStatus.BUSY &&
            this.isOverlapping(
              startMins,
              endMins,
              this.timeToMinutes(ws.startTime),
              this.timeToMinutes(ws.endTime),
            ),
        );
        if (hasBusySchedule) continue;

        const availableShifts = staffSchedules.filter(
          (ws) => ws.status === WorkScheduleStatus.AVAILABLE,
        );
        if (availableShifts.length > 0) {
          const fitsShift = availableShifts.some(
            (ws) =>
              startMins >= this.timeToMinutes(ws.startTime) &&
              endMins <= this.timeToMinutes(ws.endTime),
          );
          if (!fitsShift) continue;
        }

        // Kiểm tra trùng lịch hẹn trong bảng appointments
        const hasApptConflict = existingAppointments.some((appt) =>
          this.isOverlapping(
            startMins,
            endMins,
            this.timeToMinutes(appt.startTime),
            this.timeToMinutes(appt.endTime),
          ),
        );
        if (!hasApptConflict) {
          availableSlots.push(slotTime);
        }
      }
    }

    const availableSlotsCount = availableSlots.length;
    const nextAvailableSlot = availableSlotsCount > 0 ? availableSlots[0] : null;
    const hasAvailableSlotToday = availableSlotsCount > 0;

    let availabilityScore = 0;
    if (hasAvailableSlotToday && totalCandidateSlots > 0) {
      availabilityScore = Math.min(
        25,
        10 + Math.round((availableSlotsCount / totalCandidateSlots) * 15),
      );
    }

    const [, mPart, dPart] = checkDate.split('-');
    const dayLabel = isCheckingToday ? 'hôm nay' : `ngày ${dPart}/${mPart}`;

    let availabilityStatusText = '';
    if (isOffAllDay) {
      availabilityStatusText = `✕ Nghỉ phép ${dayLabel}`;
    } else if (hasAvailableSlotToday) {
      availabilityStatusText = `✓ Còn ${availableSlotsCount} ca trống ${dayLabel} (gần nhất ${nextAvailableSlot})`;
    } else {
      availabilityStatusText = `✕ Đã kín lịch ${dayLabel}`;
    }

    // --- D. Đánh giá Tiêu chí 3: Điểm đánh giá thực tế từ bảng reviews (Trọng số 20 điểm) ---
    let ratingAvg = Number(staff.ratingAvg ?? 4.8);
    const reviewCount = staffReviews.length;
    if (reviewCount > 0) {
      const sumRating = staffReviews.reduce((acc, r) => acc + Number(r.rating || 5), 0);
      ratingAvg = Math.round((sumRating / reviewCount) * 10) / 10;
    }
    const ratingScore = Math.min(20, Math.round((ratingAvg / 5) * 20));

    // --- E. Đánh giá Tiêu chí 4: Kinh nghiệm làm nghề (Trọng số 10 điểm) ---
    const expYears = Number(staff.experienceYears ?? 0);
    const experienceScore = Math.min(10, Math.round((expYears / 6) * 10));

    // --- F. Tổng điểm Đề xuất (matchPercentage: 15% -> 99%) ---
    const rawTotalScore =
      specialtyScore + availabilityScore + ratingScore + experienceScore;
    const matchPercentage = Math.max(15, Math.min(99, rawTotalScore));

    const roleTitle = staff.bio
      ? `${staff.bio} (${expYears} năm KN)`
      : `Stylist · ${expYears} năm kinh nghiệm`;

    const recentReviews: StaffRecentReview[] = staffReviews
      .slice(0, 5)
      .map((r) => ({
        id: String(r.id),
        customerName: r.customer?.user?.fullName || 'Khách hàng',
        rating: Number(r.staffRating ?? r.rating ?? 5),
        comment: r.comment || '',
        createdAt: r.createdAt,
      }));

    return {
      id: String(staff.id),
      userId: String(staff.userId),
      fullName,
      email: staff.user?.email || '',
      phoneNumber: staff.user?.phoneNumber || '',
      roleTitle,
      bio: staff.bio || '',
      experienceYears: expYears,
      ratingAvg,
      reviewCount,
      appointmentCount,
      isActive: Number(staff.isActive ?? 1),
      avatarUrl: staff.user?.avatarUrl || null,
      specialties:
        specialties.length > 0 ? specialties : [staff.bio || 'Stylist'],
      specializedHairStyles,
      hairStyles: specializedHairStyles,
      specializedServices,
      recentReviews,
      skillServiceIds: Array.from(skillServiceIds),
      skillHairStyleIds: Array.from(skillHairStyleIds),
      isSpecialtyMatched,
      matchedServices,
      unmatchedServices,
      specialtyScore,
      specialtyStatusText,
      hasAvailableSlotToday,
      availableSlotsCount,
      nextAvailableSlot,
      availabilityScore,
      availabilityStatusText,
      ratingScore,
      experienceScore,
      matchPercentage,
    };
  }
}

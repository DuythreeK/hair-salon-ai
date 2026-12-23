import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { User } from '../users/entities/user.entity';
import { Customer } from '../customers/entities/customer.entity';
import { Staff } from '../staffs/entities/staff.entity';
import { WorkSchedule } from '../work-schedules/entities/work-schedule.entity';
import { Appointment } from '../appointments/entities/appointment.entity';
import { AppointmentDetail } from '../appointment-details/entities/appointment-detail.entity';
import { Service } from '../services/entities/service.entity';
import { ServicePriceHistory } from '../services/entities/service-price-history.entity';
import { HairStyle } from '../hair-styles/entities/hair-style.entity';
import { StaffSkill } from '../staff-skills/entities/staff-skill.entity';
import { Invoice } from '../invoices/entities/invoice.entity';
import { Payment } from '../payments/entities/payment.entity';
import { Review } from '../reviews/entities/review.entity';
import { AppointmentStatus } from '../common/enums/appointment-status.enum';
import { WorkScheduleStatus } from '../common/enums/work-schedule-status.enum';
import { PaymentStatus } from '../common/enums/payment-status.enum';
import { UserRole } from '../common/enums/user-role.enum';
import { GenderCategory } from '../common/enums/gender-category.enum';

const ALLOWED_STATUS_TRANSITIONS: Record<string, AppointmentStatus[]> = {
  [AppointmentStatus.PENDING]: [
    AppointmentStatus.CONFIRMED,
    AppointmentStatus.CANCELLED,
  ],
  [AppointmentStatus.CONFIRMED]: [
    AppointmentStatus.COMPLETED,
    AppointmentStatus.CANCELLED,
    AppointmentStatus.NO_SHOW,
  ],
  [AppointmentStatus.COMPLETED]: [],
  [AppointmentStatus.CANCELLED]: [],
  [AppointmentStatus.NO_SHOW]: [],
};

@Injectable()
export class AdminService implements OnModuleInit {
  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @InjectRepository(Customer)
    private readonly customerRepository: Repository<Customer>,
    @InjectRepository(Staff)
    private readonly staffRepository: Repository<Staff>,
    @InjectRepository(WorkSchedule)
    private readonly workScheduleRepository: Repository<WorkSchedule>,
    @InjectRepository(Appointment)
    private readonly appointmentRepository: Repository<Appointment>,
    @InjectRepository(AppointmentDetail)
    private readonly appointmentDetailRepository: Repository<AppointmentDetail>,
    @InjectRepository(Service)
    private readonly serviceRepository: Repository<Service>,
    @InjectRepository(ServicePriceHistory)
    private readonly servicePriceHistoryRepository: Repository<ServicePriceHistory>,
    @InjectRepository(HairStyle)
    private readonly hairStyleRepository: Repository<HairStyle>,
    @InjectRepository(StaffSkill)
    private readonly staffSkillRepository: Repository<StaffSkill>,
    @InjectRepository(Invoice)
    private readonly invoiceRepository: Repository<Invoice>,
    @InjectRepository(Payment)
    private readonly paymentRepository: Repository<Payment>,
    @InjectRepository(Review)
    private readonly reviewRepository: Repository<Review>,
  ) {}

  private async ensureColumn(
    table: string,
    column: string,
    definition: string,
  ): Promise<void> {
    const cols: any[] = await this.userRepository.query(
      `SHOW COLUMNS FROM \`${table}\` LIKE "${column}"`,
    );
    if (!cols || cols.length === 0) {
      await this.userRepository.query(
        `ALTER TABLE \`${table}\` ADD COLUMN \`${column}\` ${definition}`,
      );
    }
  }

  async onModuleInit(): Promise<void> {
    try {
      await this.ensureColumn('staffs', 'title', 'VARCHAR(100) NULL');
      await this.ensureColumn('staffs', 'specialty', 'VARCHAR(255) NULL');
      await this.ensureColumn('staffs', 'certificates', 'VARCHAR(500) NULL');
      await this.ensureColumn('hair_styles', 'styleType', 'VARCHAR(80) NULL');
      await this.ensureColumn(
        'hair_styles',
        'lengthCategory',
        'VARCHAR(20) NULL DEFAULT "MEDIUM"',
      );
      await this.ensureColumn('hair_styles', 'relatedServiceIds', 'TEXT NULL');
      await this.ensureColumn(
        'hair_styles',
        'isActive',
        'TINYINT(1) NOT NULL DEFAULT 1',
      );
      await this.ensureColumn(
        'staff_skills',
        'proficiencyLevel',
        'VARCHAR(30) NOT NULL DEFAULT "EXPERT"',
      );
      await this.ensureColumn(
        'reviews',
        'isHidden',
        'TINYINT(1) NOT NULL DEFAULT 0',
      );
      await this.userRepository.query(`
        CREATE TABLE IF NOT EXISTS \`service_price_histories\` (
          \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
          \`serviceId\` BIGINT UNSIGNED NOT NULL,
          \`oldPrice\` DECIMAL(10,2) NOT NULL,
          \`newPrice\` DECIMAL(10,2) NOT NULL,
          \`note\` VARCHAR(255) NULL,
          \`changedAt\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
          PRIMARY KEY (\`id\`),
          INDEX \`IDX_sph_serviceId\` (\`serviceId\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
      `);
    } catch {
      // Ignore in non-MySQL / test environments
    }
  }

  private timeToMinutes(timeStr: string): number {
    const parts = (timeStr || '00:00').trim().split(':').map(Number);
    return (parts[0] || 0) * 60 + (parts[1] || 0);
  }

  private minutesToTime(totalMinutes: number): string {
    const h = Math.floor(totalMinutes / 60);
    const m = totalMinutes % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00`;
  }

  private isOverlapping(
    startA: number,
    endA: number,
    startB: number,
    endB: number,
  ): boolean {
    return startA < endB && endA > startB;
  }

  private getVietnamTodayStr(): string {
    const now = new Date();
    const vn = new Date(
      now.getTime() + now.getTimezoneOffset() * 60000 + 7 * 3600000,
    );
    return `${vn.getFullYear()}-${String(vn.getMonth() + 1).padStart(2, '0')}-${String(vn.getDate()).padStart(2, '0')}`;
  }

  // =========================================================================
  // #26: QUẢN LÝ TÀI KHOẢN & THÔNG TIN KHÁCH HÀNG
  // =========================================================================

  async getCustomers(params: {
    search?: string;
    membershipLevel?: string;
    isActive?: string;
    page?: number;
    limit?: number;
  }) {
    const page = Math.max(1, Number(params.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(params.limit) || 15));

    const customers = await this.customerRepository.find({
      relations: ['user'],
      order: { id: 'DESC' },
    });

    const apptCounts = await this.appointmentRepository
      .createQueryBuilder('a')
      .select('a.customerId', 'customerId')
      .addSelect('COUNT(a.id)', 'cnt')
      .groupBy('a.customerId')
      .getRawMany<{ customerId: string; cnt: string }>();
    const apptCountMap = new Map<string, number>();
    for (const row of apptCounts) {
      apptCountMap.set(String(row.customerId), Number(row.cnt || 0));
    }

    const q = (params.search || '').trim().toLowerCase();
    const filtered = customers.filter((c) => {
      if (!c.user) return false;
      if (
        params.membershipLevel &&
        params.membershipLevel !== 'all' &&
        (c.membershipLevel || '').toUpperCase() !==
          params.membershipLevel.toUpperCase()
      ) {
        return false;
      }
      if (params.isActive === '1' || params.isActive === 'true') {
        if (Number(c.user.isActive ?? 1) !== 1) return false;
      } else if (params.isActive === '0' || params.isActive === 'false') {
        if (Number(c.user.isActive ?? 1) !== 0) return false;
      }
      if (q) {
        const match =
          (c.user.fullName || '').toLowerCase().includes(q) ||
          (c.user.email || '').toLowerCase().includes(q) ||
          (c.user.phoneNumber || '').toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });

    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const paged = filtered.slice((page - 1) * limit, page * limit);

    return {
      data: paged.map((c) => ({
        id: String(c.id),
        userId: String(c.userId),
        fullName: c.user.fullName,
        email: c.user.email,
        phoneNumber: c.user.phoneNumber,
        avatarUrl: c.user.avatarUrl || null,
        membershipLevel: c.membershipLevel || 'NORMAL',
        isActive: Number(c.user.isActive ?? 1) === 1,
        appointmentCount: apptCountMap.get(String(c.id)) ?? 0,
        createdAt: c.user.createdAt,
      })),
      total,
      page,
      limit,
      totalPages,
    };
  }

  async getCustomerDetail(customerId: string) {
    const customer = await this.customerRepository.findOne({
      where: { id: customerId },
      relations: ['user'],
    });
    if (!customer || !customer.user) {
      throw new NotFoundException(
        `Không tìm thấy khách hàng với ID #${customerId}.`,
      );
    }

    const appointments = await this.appointmentRepository.find({
      where: { customerId: String(customer.id) },
      relations: [
        'staff',
        'staff.user',
        'hairStyle',
        'appointmentDetails',
        'appointmentDetails.service',
      ],
      order: { appointmentDate: 'DESC', startTime: 'DESC' },
    });

    return {
      id: String(customer.id),
      userId: String(customer.userId),
      fullName: customer.user.fullName,
      email: customer.user.email,
      phoneNumber: customer.user.phoneNumber,
      avatarUrl: customer.user.avatarUrl || null,
      membershipLevel: customer.membershipLevel || 'NORMAL',
      isActive: Number(customer.user.isActive ?? 1) === 1,
      createdAt: customer.user.createdAt,
      appointments: appointments.map((a) => ({
        id: String(a.id),
        appointmentDate: String(a.appointmentDate).slice(0, 10),
        startTime: String(a.startTime).slice(0, 5),
        endTime: String(a.endTime).slice(0, 5),
        status: a.status,
        totalPrice: Number(a.totalPrice || 0),
        staffName: a.staff?.user?.fullName || `Nhân viên #${a.staffId}`,
        hairStyleName: a.hairStyle?.name || null,
        services: (a.appointmentDetails || []).map((d) => ({
          id: String(d.serviceId),
          name: d.service?.name || `Dịch vụ #${d.serviceId}`,
          price: Number(d.priceAtBooking || 0),
        })),
      })),
    };
  }

  async updateCustomer(
    customerId: string,
    payload: {
      fullName?: string;
      phoneNumber?: string;
      membershipLevel?: string;
    },
  ) {
    const customer = await this.customerRepository.findOne({
      where: { id: customerId },
      relations: ['user'],
    });
    if (!customer || !customer.user) {
      throw new NotFoundException(
        `Không tìm thấy khách hàng với ID #${customerId}.`,
      );
    }

    if (payload.phoneNumber && payload.phoneNumber.trim() !== customer.user.phoneNumber) {
      const exists = await this.userRepository.findOne({
        where: { phoneNumber: payload.phoneNumber.trim() },
      });
      if (exists && String(exists.id) !== String(customer.user.id)) {
        throw new ConflictException('Số điện thoại này đã thuộc về tài khoản khác.');
      }
      customer.user.phoneNumber = payload.phoneNumber.trim();
    }

    if (payload.fullName && payload.fullName.trim()) {
      customer.user.fullName = payload.fullName.trim();
    }

    if (payload.membershipLevel && payload.membershipLevel.trim()) {
      customer.membershipLevel = payload.membershipLevel.trim().toUpperCase();
    }

    await this.userRepository.save(customer.user);
    await this.customerRepository.save(customer);

    return {
      id: String(customer.id),
      userId: String(customer.userId),
      fullName: customer.user.fullName,
      email: customer.user.email,
      phoneNumber: customer.user.phoneNumber,
      membershipLevel: customer.membershipLevel,
      isActive: Number(customer.user.isActive ?? 1) === 1,
    };
  }

  async toggleCustomerLock(customerId: string, isActive: boolean) {
    const customer = await this.customerRepository.findOne({
      where: { id: customerId },
      relations: ['user'],
    });
    if (!customer || !customer.user) {
      throw new NotFoundException(
        `Không tìm thấy khách hàng với ID #${customerId}.`,
      );
    }

    customer.user.isActive = isActive ? 1 : 0;
    await this.userRepository.save(customer.user);

    return {
      id: String(customer.id),
      userId: String(customer.userId),
      isActive: customer.user.isActive === 1,
      message: isActive
        ? 'Đã mở khóa tài khoản khách hàng.'
        : 'Đã khóa tài khoản khách hàng. Khách sẽ không thể đăng nhập.',
    };
  }

  // =========================================================================
  // #32: QUẢN LÝ LỊCH LÀM VIỆC CỦA NHÂN VIÊN
  // =========================================================================

  async getWorkSchedules(params: {
    staffId?: string;
    from?: string;
    to?: string;
  }) {
    const qb = this.workScheduleRepository
      .createQueryBuilder('ws')
      .leftJoinAndSelect('ws.staff', 'staff')
      .leftJoinAndSelect('staff.user', 'user')
      .orderBy('ws.workDate', 'ASC')
      .addOrderBy('ws.startTime', 'ASC');

    if (params.staffId && params.staffId !== 'all') {
      qb.andWhere('ws.staffId = :staffId', { staffId: params.staffId });
    }
    if (params.from) {
      qb.andWhere('ws.workDate >= :from', { from: params.from });
    }
    if (params.to) {
      qb.andWhere('ws.workDate <= :to', { to: params.to });
    }

    const list = await qb.getMany();
    return list.map((ws) => ({
      id: String(ws.id),
      staffId: String(ws.staffId),
      staffName: ws.staff?.user?.fullName || `Nhân viên #${ws.staffId}`,
      workDate: String(ws.workDate).slice(0, 10),
      startTime: String(ws.startTime).slice(0, 5),
      endTime: String(ws.endTime).slice(0, 5),
      status: ws.status,
    }));
  }

  private async assertNoAppointmentConflictForSchedule(params: {
    staffId: string;
    workDate: string;
    startTime: string;
    endTime: string;
    status: WorkScheduleStatus;
  }) {
    const activeAppts = await this.appointmentRepository.find({
      where: {
        staffId: String(params.staffId),
        appointmentDate: params.workDate,
        status: In([AppointmentStatus.PENDING, AppointmentStatus.CONFIRMED]),
      },
    });

    if (activeAppts.length === 0) return;

    const startM = this.timeToMinutes(params.startTime);
    const endM = this.timeToMinutes(params.endTime);

    for (const appt of activeAppts) {
      const aStart = this.timeToMinutes(appt.startTime);
      const aEnd = this.timeToMinutes(appt.endTime);

      if (params.status === WorkScheduleStatus.OFF) {
        throw new ConflictException(
          `Không thể đặt ngày nghỉ (${params.workDate}) vì nhân viên đã có lịch hẹn #${appt.id} lúc ${String(appt.startTime).slice(0, 5)} - ${String(appt.endTime).slice(0, 5)}.`,
        );
      }

      if (
        params.status === WorkScheduleStatus.BUSY &&
        this.isOverlapping(startM, endM, aStart, aEnd)
      ) {
        throw new ConflictException(
          `Khung giờ nghỉ (${params.startTime.slice(0, 5)} - ${params.endTime.slice(0, 5)}) bị trùng với lịch hẹn #${appt.id} (${String(appt.startTime).slice(0, 5)} - ${String(appt.endTime).slice(0, 5)}).`,
        );
      }

      if (
        params.status === WorkScheduleStatus.AVAILABLE &&
        (aStart < startM || aEnd > endM)
      ) {
        throw new ConflictException(
          `Ca làm việc (${params.startTime.slice(0, 5)} - ${params.endTime.slice(0, 5)}) không bao phủ lịch hẹn #${appt.id} (${String(appt.startTime).slice(0, 5)} - ${String(appt.endTime).slice(0, 5)}).`,
        );
      }
    }
  }

  async createWorkSchedule(payload: {
    staffId: string;
    workDate: string;
    startTime: string;
    endTime: string;
    status: WorkScheduleStatus;
  }) {
    const staff = await this.staffRepository.findOne({
      where: { id: String(payload.staffId) },
      relations: ['user'],
    });
    if (!staff) {
      throw new NotFoundException(`Nhân viên #${payload.staffId} không tồn tại.`);
    }

    const startTime =
      payload.status === WorkScheduleStatus.OFF
        ? '08:00:00'
        : payload.startTime.length === 5
        ? `${payload.startTime}:00`
        : payload.startTime;
    const endTime =
      payload.status === WorkScheduleStatus.OFF
        ? '22:00:00'
        : payload.endTime.length === 5
        ? `${payload.endTime}:00`
        : payload.endTime;

    if (this.timeToMinutes(startTime) >= this.timeToMinutes(endTime)) {
      throw new BadRequestException('Giờ kết thúc phải lớn hơn giờ bắt đầu.');
    }

    await this.assertNoAppointmentConflictForSchedule({
      staffId: String(staff.id),
      workDate: payload.workDate,
      startTime,
      endTime,
      status: payload.status,
    });

    const created = this.workScheduleRepository.create({
      staffId: String(staff.id),
      workDate: payload.workDate,
      startTime,
      endTime,
      status: payload.status,
    });
    const saved = await this.workScheduleRepository.save(created);

    return {
      id: String(saved.id),
      staffId: String(saved.staffId),
      staffName: staff.user?.fullName || `Nhân viên #${staff.id}`,
      workDate: String(saved.workDate).slice(0, 10),
      startTime: String(saved.startTime).slice(0, 5),
      endTime: String(saved.endTime).slice(0, 5),
      status: saved.status,
    };
  }

  async updateWorkSchedule(
    id: string,
    payload: {
      workDate?: string;
      startTime?: string;
      endTime?: string;
      status?: WorkScheduleStatus;
    },
  ) {
    const ws = await this.workScheduleRepository.findOne({
      where: { id },
      relations: ['staff', 'staff.user'],
    });
    if (!ws) {
      throw new NotFoundException(`Không tìm thấy lịch làm việc #${id}.`);
    }

    const nextDate = payload.workDate || String(ws.workDate).slice(0, 10);
    const nextStatus = payload.status || ws.status;
    const rawStart = payload.startTime || String(ws.startTime).slice(0, 5);
    const rawEnd = payload.endTime || String(ws.endTime).slice(0, 5);
    const nextStart =
      nextStatus === WorkScheduleStatus.OFF
        ? '08:00:00'
        : rawStart.length === 5
        ? `${rawStart}:00`
        : rawStart;
    const nextEnd =
      nextStatus === WorkScheduleStatus.OFF
        ? '22:00:00'
        : rawEnd.length === 5
        ? `${rawEnd}:00`
        : rawEnd;

    if (this.timeToMinutes(nextStart) >= this.timeToMinutes(nextEnd)) {
      throw new BadRequestException('Giờ kết thúc phải lớn hơn giờ bắt đầu.');
    }

    await this.assertNoAppointmentConflictForSchedule({
      staffId: String(ws.staffId),
      workDate: nextDate,
      startTime: nextStart,
      endTime: nextEnd,
      status: nextStatus,
    });

    ws.workDate = nextDate;
    ws.startTime = nextStart;
    ws.endTime = nextEnd;
    ws.status = nextStatus;

    const saved = await this.workScheduleRepository.save(ws);
    return {
      id: String(saved.id),
      staffId: String(saved.staffId),
      staffName: ws.staff?.user?.fullName || `Nhân viên #${ws.staffId}`,
      workDate: String(saved.workDate).slice(0, 10),
      startTime: String(saved.startTime).slice(0, 5),
      endTime: String(saved.endTime).slice(0, 5),
      status: saved.status,
    };
  }

  async deleteWorkSchedule(id: string) {
    const ws = await this.workScheduleRepository.findOne({ where: { id } });
    if (!ws) {
      throw new NotFoundException(`Không tìm thấy lịch làm việc #${id}.`);
    }
    await this.workScheduleRepository.remove(ws);
    return { success: true, deletedId: String(id) };
  }

  // =========================================================================
  // #33: QUẢN LÝ LỊCH HẸN & TRẠNG THÁI LỊCH HẸN
  // =========================================================================

  async getAppointments(params: {
    date?: string;
    staffId?: string;
    status?: string;
    search?: string;
    page?: number;
    limit?: number;
  }) {
    const q = (params.search || '').trim().toLowerCase();

    // Bước 1: Truy vấn gọn để lọc, đếm tổng và lấy đúng danh sách ID của trang hiện tại (tránh DISTINCT trên 9 bảng JOIN)
    const idQb = this.appointmentRepository
      .createQueryBuilder('a')
      .select('a.id', 'id')
      .orderBy('a.appointmentDate', 'DESC')
      .addOrderBy('a.startTime', 'DESC')
      .addOrderBy('a.id', 'DESC');

    if (params.date) {
      idQb.andWhere('a.appointmentDate = :date', { date: params.date });
    }
    if (params.staffId && params.staffId !== 'all') {
      idQb.andWhere('a.staffId = :staffId', { staffId: params.staffId });
    }
    if (params.status && params.status !== 'all') {
      idQb.andWhere('a.status = :status', { status: params.status });
    }
    if (q) {
      idQb
        .leftJoin('a.customer', 'customer')
        .leftJoin('customer.user', 'customerUser')
        .leftJoin('a.staff', 'staff')
        .leftJoin('staff.user', 'staffUser')
        .andWhere(
          '(CAST(a.id AS CHAR) LIKE :q OR LOWER(customerUser.fullName) LIKE :q OR LOWER(customerUser.phoneNumber) LIKE :q OR LOWER(staffUser.fullName) LIKE :q)',
          { q: `%${q}%` },
        );
    }

    const isPaged = params.page !== undefined || params.limit !== undefined;
    const page = Math.max(1, Number(params.page || 1));
    const limit = Math.min(50, Math.max(1, Number(params.limit || 10)));

    let total = 0;
    let rawIds: Array<{ id: string }> = [];
    if (isPaged) {
      total = await idQb.clone().getCount();
      if (total === 0) {
        return { data: [], total: 0, page, limit, totalPages: 1 };
      }
      rawIds = await idQb
        .offset((page - 1) * limit)
        .limit(limit)
        .getRawMany();
    } else {
      rawIds = await idQb.getRawMany();
      total = rawIds.length;
    }

    const ids = rawIds.map((r) => String(r.id));
    if (ids.length === 0) {
      return isPaged
        ? {
            data: [],
            total,
            page,
            limit,
            totalPages: Math.max(1, Math.ceil(total / limit)),
          }
        : [];
    }

    // Bước 2: Chỉ nạp các cột cần thiết cho đúng <= 10 bản ghi của trang hiện tại
    const rows = await this.appointmentRepository
      .createQueryBuilder('a')
      .leftJoin('a.customer', 'customer')
      .leftJoin('customer.user', 'customerUser')
      .leftJoin('a.staff', 'staff')
      .leftJoin('staff.user', 'staffUser')
      .leftJoin('a.hairStyle', 'hairStyle')
      .leftJoin('a.aiTryOnResult', 'aiTryOnResult')
      .leftJoin('a.appointmentDetails', 'details')
      .leftJoin('details.service', 'service')
      .leftJoin('a.invoice', 'invoice')
      .select([
        'a.id',
        'a.customerId',
        'a.staffId',
        'a.hairStyleId',
        'a.aiTryOnResultId',
        'a.consultationNote',
        'a.appointmentDate',
        'a.startTime',
        'a.endTime',
        'a.totalPrice',
        'a.status',
        'a.createdAt',
        'customer.id',
        'customerUser.fullName',
        'customerUser.phoneNumber',
        'staff.id',
        'staffUser.fullName',
        'hairStyle.id',
        'hairStyle.name',
        'aiTryOnResult.id',
        'aiTryOnResult.resultImageUrl',
        'details.id',
        'details.serviceId',
        'details.priceAtBooking',
        'service.id',
        'service.name',
        'service.durationMinutes',
        'invoice.id',
        'invoice.paymentStatus',
      ])
      .whereInIds(ids)
      .orderBy('a.appointmentDate', 'DESC')
      .addOrderBy('a.startTime', 'DESC')
      .addOrderBy('a.id', 'DESC')
      .getMany();

    const mapped = rows.map((a) => ({
      id: String(a.id),
      customerId: String(a.customerId),
      customerName: a.customer?.user?.fullName || `Khách #${a.customerId}`,
      customerPhone: a.customer?.user?.phoneNumber || '',
      staffId: String(a.staffId),
      staffName: a.staff?.user?.fullName || `Nhân viên #${a.staffId}`,
      hairStyleId: a.hairStyleId ? String(a.hairStyleId) : null,
      hairStyleName: a.hairStyle?.name || null,
      aiTryOnResultId: a.aiTryOnResultId ? String(a.aiTryOnResultId) : null,
      aiTryOnResultImageUrl: a.aiTryOnResult?.resultImageUrl || null,
      consultationNote: a.consultationNote || '',
      appointmentDate: String(a.appointmentDate).slice(0, 10),
      startTime: String(a.startTime).slice(0, 5),
      endTime: String(a.endTime).slice(0, 5),
      totalPrice: Number(a.totalPrice || 0),
      status: a.status,
      hasInvoice: Boolean(a.invoice),
      invoiceId: a.invoice ? String(a.invoice.id) : null,
      invoiceStatus: a.invoice?.paymentStatus || null,
      allowedNextStatuses: ALLOWED_STATUS_TRANSITIONS[a.status] || [],
      services: (a.appointmentDetails || []).map((d) => ({
        id: String(d.serviceId),
        name: d.service?.name || `Dịch vụ #${d.serviceId}`,
        price: Number(d.priceAtBooking || 0),
        durationMinutes: Number(d.service?.durationMinutes || 45),
      })),
      createdAt: a.createdAt,
    }));

    if (isPaged) {
      return {
        data: mapped,
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      };
    }

    return mapped;
  }

  async updateAppointmentStatus(id: string, nextStatus: AppointmentStatus) {
    const appt = await this.appointmentRepository.findOne({ where: { id } });
    if (!appt) {
      throw new NotFoundException(`Lịch hẹn #${id} không tồn tại.`);
    }

    const allowed = ALLOWED_STATUS_TRANSITIONS[appt.status] || [];
    if (!allowed.includes(nextStatus)) {
      throw new BadRequestException(
        `Không thể chuyển trạng thái từ "${appt.status}" sang "${nextStatus}". Quy tắc hợp lệ: Chờ xác nhận → Đã xác nhận → Hoàn thành / Hủy / Không đến.`,
      );
    }

    appt.status = nextStatus;
    appt.isNotificationRead = 0;
    const saved = await this.appointmentRepository.save(appt);

    // Cách 1: Tự động sinh hóa đơn UNPAID ngay khi hoàn thành (nếu chưa có)
    let autoInvoiceId: string | null = null;
    if (nextStatus === AppointmentStatus.COMPLETED) {
      const existingInv = await this.invoiceRepository.findOne({
        where: { appointmentId: String(saved.id) },
      });
      if (existingInv) {
        autoInvoiceId = String(existingInv.id);
      } else {
        const createdInv = await this.invoiceRepository.save(
          this.invoiceRepository.create({
            appointmentId: String(saved.id),
            amount: Math.max(0, Number(saved.totalPrice || 0)),
            paymentStatus: PaymentStatus.UNPAID,
            paidAt: null,
          }),
        );
        autoInvoiceId = String(createdInv.id);
      }
    }

    return {
      id: String(saved.id),
      status: saved.status,
      invoiceId: autoInvoiceId,
      allowedNextStatuses: ALLOWED_STATUS_TRANSITIONS[saved.status] || [],
    };
  }

  /**
   * Trả về danh sách nhân viên kèm trạng thái khả dụng (ca làm việc, lịch nghỉ, trùng lịch)
   * và mức độ phù hợp chuyên môn để Admin biết chính xác ai có thể đổi được cho lịch hẹn.
   */
  async getReassignCandidates(
    id: string,
    query?: { date?: string; startTime?: string },
  ) {
    const appt = await this.appointmentRepository.findOne({
      where: { id },
      relations: ['appointmentDetails', 'appointmentDetails.service'],
    });
    if (!appt) {
      throw new NotFoundException(`Lịch hẹn #${id} không tồn tại.`);
    }

    const targetDate =
      query?.date && /^\d{4}-\d{2}-\d{2}$/.test(query.date.trim())
        ? query.date.trim()
        : String(appt.appointmentDate).slice(0, 10);
    const rawStart =
      query?.startTime && /^\d{2}:\d{2}/.test(query.startTime.trim())
        ? query.startTime.trim().slice(0, 5)
        : String(appt.startTime).slice(0, 5);

    const totalDuration =
      (appt.appointmentDetails || []).reduce(
        (sum, d) => sum + Number(d.service?.durationMinutes || 45),
        0,
      ) || 45;
    const startM = this.timeToMinutes(rawStart);
    const endM = startM + totalDuration;
    const endTimeStr = this.minutesToTime(endM).slice(0, 5);

    const apptServiceIds = Array.from(
      new Set(
        (appt.appointmentDetails || [])
          .map((d) => String(d.serviceId || d.service?.id || ''))
          .filter(Boolean),
      ),
    );

    const [staffs, daySchedules, dayAppts, matchingSkills] = await Promise.all([
      this.staffRepository.find({
        relations: ['user'],
        order: { id: 'ASC' },
      }),
      this.workScheduleRepository.find({
        where: { workDate: targetDate },
      }),
      this.appointmentRepository.find({
        where: {
          appointmentDate: targetDate,
          status: In([AppointmentStatus.PENDING, AppointmentStatus.CONFIRMED]),
        },
      }),
      apptServiceIds.length > 0
        ? this.staffSkillRepository.find({
            where: { serviceId: In(apptServiceIds) },
          })
        : Promise.resolve([] as StaffSkill[]),
    ]);

    const candidates = staffs.map((st) => {
      const sid = String(st.id);
      const isCurrentStaff = sid === String(appt.staffId);
      const staffSchedules = daySchedules.filter((ws) => String(ws.staffId) === sid);
      const staffOtherAppts = dayAppts.filter(
        (o) => String(o.staffId) === sid && String(o.id) !== String(appt.id),
      );
      const matchedSvcSet = new Set(
        matchingSkills
          .filter((sk) => String(sk.staffId) === sid && sk.serviceId)
          .map((sk) => String(sk.serviceId)),
      );

      let canAssign = true;
      let availabilityStatus:
        | 'AVAILABLE'
        | 'INACTIVE'
        | 'OFF'
        | 'BUSY'
        | 'OUT_OF_SHIFT'
        | 'CONFLICT' = 'AVAILABLE';
      let availabilityReason = 'Trống lịch · Có thể đổi';

      if (Number(st.isActive) !== 1) {
        canAssign = false;
        availabilityStatus = 'INACTIVE';
        availabilityReason = 'Đang tạm ngừng hoạt động';
      } else {
        const isOffAllDay =
          staffSchedules.length > 0 &&
          staffSchedules.every((ws) => ws.status === WorkScheduleStatus.OFF);
        const offOverlap = staffSchedules.find(
          (ws) =>
            ws.status === WorkScheduleStatus.OFF &&
            this.isOverlapping(
              startM,
              endM,
              this.timeToMinutes(ws.startTime),
              this.timeToMinutes(ws.endTime),
            ),
        );

        if (isOffAllDay || offOverlap) {
          canAssign = false;
          availabilityStatus = 'OFF';
          availabilityReason = `Nghỉ phép ngày ${targetDate}`;
        } else {
          const busyConflict = staffSchedules.find(
            (ws) =>
              ws.status === WorkScheduleStatus.BUSY &&
              this.isOverlapping(
                startM,
                endM,
                this.timeToMinutes(ws.startTime),
                this.timeToMinutes(ws.endTime),
              ),
          );
          if (busyConflict) {
            canAssign = false;
            availabilityStatus = 'BUSY';
            availabilityReason = `Giờ bận (${String(busyConflict.startTime).slice(0, 5)}–${String(busyConflict.endTime).slice(0, 5)})`;
          } else {
            const availableShifts = staffSchedules.filter(
              (ws) => ws.status === WorkScheduleStatus.AVAILABLE,
            );
            if (availableShifts.length > 0) {
              const fitsShift = availableShifts.some(
                (ws) =>
                  startM >= this.timeToMinutes(ws.startTime) &&
                  endM <= this.timeToMinutes(ws.endTime),
              );
              if (!fitsShift) {
                canAssign = false;
                availabilityStatus = 'OUT_OF_SHIFT';
                const shiftsLabel = availableShifts
                  .map(
                    (ws) =>
                      `${String(ws.startTime).slice(0, 5)}–${String(ws.endTime).slice(0, 5)}`,
                  )
                  .join(', ');
                availabilityReason = `Ngoài ca làm (${shiftsLabel})`;
              }
            }
          }
        }

        if (canAssign) {
          const apptConflict = staffOtherAppts.find((o) =>
            this.isOverlapping(
              startM,
              endM,
              this.timeToMinutes(o.startTime),
              this.timeToMinutes(o.endTime),
            ),
          );
          if (apptConflict) {
            canAssign = false;
            availabilityStatus = 'CONFLICT';
            availabilityReason = `Trùng lịch #${apptConflict.id} (${String(apptConflict.startTime).slice(0, 5)}–${String(apptConflict.endTime).slice(0, 5)})`;
          }
        }
      }

      const matchedServicesCount = matchedSvcSet.size;
      const totalServicesCount = apptServiceIds.length;
      const specialtyMatched =
        totalServicesCount === 0 || matchedServicesCount > 0;

      return {
        id: sid,
        fullName: st.user?.fullName || `Stylist #${sid}`,
        title: st.title || 'Stylist',
        ratingAvg: Number(st.ratingAvg ?? 4.8),
        experienceYears: Number(st.experienceYears ?? 0),
        isCurrentStaff,
        canAssign,
        availabilityStatus,
        availabilityReason,
        matchedServicesCount,
        totalServicesCount,
        specialtyMatched,
      };
    });

    // Sắp xếp thông minh: Có thể đổi -> Đúng chuyên môn -> Khớp nhiều DV hơn -> Đánh giá cao
    candidates.sort((a, b) => {
      if (a.canAssign !== b.canAssign) return a.canAssign ? -1 : 1;
      if (a.specialtyMatched !== b.specialtyMatched) {
        return a.specialtyMatched ? -1 : 1;
      }
      if (a.matchedServicesCount !== b.matchedServicesCount) {
        return b.matchedServicesCount - a.matchedServicesCount;
      }
      return b.ratingAvg - a.ratingAvg;
    });

    return {
      appointmentId: String(appt.id),
      date: targetDate,
      startTime: rawStart,
      endTime: endTimeStr,
      totalDurationMinutes: totalDuration,
      candidates,
    };
  }

  async reassignAppointment(
    id: string,
    payload: {
      staffId?: string;
      appointmentDate?: string;
      startTime?: string;
    },
  ) {
    const appt = await this.appointmentRepository.findOne({
      where: { id },
      relations: ['appointmentDetails', 'appointmentDetails.service'],
    });
    if (!appt) {
      throw new NotFoundException(`Lịch hẹn #${id} không tồn tại.`);
    }

    if (
      appt.status !== AppointmentStatus.PENDING &&
      appt.status !== AppointmentStatus.CONFIRMED
    ) {
      throw new BadRequestException(
        'Chỉ có thể đổi nhân viên hoặc đổi giờ cho lịch hẹn đang Chờ xác nhận hoặc Đã xác nhận.',
      );
    }

    const nextStaffId = String(payload.staffId || appt.staffId);
    const nextDate =
      payload.appointmentDate || String(appt.appointmentDate).slice(0, 10);
    const rawStart = payload.startTime || String(appt.startTime).slice(0, 5);
    const nextStart = rawStart.length === 5 ? `${rawStart}:00` : rawStart;

    const targetStaff = await this.staffRepository.findOne({
      where: { id: nextStaffId },
    });
    if (!targetStaff || Number(targetStaff.isActive) !== 1) {
      throw new ConflictException(
        'Nhân viên được chọn không tồn tại hoặc đang tạm ngừng hoạt động.',
      );
    }

    const totalDuration =
      (appt.appointmentDetails || []).reduce(
        (sum, d) => sum + Number(d.service?.durationMinutes || 45),
        0,
      ) || 45;
    const startM = this.timeToMinutes(nextStart);
    const endM = startM + totalDuration;
    const nextEnd = this.minutesToTime(endM);

    // Kiểm tra lịch nghỉ / giờ bận / ca làm việc (work_schedules) của nhân viên mới
    const staffSchedules = await this.workScheduleRepository.find({
      where: { staffId: nextStaffId, workDate: nextDate },
    });
    const isOffAllDay =
      staffSchedules.length > 0 &&
      staffSchedules.every((ws) => ws.status === WorkScheduleStatus.OFF);
    const offOverlap = staffSchedules.find(
      (ws) =>
        ws.status === WorkScheduleStatus.OFF &&
        this.isOverlapping(
          startM,
          endM,
          this.timeToMinutes(ws.startTime),
          this.timeToMinutes(ws.endTime),
        ),
    );
    if (isOffAllDay || offOverlap) {
      throw new ConflictException(
        `Nhân viên đã đăng ký nghỉ ngày ${nextDate}.`,
      );
    }
    const busyConflict = staffSchedules.find(
      (ws) =>
        ws.status === WorkScheduleStatus.BUSY &&
        this.isOverlapping(
          startM,
          endM,
          this.timeToMinutes(ws.startTime),
          this.timeToMinutes(ws.endTime),
        ),
    );
    if (busyConflict) {
      throw new ConflictException(
        `Khung giờ bị trùng với giờ nghỉ (${String(busyConflict.startTime).slice(0, 5)} - ${String(busyConflict.endTime).slice(0, 5)}) của nhân viên.`,
      );
    }
    const availableShifts = staffSchedules.filter(
      (ws) => ws.status === WorkScheduleStatus.AVAILABLE,
    );
    if (availableShifts.length > 0) {
      const fitsShift = availableShifts.some(
        (ws) =>
          startM >= this.timeToMinutes(ws.startTime) &&
          endM <= this.timeToMinutes(ws.endTime),
      );
      if (!fitsShift) {
        const shiftsLabel = availableShifts
          .map(
            (ws) =>
              `${String(ws.startTime).slice(0, 5)} - ${String(ws.endTime).slice(0, 5)}`,
          )
          .join(', ');
        throw new ConflictException(
          `Khung giờ nằm ngoài ca làm việc (${shiftsLabel}) của nhân viên trong ngày ${nextDate}.`,
        );
      }
    }

    // Kiểm tra trùng lịch hẹn khác của nhân viên
    const otherAppts = await this.appointmentRepository.find({
      where: {
        staffId: nextStaffId,
        appointmentDate: nextDate,
        status: In([AppointmentStatus.PENDING, AppointmentStatus.CONFIRMED]),
      },
    });
    const conflict = otherAppts.find(
      (o) =>
        String(o.id) !== String(appt.id) &&
        this.isOverlapping(
          startM,
          endM,
          this.timeToMinutes(o.startTime),
          this.timeToMinutes(o.endTime),
        ),
    );
    if (conflict) {
      throw new ConflictException(
        `Nhân viên đã có lịch hẹn #${conflict.id} vào lúc ${String(conflict.startTime).slice(0, 5)} - ${String(conflict.endTime).slice(0, 5)}.`,
      );
    }

    appt.staffId = nextStaffId;
    appt.appointmentDate = nextDate;
    appt.startTime = nextStart;
    appt.endTime = nextEnd;
    appt.isNotificationRead = 0;

    const saved = await this.appointmentRepository.save(appt);
    return {
      id: String(saved.id),
      staffId: String(saved.staffId),
      appointmentDate: String(saved.appointmentDate).slice(0, 10),
      startTime: String(saved.startTime).slice(0, 5),
      endTime: String(saved.endTime).slice(0, 5),
    };
  }

  // =========================================================================
  // #34: QUẢN LÝ HÓA ĐƠN & THANH TOÁN
  // =========================================================================

  async getInvoices(params: {
    status?: string;
    search?: string;
    page?: number;
    limit?: number;
  }) {
    const qb = this.invoiceRepository
      .createQueryBuilder('inv')
      .leftJoinAndSelect('inv.appointment', 'appt')
      .leftJoinAndSelect('appt.customer', 'customer')
      .leftJoinAndSelect('customer.user', 'customerUser')
      .leftJoinAndSelect('appt.staff', 'staff')
      .leftJoinAndSelect('staff.user', 'staffUser')
      .leftJoinAndSelect('appt.appointmentDetails', 'details')
      .leftJoinAndSelect('details.service', 'service')
      .leftJoinAndSelect('inv.payments', 'payments')
      .orderBy('inv.id', 'DESC');

    if (params.status && params.status !== 'all') {
      qb.andWhere('inv.paymentStatus = :status', { status: params.status });
    }
    const q = (params.search || '').trim().toLowerCase();
    if (q) {
      qb.andWhere(
        '(CAST(inv.id AS CHAR) LIKE :q OR CAST(inv.appointmentId AS CHAR) LIKE :q OR LOWER(customerUser.fullName) LIKE :q OR LOWER(customerUser.phoneNumber) LIKE :q)',
        { q: `%${q}%` },
      );
    }

    if (params.page !== undefined || params.limit !== undefined) {
      const page = Math.max(1, Number(params.page || 1));
      const limit = Math.min(50, Math.max(1, Number(params.limit || 10)));
      const [rows, total] = await qb
        .skip((page - 1) * limit)
        .take(limit)
        .getManyAndCount();
      return {
        data: rows.map((inv) => this.formatInvoice(inv)),
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      };
    }

    const list = await qb.getMany();
    return list.map((inv) => this.formatInvoice(inv));
  }

  async getInvoiceDetail(id: string) {
    const inv = await this.invoiceRepository.findOne({
      where: { id },
      relations: [
        'appointment',
        'appointment.customer',
        'appointment.customer.user',
        'appointment.staff',
        'appointment.staff.user',
        'appointment.appointmentDetails',
        'appointment.appointmentDetails.service',
        'payments',
      ],
    });
    if (!inv) {
      throw new NotFoundException(`Không tìm thấy hóa đơn #${id}.`);
    }
    return this.formatInvoice(inv);
  }

  private formatInvoice(inv: Invoice) {
    const details = inv.appointment?.appointmentDetails || [];
    const subtotal =
      details.length > 0
        ? details.reduce((s, d) => s + Number(d.priceAtBooking || 0), 0)
        : Number(inv.appointment?.totalPrice || inv.amount || 0);
    const finalAmount = Number(inv.amount || 0);
    const discount = Math.max(0, subtotal - finalAmount);

    return {
      id: String(inv.id),
      appointmentId: String(inv.appointmentId),
      appointmentDate: inv.appointment?.appointmentDate
        ? String(inv.appointment.appointmentDate).slice(0, 10)
        : '',
      startTime: inv.appointment?.startTime
        ? String(inv.appointment.startTime).slice(0, 5)
        : '',
      customerName:
        inv.appointment?.customer?.user?.fullName ||
        `Khách #${inv.appointment?.customerId || ''}`,
      customerPhone: inv.appointment?.customer?.user?.phoneNumber || '',
      staffName:
        inv.appointment?.staff?.user?.fullName ||
        `Nhân viên #${inv.appointment?.staffId || ''}`,
      subtotal,
      discount,
      amount: finalAmount,
      paymentStatus: inv.paymentStatus,
      paidAt: inv.paidAt,
      services: details.map((d) => ({
        id: String(d.serviceId),
        name: d.service?.name || `Dịch vụ #${d.serviceId}`,
        priceAtBooking: Number(d.priceAtBooking || 0),
      })),
      payments: (inv.payments || []).map((p) => ({
        id: String(p.id),
        amount: Number(p.amount || 0),
        paymentMethod: p.paymentMethod,
        transactionCode: p.transactionCode || null,
      })),
    };
  }

  async createInvoice(payload: { appointmentId: string; discount?: number }) {
    const appt = await this.appointmentRepository.findOne({
      where: { id: String(payload.appointmentId) },
      relations: ['appointmentDetails', 'invoice'],
    });
    if (!appt) {
      throw new NotFoundException(
        `Không tìm thấy lịch hẹn #${payload.appointmentId}.`,
      );
    }

    if (appt.status !== AppointmentStatus.COMPLETED) {
      throw new BadRequestException(
        'Chỉ có thể tạo hóa đơn cho lịch hẹn đã ở trạng thái Hoàn thành.',
      );
    }

    if (appt.invoice) {
      throw new ConflictException(
        `Lịch hẹn #${appt.id} đã có hóa đơn #${appt.invoice.id}. Mỗi lịch hẹn chỉ có tối đa 1 hóa đơn.`,
      );
    }

    const subtotal =
      appt.appointmentDetails && appt.appointmentDetails.length > 0
        ? appt.appointmentDetails.reduce(
            (sum, d) => sum + Number(d.priceAtBooking || 0),
            0,
          )
        : Number(appt.totalPrice || 0);

    const discount = Math.max(0, Math.min(subtotal, Number(payload.discount || 0)));
    const finalAmount = Math.max(0, subtotal - discount);

    const created = this.invoiceRepository.create({
      appointmentId: String(appt.id),
      amount: finalAmount,
      paymentStatus: PaymentStatus.UNPAID,
      paidAt: null,
    });
    const saved = await this.invoiceRepository.save(created);
    return this.getInvoiceDetail(String(saved.id));
  }

  async updateUnpaidInvoice(
    invoiceId: string,
    payload: { discount?: number },
  ) {
    const inv = await this.invoiceRepository.findOne({
      where: { id: invoiceId },
      relations: ['appointment', 'appointment.appointmentDetails'],
    });
    if (!inv) {
      throw new NotFoundException(`Không tìm thấy hóa đơn #${invoiceId}.`);
    }

    if (inv.paymentStatus !== PaymentStatus.UNPAID) {
      throw new BadRequestException(
        'Hóa đơn đã thanh toán hoặc đã hoàn tiền không thể chỉnh sửa.',
      );
    }

    const details = inv.appointment?.appointmentDetails || [];
    const subtotal =
      details.length > 0
        ? details.reduce((sum, d) => sum + Number(d.priceAtBooking || 0), 0)
        : Number(inv.appointment?.totalPrice || inv.amount || 0);

    const discount = Math.max(
      0,
      Math.min(subtotal, Number(payload.discount ?? 0)),
    );
    inv.amount = Math.max(0, subtotal - discount);
    await this.invoiceRepository.save(inv);

    return this.getInvoiceDetail(String(inv.id));
  }

  async recordPayment(
    invoiceId: string,
    payload: {
      paymentMethod: string;
      transactionCode?: string;
    },
  ) {
    const inv = await this.invoiceRepository.findOne({
      where: { id: invoiceId },
    });
    if (!inv) {
      throw new NotFoundException(`Không tìm thấy hóa đơn #${invoiceId}.`);
    }

    if (inv.paymentStatus === PaymentStatus.PAID) {
      throw new BadRequestException(
        'Hóa đơn đã thanh toán — không thể chỉnh sửa hoặc ghi nhận thanh toán lần nữa.',
      );
    }

    const method = (payload.paymentMethod || 'CASH').trim().toUpperCase();
    const allowedMethods = ['CASH', 'MOMO', 'VNPAY', 'CREDIT_CARD', 'BANK_TRANSFER'];
    if (!allowedMethods.includes(method)) {
      throw new BadRequestException('Phương thức thanh toán không hợp lệ.');
    }

    const payment = this.paymentRepository.create({
      invoiceId: String(inv.id),
      amount: Number(inv.amount || 0),
      paymentMethod: method,
      transactionCode: payload.transactionCode?.trim() || null,
    });
    await this.paymentRepository.save(payment);

    inv.paymentStatus = PaymentStatus.PAID;
    inv.paidAt = new Date();
    await this.invoiceRepository.save(inv);

    return this.getInvoiceDetail(String(inv.id));
  }

  async refundInvoice(invoiceId: string) {
    const inv = await this.invoiceRepository.findOne({
      where: { id: invoiceId },
    });
    if (!inv) {
      throw new NotFoundException(`Không tìm thấy hóa đơn #${invoiceId}.`);
    }
    if (inv.paymentStatus !== PaymentStatus.PAID) {
      throw new BadRequestException('Chỉ có thể hoàn tiền hóa đơn đã thanh toán.');
    }
    inv.paymentStatus = PaymentStatus.REFUNDED;
    await this.invoiceRepository.save(inv);
    return this.getInvoiceDetail(String(inv.id));
  }

  // =========================================================================
  // #35: THEO DÕI DOANH THU & THỐNG KÊ HOẠT ĐỘNG
  // =========================================================================

  async getDashboardStats(range: 'today' | 'week' | 'month' | 'all' = 'month') {
    const todayStr = this.getVietnamTodayStr();
    const todayDate = new Date(`${todayStr}T00:00:00Z`);

    let startStr: string | null = null;
    if (range === 'today') {
      startStr = todayStr;
    } else if (range === 'week') {
      const d = new Date(todayDate.getTime() - 6 * 24 * 3600 * 1000);
      startStr = d.toISOString().slice(0, 10);
    } else if (range === 'month') {
      const d = new Date(todayDate.getTime() - 29 * 24 * 3600 * 1000);
      startStr = d.toISOString().slice(0, 10);
    }

    const [appointments, invoices, customers, staffs, reviews] =
      await Promise.all([
        this.appointmentRepository.find({
          relations: [
            'hairStyle',
            'appointmentDetails',
            'appointmentDetails.service',
            'invoice',
          ],
        }),
        this.invoiceRepository.find({
          relations: ['appointment'],
        }),
        this.customerRepository.find({ relations: ['user'] }),
        this.staffRepository.find({ relations: ['user'] }),
        this.reviewRepository.find(),
      ]);

    const inRangeDate = (dateStr?: string | null) => {
      if (!startStr) return true;
      const d = String(dateStr || '').slice(0, 10);
      return d >= startStr && d <= todayStr;
    };

    const toVnDateStr = (input?: Date | string | null): string => {
      if (!input) return '';
      if (typeof input === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input.trim())) {
        return input.trim();
      }
      const d = new Date(input);
      if (Number.isNaN(d.getTime())) return String(input).slice(0, 10);
      const vn = new Date(d.getTime() + 7 * 3600000);
      const pad = (n: number) => String(n).padStart(2, '0');
      return `${vn.getUTCFullYear()}-${pad(vn.getUTCMonth() + 1)}-${pad(
        vn.getUTCDate(),
      )}`;
    };

    const filteredAppts = appointments.filter((a) =>
      inRangeDate(a.appointmentDate),
    );

    const filteredInvoices = invoices.filter((inv) => {
      const refDate = inv.paidAt
        ? toVnDateStr(inv.paidAt)
        : inv.appointment?.appointmentDate;
      return inRangeDate(refDate);
    });

    const paidInvoices = filteredInvoices.filter(
      (i) => i.paymentStatus === PaymentStatus.PAID,
    );
    const unpaidInvoices = filteredInvoices.filter(
      (i) => i.paymentStatus === PaymentStatus.UNPAID,
    );

    const totalRevenue = paidInvoices.reduce(
      (sum, inv) => sum + Number(inv.amount || 0),
      0,
    );
    const unpaidRevenue = unpaidInvoices.reduce(
      (sum, inv) => sum + Number(inv.amount || 0),
      0,
    );

    // Biểu đồ doanh thu theo ngày (khớp 100% hóa đơn PAID)
    const seriesMap = new Map<string, { label: string; amount: number; count: number }>();
    for (const inv of paidInvoices) {
      const d = inv.paidAt
        ? toVnDateStr(inv.paidAt)
        : String(inv.appointment?.appointmentDate || todayStr).slice(0, 10);
      const label = `${d.slice(8, 10)}/${d.slice(5, 7)}`;
      const entry = seriesMap.get(d) || { label, amount: 0, count: 0 };
      entry.amount += Number(inv.amount || 0);
      entry.count += 1;
      seriesMap.set(d, entry);
    }
    const revenueSeries = Array.from(seriesMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-7)
      .map(([, v]) => v);

    // Thống kê lịch hẹn
    const totalAppts = filteredAppts.length;
    const pendingCount = filteredAppts.filter(
      (a) => a.status === AppointmentStatus.PENDING,
    ).length;
    const confirmedCount = filteredAppts.filter(
      (a) => a.status === AppointmentStatus.CONFIRMED,
    ).length;
    const completedCount = filteredAppts.filter(
      (a) => a.status === AppointmentStatus.COMPLETED,
    ).length;
    const cancelledCount = filteredAppts.filter(
      (a) => a.status === AppointmentStatus.CANCELLED,
    ).length;
    const noShowCount = filteredAppts.filter(
      (a) => a.status === AppointmentStatus.NO_SHOW,
    ).length;
    const cancelAndNoShowRate =
      totalAppts > 0
        ? Math.round(((cancelledCount + noShowCount) / totalAppts) * 100)
        : 0;

    // Khách hàng mới trong khoảng thời gian
    const newCustomersCount = customers.filter((c) => {
      if (!c.user?.createdAt) return false;
      return inRangeDate(toVnDateStr(c.user.createdAt));
    }).length;

    // Top dịch vụ được chọn nhiều
    const svcMap = new Map<
      string,
      { id: string; name: string; bookings: number; revenue: number }
    >();
    for (const a of filteredAppts) {
      if (a.status === AppointmentStatus.CANCELLED) continue;
      for (const d of a.appointmentDetails || []) {
        const sid = String(d.serviceId);
        const cur = svcMap.get(sid) || {
          id: sid,
          name: d.service?.name || `Dịch vụ #${sid}`,
          bookings: 0,
          revenue: 0,
        };
        cur.bookings += 1;
        cur.revenue += Number(d.priceAtBooking || 0);
        svcMap.set(sid, cur);
      }
    }
    const topServices = Array.from(svcMap.values())
      .sort((a, b) => b.bookings - a.bookings || b.revenue - a.revenue)
      .slice(0, 5);

    // Top kiểu tóc được chọn nhiều
    const hsMap = new Map<string, { id: string; name: string; bookings: number }>();
    for (const a of filteredAppts) {
      if (!a.hairStyleId || a.status === AppointmentStatus.CANCELLED) continue;
      const hid = String(a.hairStyleId);
      const cur = hsMap.get(hid) || {
        id: hid,
        name: a.hairStyle?.name || `Kiểu tóc #${hid}`,
        bookings: 0,
      };
      cur.bookings += 1;
      hsMap.set(hid, cur);
    }
    const topHairStyles = Array.from(hsMap.values())
      .sort((a, b) => b.bookings - a.bookings)
      .slice(0, 5);

    // Hiệu suất & đánh giá nhân viên
    const staffPerformance = staffs.map((st) => {
      const sid = String(st.id);
      const stAppts = filteredAppts.filter((a) => String(a.staffId) === sid);
      const stCompleted = stAppts.filter(
        (a) => a.status === AppointmentStatus.COMPLETED,
      );
      const stRevenue = paidInvoices
        .filter((inv) => String(inv.appointment?.staffId) === sid)
        .reduce((sum, inv) => sum + Number(inv.amount || 0), 0);
      const stReviews = reviews.filter((r) => String(r.staffId) === sid);
      const avgRating =
        stReviews.length > 0
          ? Math.round(
              (stReviews.reduce(
                (s, r) => s + Number(r.staffRating ?? r.rating ?? 5),
                0,
              ) /
                stReviews.length) *
                10,
            ) / 10
          : Number(st.ratingAvg || 0);

      return {
        staffId: sid,
        fullName: st.user?.fullName || `Nhân viên #${sid}`,
        avatarUrl: st.user?.avatarUrl || null,
        totalAppointments: stAppts.length,
        completedAppointments: stCompleted.length,
        revenue: stRevenue,
        ratingAvg: avgRating,
        reviewCount: stReviews.length,
      };
    });

    return {
      range,
      fromDate: startStr,
      toDate: todayStr,
      totalRevenue,
      unpaidRevenue,
      paidInvoicesCount: paidInvoices.length,
      unpaidInvoicesCount: unpaidInvoices.length,
      appointments: {
        total: totalAppts,
        pending: pendingCount,
        confirmed: confirmedCount,
        completed: completedCount,
        cancelled: cancelledCount,
        noShow: noShowCount,
        cancelAndNoShowRate,
      },
      customers: {
        total: customers.length,
        newInRange: newCustomersCount,
      },
      revenueSeries,
      topServices,
      topHairStyles,
      staffPerformance,
    };
  }

  // =========================================================================
  // #36: QUẢN LÝ NHÂN VIÊN & THÔNG TIN CHUYÊN MÔN
  // =========================================================================
  async getStaffs(params?: { search?: string; isActive?: string }) {
    const staffs = await this.staffRepository.find({
      relations: ['user', 'staffSkills'],
      order: { id: 'ASC' },
    });

    let items = staffs.map((s) => ({
      id: String(s.id),
      userId: String(s.userId),
      fullName: s.user?.fullName || `Stylist #${s.id}`,
      email: s.user?.email || '',
      phoneNumber: s.user?.phoneNumber || '',
      avatarUrl: s.user?.avatarUrl || null,
      title: s.title || 'Stylist',
      bio: s.bio || '',
      specialty: s.specialty || '',
      certificates: s.certificates || '',
      experienceYears: Number(s.experienceYears || 0),
      ratingAvg: Number(s.ratingAvg || 5),
      isActive: Boolean(s.isActive),
      skillCount: s.staffSkills?.length || 0,
    }));

    if (params?.search?.trim()) {
      const q = params.search.trim().toLowerCase();
      items = items.filter(
        (s) =>
          s.fullName.toLowerCase().includes(q) ||
          s.title.toLowerCase().includes(q) ||
          s.specialty.toLowerCase().includes(q) ||
          s.phoneNumber.toLowerCase().includes(q),
      );
    }

    if (params?.isActive === '1' || params?.isActive === 'true') {
      items = items.filter((s) => s.isActive);
    } else if (params?.isActive === '0' || params?.isActive === 'false') {
      items = items.filter((s) => !s.isActive);
    }

    return items;
  }

  async createStaff(payload: {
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
  }) {
    const fullName = (payload.fullName || '').trim();
    const email = (payload.email || '').trim().toLowerCase();
    const phoneNumber = (payload.phoneNumber || '').trim();
    if (!fullName || !email || !phoneNumber) {
      throw new BadRequestException(
        'Vui lòng nhập đầy đủ họ tên, email và số điện thoại nhân viên.',
      );
    }

    const existingUser = await this.userRepository.findOne({
      where: [{ email }, { phoneNumber }],
    });
    if (existingUser) {
      throw new ConflictException(
        'Email hoặc số điện thoại đã được sử dụng trong hệ thống.',
      );
    }

    const rawPassword = (payload.password || '123456').trim();
    const passwordHash = await bcrypt.hash(rawPassword, 10);

    const savedUser = await this.userRepository.save(
      this.userRepository.create({
        fullName,
        email,
        phoneNumber,
        passwordHash,
        role: UserRole.STAFF,
        avatarUrl: payload.avatarUrl?.trim() || null,
        isActive: 1,
      }),
    );

    const savedStaff = await this.staffRepository.save(
      this.staffRepository.create({
        userId: savedUser.id,
        title: payload.title?.trim() || 'Stylist',
        bio: payload.bio?.trim() || null,
        specialty: payload.specialty?.trim() || null,
        certificates: payload.certificates?.trim() || null,
        experienceYears: Math.max(0, Number(payload.experienceYears || 0)),
        ratingAvg: 5.0,
        isActive: 1,
      }),
    );

    return {
      id: String(savedStaff.id),
      userId: String(savedUser.id),
      fullName: savedUser.fullName,
      email: savedUser.email,
      phoneNumber: savedUser.phoneNumber,
      avatarUrl: savedUser.avatarUrl,
      title: savedStaff.title || 'Stylist',
      bio: savedStaff.bio || '',
      specialty: savedStaff.specialty || '',
      certificates: savedStaff.certificates || '',
      experienceYears: Number(savedStaff.experienceYears || 0),
      ratingAvg: Number(savedStaff.ratingAvg || 5),
      isActive: true,
      skillCount: 0,
    };
  }

  async updateStaff(
    staffId: string,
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
  ) {
    const staff = await this.staffRepository.findOne({
      where: { id: staffId },
      relations: ['user'],
    });
    if (!staff) {
      throw new NotFoundException(`Không tìm thấy nhân viên #${staffId}.`);
    }

    if (staff.user) {
      if (payload.fullName !== undefined && payload.fullName.trim()) {
        staff.user.fullName = payload.fullName.trim();
      }
      if (payload.phoneNumber !== undefined && payload.phoneNumber.trim()) {
        staff.user.phoneNumber = payload.phoneNumber.trim();
      }
      if (payload.avatarUrl !== undefined) {
        staff.user.avatarUrl = payload.avatarUrl.trim() || null;
      }
      await this.userRepository.save(staff.user);
    }

    if (payload.title !== undefined) {
      staff.title = payload.title.trim() || null;
    }
    if (payload.experienceYears !== undefined) {
      staff.experienceYears = Math.max(0, Number(payload.experienceYears || 0));
    }
    if (payload.bio !== undefined) {
      staff.bio = payload.bio.trim() || null;
    }
    if (payload.specialty !== undefined) {
      staff.specialty = payload.specialty.trim() || null;
    }
    if (payload.certificates !== undefined) {
      staff.certificates = payload.certificates.trim() || null;
    }

    await this.staffRepository.save(staff);

    return {
      id: String(staff.id),
      userId: String(staff.userId),
      fullName: staff.user?.fullName || '',
      email: staff.user?.email || '',
      phoneNumber: staff.user?.phoneNumber || '',
      avatarUrl: staff.user?.avatarUrl || null,
      title: staff.title || 'Stylist',
      bio: staff.bio || '',
      specialty: staff.specialty || '',
      certificates: staff.certificates || '',
      experienceYears: Number(staff.experienceYears || 0),
      ratingAvg: Number(staff.ratingAvg || 5),
      isActive: Boolean(staff.isActive),
    };
  }

  async toggleStaffStatus(staffId: string, isActive: boolean) {
    const staff = await this.staffRepository.findOne({
      where: { id: staffId },
      relations: ['user'],
    });
    if (!staff) {
      throw new NotFoundException(`Không tìm thấy nhân viên #${staffId}.`);
    }
    staff.isActive = isActive ? 1 : 0;
    await this.staffRepository.save(staff);
    if (staff.user) {
      staff.user.isActive = isActive ? 1 : 0;
      await this.userRepository.save(staff.user);
    }
    return {
      id: String(staff.id),
      isActive: Boolean(staff.isActive),
      message: isActive ? 'Đã hiển thị lại nhân viên.' : 'Đã ẩn nhân viên.',
    };
  }

  // =========================================================================
  // #37: QUẢN LÝ CÁC KIỂU TÓC
  // =========================================================================
  private parseServiceIds(raw?: string | null): string[] {
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.map(String) : [];
    } catch {
      return raw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
    }
  }

  async getHairStyles(params?: {
    search?: string;
    genderCategory?: string;
    lengthCategory?: string;
    isActive?: string;
  }) {
    const list = await this.hairStyleRepository.find({
      order: { id: 'ASC' },
    });
    const services = await this.serviceRepository.find({ order: { id: 'ASC' } });
    const serviceMap = new Map(services.map((s) => [String(s.id), s.name]));

    let items = list.map((h) => {
      const relatedIds = this.parseServiceIds(h.relatedServiceIds);
      return {
        id: String(h.id),
        name: h.name,
        genderCategory: h.genderCategory,
        styleType: h.styleType || 'Hiện đại',
        lengthCategory: h.lengthCategory || 'MEDIUM',
        description: h.description || '',
        imageUrl: h.imageUrl,
        relatedServiceIds: relatedIds,
        relatedServiceNames: relatedIds
          .map((id) => serviceMap.get(id))
          .filter(Boolean) as string[],
        isActive: h.isActive !== 0,
      };
    });

    if (params?.search?.trim()) {
      const q = params.search.trim().toLowerCase();
      items = items.filter(
        (h) =>
          h.name.toLowerCase().includes(q) ||
          h.description.toLowerCase().includes(q) ||
          h.styleType.toLowerCase().includes(q),
      );
    }
    if (params?.genderCategory && params.genderCategory !== 'all') {
      items = items.filter((h) => h.genderCategory === params.genderCategory);
    }
    if (params?.lengthCategory && params.lengthCategory !== 'all') {
      items = items.filter((h) => h.lengthCategory === params.lengthCategory);
    }
    if (params?.isActive === '1' || params?.isActive === 'true') {
      items = items.filter((h) => h.isActive);
    } else if (params?.isActive === '0' || params?.isActive === 'false') {
      items = items.filter((h) => !h.isActive);
    }

    return items;
  }

  async createHairStyle(payload: {
    name: string;
    genderCategory?: GenderCategory;
    styleType?: string;
    lengthCategory?: string;
    description?: string;
    imageUrl?: string;
    relatedServiceIds?: string[];
  }) {
    const name = (payload.name || '').trim();
    if (!name) {
      throw new BadRequestException('Tên kiểu tóc không được để trống.');
    }

    const saved = await this.hairStyleRepository.save(
      this.hairStyleRepository.create({
        name,
        genderCategory: payload.genderCategory || GenderCategory.UNISEX,
        styleType: payload.styleType?.trim() || 'Hiện đại',
        lengthCategory: payload.lengthCategory || 'MEDIUM',
        description: payload.description?.trim() || null,
        imageUrl:
          payload.imageUrl?.trim() ||
          'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?w=600',
        relatedServiceIds: JSON.stringify(
          (payload.relatedServiceIds || []).map(String),
        ),
        isActive: 1,
      }),
    );

    return {
      id: String(saved.id),
      name: saved.name,
      genderCategory: saved.genderCategory,
      styleType: saved.styleType || 'Hiện đại',
      lengthCategory: saved.lengthCategory || 'MEDIUM',
      description: saved.description || '',
      imageUrl: saved.imageUrl,
      relatedServiceIds: this.parseServiceIds(saved.relatedServiceIds),
      isActive: true,
    };
  }

  async updateHairStyle(
    id: string,
    payload: {
      name?: string;
      genderCategory?: GenderCategory;
      styleType?: string;
      lengthCategory?: string;
      description?: string;
      imageUrl?: string;
      relatedServiceIds?: string[];
    },
  ) {
    const hairStyle = await this.hairStyleRepository.findOne({ where: { id } });
    if (!hairStyle) {
      throw new NotFoundException(`Không tìm thấy kiểu tóc #${id}.`);
    }

    if (payload.name !== undefined && payload.name.trim()) {
      hairStyle.name = payload.name.trim();
    }
    if (payload.genderCategory !== undefined) {
      hairStyle.genderCategory = payload.genderCategory;
    }
    if (payload.styleType !== undefined) {
      hairStyle.styleType = payload.styleType.trim() || null;
    }
    if (payload.lengthCategory !== undefined) {
      hairStyle.lengthCategory = payload.lengthCategory;
    }
    if (payload.description !== undefined) {
      hairStyle.description = payload.description.trim() || null;
    }
    if (payload.imageUrl !== undefined && payload.imageUrl.trim()) {
      hairStyle.imageUrl = payload.imageUrl.trim();
    }
    if (payload.relatedServiceIds !== undefined) {
      hairStyle.relatedServiceIds = JSON.stringify(
        payload.relatedServiceIds.map(String),
      );
    }

    await this.hairStyleRepository.save(hairStyle);
    return {
      id: String(hairStyle.id),
      name: hairStyle.name,
      genderCategory: hairStyle.genderCategory,
      styleType: hairStyle.styleType || 'Hiện đại',
      lengthCategory: hairStyle.lengthCategory || 'MEDIUM',
      description: hairStyle.description || '',
      imageUrl: hairStyle.imageUrl,
      relatedServiceIds: this.parseServiceIds(hairStyle.relatedServiceIds),
      isActive: hairStyle.isActive !== 0,
    };
  }

  async toggleHairStyleStatus(id: string, isActive: boolean) {
    const hairStyle = await this.hairStyleRepository.findOne({ where: { id } });
    if (!hairStyle) {
      throw new NotFoundException(`Không tìm thấy kiểu tóc #${id}.`);
    }
    hairStyle.isActive = isActive ? 1 : 0;
    await this.hairStyleRepository.save(hairStyle);
    return {
      id: String(hairStyle.id),
      isActive: Boolean(hairStyle.isActive),
      message: isActive ? 'Đã hiển thị lại kiểu tóc.' : 'Đã ẩn kiểu tóc.',
    };
  }

  // =========================================================================
  // #38: QUẢN LÝ DỊCH VỤ & BẢNG GIÁ (KÈM LỊCH SỬ THAY ĐỔI GIÁ)
  // =========================================================================
  async getServices(params?: {
    search?: string;
    category?: string;
    isAvailable?: string;
  }) {
    const services = await this.serviceRepository.find({
      order: { id: 'ASC' },
    });

    let items = services.map((s) => ({
      id: String(s.id),
      name: s.name,
      category: s.category || 'cut',
      description: s.description || '',
      price: Number(s.price || 0),
      durationMinutes: Number(s.durationMinutes || 30),
      imageUrl: s.imageUrl || null,
      isAvailable: s.isAvailable !== 0,
      ratingAvg: Number(s.ratingAvg || 5),
      reviewCount: Number(s.reviewCount || 0),
    }));

    if (params?.search?.trim()) {
      const q = params.search.trim().toLowerCase();
      items = items.filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          s.description.toLowerCase().includes(q),
      );
    }
    if (params?.category && params.category !== 'all') {
      items = items.filter((s) => s.category === params.category);
    }
    if (params?.isAvailable === '1' || params?.isAvailable === 'true') {
      items = items.filter((s) => s.isAvailable);
    } else if (params?.isAvailable === '0' || params?.isAvailable === 'false') {
      items = items.filter((s) => !s.isAvailable);
    }

    return items;
  }

  async createService(payload: {
    name: string;
    category?: string;
    description?: string;
    price: number;
    durationMinutes: number;
    imageUrl?: string;
  }) {
    const name = (payload.name || '').trim();
    if (!name) {
      throw new BadRequestException('Tên dịch vụ không được để trống.');
    }
    const price = Math.max(0, Number(payload.price || 0));
    const durationMinutes = Math.max(5, Number(payload.durationMinutes || 30));

    const saved = await this.serviceRepository.save(
      this.serviceRepository.create({
        name,
        category: payload.category?.trim() || 'cut',
        description: payload.description?.trim() || null,
        price,
        durationMinutes,
        imageUrl: payload.imageUrl?.trim() || null,
        isAvailable: 1,
        ratingAvg: 5.0,
        reviewCount: 0,
      }),
    );

    await this.servicePriceHistoryRepository.save(
      this.servicePriceHistoryRepository.create({
        serviceId: saved.id,
        oldPrice: price,
        newPrice: price,
        note: 'Khởi tạo giá dịch vụ mới',
      }),
    );

    return {
      id: String(saved.id),
      name: saved.name,
      category: saved.category || 'cut',
      description: saved.description || '',
      price: Number(saved.price),
      durationMinutes: Number(saved.durationMinutes),
      imageUrl: saved.imageUrl,
      isAvailable: true,
    };
  }

  async updateService(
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
  ) {
    const service = await this.serviceRepository.findOne({ where: { id } });
    if (!service) {
      throw new NotFoundException(`Không tìm thấy dịch vụ #${id}.`);
    }

    const oldPrice = Number(service.price);

    if (payload.name !== undefined && payload.name.trim()) {
      service.name = payload.name.trim();
    }
    if (payload.category !== undefined) {
      service.category = payload.category.trim() || 'cut';
    }
    if (payload.description !== undefined) {
      service.description = payload.description.trim() || null;
    }
    if (payload.durationMinutes !== undefined) {
      service.durationMinutes = Math.max(
        5,
        Number(payload.durationMinutes || 30),
      );
    }
    if (payload.imageUrl !== undefined) {
      service.imageUrl = payload.imageUrl.trim() || null;
    }
    if (payload.price !== undefined) {
      const nextPrice = Math.max(0, Number(payload.price));
      service.price = nextPrice;
      if (nextPrice !== oldPrice) {
        await this.servicePriceHistoryRepository.save(
          this.servicePriceHistoryRepository.create({
            serviceId: service.id,
            oldPrice,
            newPrice: nextPrice,
            note: payload.priceNote?.trim() || 'Admin cập nhật bảng giá',
          }),
        );
      }
    }

    await this.serviceRepository.save(service);

    return {
      id: String(service.id),
      name: service.name,
      category: service.category || 'cut',
      description: service.description || '',
      price: Number(service.price),
      durationMinutes: Number(service.durationMinutes),
      imageUrl: service.imageUrl,
      isAvailable: service.isAvailable !== 0,
    };
  }

  async toggleServiceStatus(id: string, isAvailable: boolean) {
    const service = await this.serviceRepository.findOne({ where: { id } });
    if (!service) {
      throw new NotFoundException(`Không tìm thấy dịch vụ #${id}.`);
    }
    service.isAvailable = isAvailable ? 1 : 0;
    await this.serviceRepository.save(service);
    return {
      id: String(service.id),
      isAvailable: Boolean(service.isAvailable),
      message: isAvailable ? 'Đã hiển thị lại dịch vụ.' : 'Đã ẩn dịch vụ.',
    };
  }

  async getServicePriceHistory(serviceId: string) {
    const history = await this.servicePriceHistoryRepository.find({
      where: { serviceId },
      order: { changedAt: 'DESC', id: 'DESC' },
    });
    return history.map((h) => ({
      id: String(h.id),
      serviceId: String(h.serviceId),
      oldPrice: Number(h.oldPrice),
      newPrice: Number(h.newPrice),
      note: h.note || '',
      changedAt: h.changedAt,
    }));
  }

  // =========================================================================
  // #39: QUẢN LÝ KỸ NĂNG NHÂN VIÊN THEO KIỂU TÓC / DỊCH VỤ
  // =========================================================================
  async getStaffSkills(params?: {
    staffId?: string;
    hairStyleId?: string;
    serviceId?: string;
  }) {
    const skills = await this.staffSkillRepository.find({
      relations: ['staff', 'staff.user', 'hairStyle', 'service'],
      order: { id: 'ASC' },
    });

    let items = skills.map((sk) => ({
      id: String(sk.id),
      staffId: String(sk.staffId),
      staffName: sk.staff?.user?.fullName || `Stylist #${sk.staffId}`,
      hairStyleId: sk.hairStyleId ? String(sk.hairStyleId) : null,
      hairStyleName: sk.hairStyle?.name || null,
      serviceId: sk.serviceId ? String(sk.serviceId) : null,
      serviceName: sk.service?.name || null,
      proficiencyLevel: sk.proficiencyLevel || 'EXPERT',
    }));

    if (params?.staffId) {
      items = items.filter((i) => i.staffId === String(params.staffId));
    }
    if (params?.hairStyleId) {
      items = items.filter((i) => i.hairStyleId === String(params.hairStyleId));
    }
    if (params?.serviceId) {
      items = items.filter((i) => i.serviceId === String(params.serviceId));
    }

    return items;
  }

  async assignStaffSkillsBulk(payload: {
    mode: 'by_staff' | 'by_target';
    staffId?: string;
    hairStyleIds?: string[];
    serviceIds?: string[];
    targetType?: 'hairstyle' | 'service';
    targetId?: string;
    staffIds?: string[];
    proficiencyLevel?: string;
  }) {
    const level = payload.proficiencyLevel || 'EXPERT';

    if (payload.mode === 'by_staff') {
      if (!payload.staffId) {
        throw new BadRequestException('Vui lòng chọn nhân viên.');
      }
      const staffId = String(payload.staffId);
      const existing = await this.staffSkillRepository.find({
        where: { staffId },
      });
      if (existing.length > 0) {
        await this.staffSkillRepository.remove(existing);
      }

      const toCreate: StaffSkill[] = [];
      for (const hsId of payload.hairStyleIds || []) {
        toCreate.push(
          this.staffSkillRepository.create({
            staffId,
            hairStyleId: String(hsId),
            serviceId: null,
            proficiencyLevel: level,
          }),
        );
      }
      for (const svcId of payload.serviceIds || []) {
        toCreate.push(
          this.staffSkillRepository.create({
            staffId,
            hairStyleId: null,
            serviceId: String(svcId),
            proficiencyLevel: level,
          }),
        );
      }
      if (toCreate.length > 0) {
        await this.staffSkillRepository.save(toCreate);
      }
      return { success: true, count: toCreate.length };
    }

    if (!payload.targetType || !payload.targetId) {
      throw new BadRequestException('Vui lòng chọn kiểu tóc hoặc dịch vụ.');
    }
    const targetId = String(payload.targetId);
    const existing = await this.staffSkillRepository.find({
      where:
        payload.targetType === 'hairstyle'
          ? { hairStyleId: targetId }
          : { serviceId: targetId },
    });
    if (existing.length > 0) {
      await this.staffSkillRepository.remove(existing);
    }

    const toCreate = (payload.staffIds || []).map((sId) =>
      this.staffSkillRepository.create({
        staffId: String(sId),
        hairStyleId: payload.targetType === 'hairstyle' ? targetId : null,
        serviceId: payload.targetType === 'service' ? targetId : null,
        proficiencyLevel: level,
      }),
    );
    if (toCreate.length > 0) {
      await this.staffSkillRepository.save(toCreate);
    }
    return { success: true, count: toCreate.length };
  }

  async updateStaffSkill(id: string, proficiencyLevel: string) {
    const skill = await this.staffSkillRepository.findOne({ where: { id } });
    if (!skill) {
      throw new NotFoundException(`Không tìm thấy kỹ năng #${id}.`);
    }
    skill.proficiencyLevel = proficiencyLevel || 'EXPERT';
    await this.staffSkillRepository.save(skill);
    return { id: String(skill.id), proficiencyLevel: skill.proficiencyLevel };
  }

  async deleteStaffSkill(id: string) {
    const skill = await this.staffSkillRepository.findOne({ where: { id } });
    if (!skill) {
      throw new NotFoundException(`Không tìm thấy kỹ năng #${id}.`);
    }
    await this.staffSkillRepository.remove(skill);
    return { success: true, id };
  }

  // =========================================================================
  // #40: QUẢN LÝ ĐÁNH GIÁ CỦA KHÁCH HÀNG
  // =========================================================================
  async getReviews(params?: {
    serviceId?: string;
    staffId?: string;
    rating?: string;
    isHidden?: string;
    page?: number;
    limit?: number;
  }) {
    const reviews = await this.reviewRepository.find({
      relations: ['customer', 'customer.user', 'staff', 'staff.user', 'service'],
      order: { createdAt: 'DESC', id: 'DESC' },
    });

    const visibleReviews = reviews.filter((r) => !r.isHidden);
    const totalVisible = visibleReviews.length;
    const avgServiceRating =
      totalVisible > 0
        ? Number(
            (
              visibleReviews.reduce((s, r) => s + Number(r.rating || 0), 0) /
              totalVisible
            ).toFixed(2),
          )
        : 5.0;
    const avgStaffRating =
      totalVisible > 0
        ? Number(
            (
              visibleReviews.reduce(
                (s, r) => s + Number(r.staffRating ?? r.rating ?? 5),
                0,
              ) / totalVisible
            ).toFixed(2),
          )
        : 5.0;

    const starDistribution: Record<number, number> = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    for (const r of visibleReviews) {
      const star = Math.min(5, Math.max(1, Number(r.rating || 5)));
      starDistribution[star] += 1;
    }

    let items = reviews.map((r) => ({
      id: String(r.id),
      appointmentId: String(r.appointmentId),
      customerId: String(r.customerId),
      customerName: r.customer?.user?.fullName || `Khách hàng #${r.customerId}`,
      staffId: String(r.staffId),
      staffName: r.staff?.user?.fullName || `Stylist #${r.staffId}`,
      serviceId: String(r.serviceId),
      serviceName: r.service?.name || `Dịch vụ #${r.serviceId}`,
      rating: Number(r.rating),
      staffRating: Number(r.staffRating ?? r.rating),
      tags: r.tags ? r.tags.split(',').map((t) => t.trim()).filter(Boolean) : [],
      comment: r.comment || '',
      isHidden: Boolean(r.isHidden),
      createdAt: r.createdAt,
    }));

    if (params?.serviceId && params.serviceId !== 'all') {
      items = items.filter((r) => r.serviceId === String(params.serviceId));
    }
    if (params?.staffId && params.staffId !== 'all') {
      items = items.filter((r) => r.staffId === String(params.staffId));
    }
    if (params?.rating && params.rating !== 'all') {
      items = items.filter((r) => r.rating === Number(params.rating));
    }
    if (params?.isHidden === '1' || params?.isHidden === 'true') {
      items = items.filter((r) => r.isHidden);
    } else if (params?.isHidden === '0' || params?.isHidden === 'false') {
      items = items.filter((r) => !r.isHidden);
    }

    const total = items.length;
    const page = Math.max(1, Number(params?.page || 1));
    const limit =
      params?.page !== undefined || params?.limit !== undefined
        ? Math.min(50, Math.max(1, Number(params?.limit || 10)))
        : Math.max(total, 1);
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const pagedData =
      params?.page !== undefined || params?.limit !== undefined
        ? items.slice((page - 1) * limit, page * limit)
        : items;

    return {
      stats: {
        totalReviews: reviews.length,
        visibleReviews: totalVisible,
        hiddenReviews: reviews.length - totalVisible,
        avgServiceRating,
        avgStaffRating,
        starDistribution,
      },
      data: pagedData,
      total,
      page,
      limit,
      totalPages,
    };
  }

  async toggleReviewVisibility(id: string, isHidden: boolean) {
    const review = await this.reviewRepository.findOne({ where: { id } });
    if (!review) {
      throw new NotFoundException(`Không tìm thấy đánh giá #${id}.`);
    }
    review.isHidden = isHidden ? 1 : 0;
    await this.reviewRepository.save(review);
    return {
      id: String(review.id),
      isHidden: Boolean(review.isHidden),
      message: isHidden ? 'Đã ẩn đánh giá vi phạm.' : 'Đã hiển thị lại đánh giá.',
    };
  }

  async deleteReview(id: string) {
    const review = await this.reviewRepository.findOne({ where: { id } });
    if (!review) {
      throw new NotFoundException(`Không tìm thấy đánh giá #${id}.`);
    }
    await this.reviewRepository.remove(review);
    return { success: true, id };
  }
}

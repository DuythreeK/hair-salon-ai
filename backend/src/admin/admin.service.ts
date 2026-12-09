import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { User } from '../users/entities/user.entity';
import { Customer } from '../customers/entities/customer.entity';
import { Staff } from '../staffs/entities/staff.entity';
import { WorkSchedule } from '../work-schedules/entities/work-schedule.entity';
import { Appointment } from '../appointments/entities/appointment.entity';
import { AppointmentDetail } from '../appointment-details/entities/appointment-detail.entity';
import { Service } from '../services/entities/service.entity';
import { HairStyle } from '../hair-styles/entities/hair-style.entity';
import { Invoice } from '../invoices/entities/invoice.entity';
import { Payment } from '../payments/entities/payment.entity';
import { Review } from '../reviews/entities/review.entity';
import { AppointmentStatus } from '../common/enums/appointment-status.enum';
import { WorkScheduleStatus } from '../common/enums/work-schedule-status.enum';
import { PaymentStatus } from '../common/enums/payment-status.enum';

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
export class AdminService {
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
    @InjectRepository(HairStyle)
    private readonly hairStyleRepository: Repository<HairStyle>,
    @InjectRepository(Invoice)
    private readonly invoiceRepository: Repository<Invoice>,
    @InjectRepository(Payment)
    private readonly paymentRepository: Repository<Payment>,
    @InjectRepository(Review)
    private readonly reviewRepository: Repository<Review>,
  ) {}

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
  }) {
    const qb = this.appointmentRepository
      .createQueryBuilder('a')
      .leftJoinAndSelect('a.customer', 'customer')
      .leftJoinAndSelect('customer.user', 'customerUser')
      .leftJoinAndSelect('a.staff', 'staff')
      .leftJoinAndSelect('staff.user', 'staffUser')
      .leftJoinAndSelect('a.hairStyle', 'hairStyle')
      .leftJoinAndSelect('a.aiTryOnResult', 'aiTryOnResult')
      .leftJoinAndSelect('a.appointmentDetails', 'details')
      .leftJoinAndSelect('details.service', 'service')
      .leftJoinAndSelect('a.invoice', 'invoice')
      .orderBy('a.appointmentDate', 'DESC')
      .addOrderBy('a.startTime', 'DESC');

    if (params.date) {
      qb.andWhere('a.appointmentDate = :date', { date: params.date });
    }
    if (params.staffId && params.staffId !== 'all') {
      qb.andWhere('a.staffId = :staffId', { staffId: params.staffId });
    }
    if (params.status && params.status !== 'all') {
      qb.andWhere('a.status = :status', { status: params.status });
    }

    const list = await qb.getMany();
    const q = (params.search || '').trim().toLowerCase();

    const filtered = q
      ? list.filter((a) => {
          const cName = (a.customer?.user?.fullName || '').toLowerCase();
          const cPhone = (a.customer?.user?.phoneNumber || '').toLowerCase();
          const sName = (a.staff?.user?.fullName || '').toLowerCase();
          return (
            String(a.id).includes(q) ||
            cName.includes(q) ||
            cPhone.includes(q) ||
            sName.includes(q)
          );
        })
      : list;

    return filtered.map((a) => ({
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

    const totalDuration =
      (appt.appointmentDetails || []).reduce(
        (sum, d) => sum + Number(d.service?.durationMinutes || 45),
        0,
      ) || 45;
    const startM = this.timeToMinutes(nextStart);
    const endM = startM + totalDuration;
    const nextEnd = this.minutesToTime(endM);

    // Kiểm tra lịch nghỉ của nhân viên mới
    const staffSchedules = await this.workScheduleRepository.find({
      where: { staffId: nextStaffId, workDate: nextDate },
    });
    if (staffSchedules.some((ws) => ws.status === WorkScheduleStatus.OFF)) {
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

  async getInvoices(params: { status?: string; search?: string }) {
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

    const list = await qb.getMany();
    const q = (params.search || '').trim().toLowerCase();

    const filtered = q
      ? list.filter((inv) => {
          const cName = (inv.appointment?.customer?.user?.fullName || '').toLowerCase();
          const cPhone = (inv.appointment?.customer?.user?.phoneNumber || '').toLowerCase();
          return (
            String(inv.id).includes(q) ||
            String(inv.appointmentId).includes(q) ||
            cName.includes(q) ||
            cPhone.includes(q)
          );
        })
      : list;

    return filtered.map((inv) => this.formatInvoice(inv));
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
}

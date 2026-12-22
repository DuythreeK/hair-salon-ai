import {
  Injectable,
  Optional,
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import { Appointment } from './entities/appointment.entity';
import { AppointmentDetail } from '../appointment-details/entities/appointment-detail.entity';
import { Service } from '../services/entities/service.entity';
import { Staff } from '../staffs/entities/staff.entity';
import { Customer } from '../customers/entities/customer.entity';
import { WorkSchedule } from '../work-schedules/entities/work-schedule.entity';
import { User } from '../users/entities/user.entity';
import { Invoice } from '../invoices/entities/invoice.entity';
import { AppointmentStatus } from '../common/enums/appointment-status.enum';
import { PaymentStatus } from '../common/enums/payment-status.enum';
import { WorkScheduleStatus } from '../common/enums/work-schedule-status.enum';
import { UserRole } from '../common/enums/user-role.enum';
import { CreateAppointmentDto } from './dto/create-appointment.dto';
import { GetAvailableSlotsQueryDto } from './dto/get-available-slots.dto';
import { StaffsService } from '../staffs/staffs.service';
import { AITryOnResultsService } from '../ai-try-on-results/ai-try-on-results.service';
import * as bcrypt from 'bcrypt';

export interface TimeSlotItem {
  time: string;
  endTime: string;
  available: boolean;
  reason?: 'PAST_DATE' | 'PAST_TIME' | 'BOOKED' | 'STAFF_OFF' | 'OUT_OF_HOURS';
  availableStaffIds: string[];
}

export interface AvailableSlotsResponse {
  date: string;
  staffId: string;
  durationMinutes: number;
  slots: TimeSlotItem[];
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
export class AppointmentsService {
  constructor(
    @InjectRepository(Appointment)
    private readonly appointmentRepository: Repository<Appointment>,
    @InjectRepository(AppointmentDetail)
    private readonly appointmentDetailRepository: Repository<AppointmentDetail>,
    @InjectRepository(Service)
    private readonly serviceRepository: Repository<Service>,
    @InjectRepository(Staff)
    private readonly staffRepository: Repository<Staff>,
    @InjectRepository(Customer)
    private readonly customerRepository: Repository<Customer>,
    @InjectRepository(WorkSchedule)
    private readonly workScheduleRepository: Repository<WorkSchedule>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @InjectRepository(Invoice)
    private readonly invoiceRepository: Repository<Invoice>,
    private readonly staffsService: StaffsService,
    private readonly dataSource: DataSource,
    @Optional() private readonly aiTryOnResultsService?: AITryOnResultsService,
  ) {}

  /**
   * Chuyển đổi chuỗi giờ "HH:mm" hoặc "HH:mm:ss" sang tổng số phút từ 00:00
   */
  private timeToMinutes(timeStr?: any): number {
    if (!timeStr) return 0;
    const parts = String(timeStr).trim().split(':').map(Number);
    const hours = isNaN(parts[0]) ? 0 : parts[0];
    const minutes = isNaN(parts[1]) ? 0 : parts[1];
    return hours * 60 + minutes;
  }

  /**
   * Chuyển tổng số phút sang chuỗi "HH:mm"
   */
  private minutesToTime(totalMinutes: number): string {
    const clamped = Math.max(0, Math.min(23 * 60 + 59, totalMinutes));
    const h = Math.floor(clamped / 60);
    const m = clamped % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }

  /**
   * Chuẩn hóa chuỗi giờ về "HH:mm:00" để lưu MySQL TIME
   */
  private toSqlTime(timeStr: string): string {
    const mins = this.timeToMinutes(timeStr);
    return `${this.minutesToTime(mins)}:00`;
  }

  /**
   * Kiểm tra nhân viên có sẵn sàng làm việc trong khung [startMins, endMins] theo bảng work_schedules hay không.
   * Quy ước: Nếu không có bản ghi work_schedules trong ngày đó -> mặc định sẵn sàng trong giờ mở cửa salon.
   */
  private checkStaffWorkScheduleAvailability(
    staffSchedules: WorkSchedule[],
    startMins: number,
    endMins: number,
  ): { available: boolean; reason?: 'OFF' | 'BUSY' | 'OUT_OF_SHIFT' } {
    if (!staffSchedules || staffSchedules.length === 0) {
      return { available: true };
    }

    const isOffAllDay = staffSchedules.every(
      (ws) => ws.status === WorkScheduleStatus.OFF,
    );
    if (isOffAllDay) {
      return { available: false, reason: 'OFF' };
    }

    const hasOffOverlap = staffSchedules.some(
      (ws) =>
        ws.status === WorkScheduleStatus.OFF &&
        this.isOverlapping(
          startMins,
          endMins,
          this.timeToMinutes(ws.startTime),
          this.timeToMinutes(ws.endTime),
        ),
    );
    if (hasOffOverlap) {
      return { available: false, reason: 'OFF' };
    }

    const hasBusyOverlap = staffSchedules.some(
      (ws) =>
        ws.status === WorkScheduleStatus.BUSY &&
        this.isOverlapping(
          startMins,
          endMins,
          this.timeToMinutes(ws.startTime),
          this.timeToMinutes(ws.endTime),
        ),
    );
    if (hasBusyOverlap) {
      return { available: false, reason: 'BUSY' };
    }

    const availableShifts = staffSchedules.filter(
      (ws) => ws.status === WorkScheduleStatus.AVAILABLE,
    );
    if (availableShifts.length > 0) {
      const fitsShift = availableShifts.some(
        (ws) =>
          startMins >= this.timeToMinutes(ws.startTime) &&
          endMins <= this.timeToMinutes(ws.endTime),
      );
      if (!fitsShift) {
        return { available: false, reason: 'OUT_OF_SHIFT' };
      }
    }

    return { available: true };
  }

  /**
   * Kiểm tra hai khoảng thời gian [startA, endA] và [startB, endB] có giao nhau (trùng lịch) không
   */
  private isOverlapping(
    startA: number,
    endA: number,
    startB: number,
    endB: number,
  ): boolean {
    return startA < endB && endA > startB;
  }

  /**
   * Lấy ngày hiện tại theo múi giờ Việt Nam (YYYY-MM-DD) và số phút hiện tại trong ngày
   */
  private getCurrentVietnamDateTime(): { todayStr: string; nowMinutes: number } {
    const now = new Date();
    const utcMs = now.getTime() + now.getTimezoneOffset() * 60000;
    const vnDate = new Date(utcMs + 7 * 3600000);
    const year = vnDate.getFullYear();
    const month = String(vnDate.getMonth() + 1).padStart(2, '0');
    const day = String(vnDate.getDate()).padStart(2, '0');
    const todayStr = `${year}-${month}-${day}`;
    const nowMinutes = vnDate.getHours() * 60 + vnDate.getMinutes();
    return { todayStr, nowMinutes };
  }

  /**
   * Tính tổng thời lượng dịch vụ từ danh sách serviceIds hoặc tham số durationMinutes
   */
  async resolveDurationMinutes(
    durationMinutes?: number,
    serviceIdsCsv?: string,
  ): Promise<number> {
    if (serviceIdsCsv && serviceIdsCsv.trim() !== '') {
      const ids = serviceIdsCsv
        .split(',')
        .map((id) => id.trim())
        .filter((id) => /^\d+$/.test(id));
      if (ids.length > 0) {
        const services = await this.serviceRepository.find({
          where: { id: In(ids) },
        });
        if (services.length > 0) {
          const sum = services.reduce(
            (acc, s) => acc + Number(s.durationMinutes || 45),
            0,
          );
          if (sum > 0) return sum;
        }
      }
    }
    return Math.max(15, Number(durationMinutes) || 45);
  }

  /**
   * API lấy khung giờ trống theo nhân viên + ngày + tổng thời lượng dịch vụ
   */
  async getAvailableSlots(
    query: GetAvailableSlotsQueryDto,
  ): Promise<AvailableSlotsResponse> {
    await this.staffsService.ensureDefaultStaffs();

    const date = query.date;
    const staffIdParam =
      !query.staffId || query.staffId === 'any' || query.staffId === 'all'
        ? 'any'
        : String(query.staffId);

    const durationMinutes = await this.resolveDurationMinutes(
      query.durationMinutes,
      query.serviceIds,
    );

    // Lấy danh sách nhân viên đang hoạt động
    let candidateStaffs: Staff[] = [];
    if (staffIdParam === 'any') {
      candidateStaffs = await this.staffRepository.find({
        where: { isActive: 1 },
      });
    } else {
      const staff = await this.staffRepository.findOne({
        where: { id: staffIdParam, isActive: 1 },
      });
      if (!staff) {
        throw new NotFoundException(
          `Nhân viên với ID "${staffIdParam}" không tồn tại hoặc đang tạm nghỉ.`,
        );
      }
      candidateStaffs = [staff];
    }

    const staffIds = candidateStaffs.map((s) => String(s.id));

    // Lấy tất cả lịch hẹn chưa hủy trong ngày đó của các nhân viên ứng viên
    const existingAppointments =
      staffIds.length > 0
        ? await this.appointmentRepository.find({
            where: {
              appointmentDate: date,
              staffId: In(staffIds),
              status: In([
                AppointmentStatus.PENDING,
                AppointmentStatus.CONFIRMED,
              ]),
            },
          })
        : [];

    // Lấy lịch làm việc trong ngày đó (nếu có cấu hình)
    const schedules =
      staffIds.length > 0
        ? await this.workScheduleRepository.find({
            where: {
              workDate: date,
              staffId: In(staffIds),
            },
          })
        : [];

    const { todayStr, nowMinutes } = this.getCurrentVietnamDateTime();
    const isPastDate = date < todayStr;
    const isToday = date === todayStr;

    const slots: TimeSlotItem[] = STANDARD_TIME_SLOTS.map((slotTime) => {
      const startMins = this.timeToMinutes(slotTime);
      const endMins = startMins + durationMinutes;
      const endTime = this.minutesToTime(endMins);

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

      if (startMins < SALON_OPEN_MINUTES || endMins > SALON_CLOSE_MINUTES) {
        return {
          time: slotTime,
          endTime,
          available: false,
          reason: 'OUT_OF_HOURS',
          availableStaffIds: [],
        };
      }

      const freeStaffIds: string[] = [];
      let anyStaffOff = false;

      for (const sId of staffIds) {
        // Kiểm tra lịch làm việc (nếu có bản ghi WorkSchedule cho ngày này)
        const staffSchedules = schedules.filter((ws) => String(ws.staffId) === sId);
        const scheduleCheck = this.checkStaffWorkScheduleAvailability(
          staffSchedules,
          startMins,
          endMins,
        );
        if (!scheduleCheck.available) {
          if (
            scheduleCheck.reason === 'OFF' ||
            scheduleCheck.reason === 'OUT_OF_SHIFT'
          ) {
            anyStaffOff = true;
          }
          continue;
        }

        // Kiểm tra trùng với các lịch hẹn đã đặt (PENDING / CONFIRMED)
        const staffAppts = existingAppointments.filter(
          (appt) => String(appt.staffId) === sId,
        );
        const hasApptOverlap = staffAppts.some((appt) =>
          this.isOverlapping(
            startMins,
            endMins,
            this.timeToMinutes(appt.startTime),
            this.timeToMinutes(appt.endTime),
          ),
        );

        if (!hasApptOverlap) {
          freeStaffIds.push(sId);
        }
      }

      if (freeStaffIds.length === 0) {
        return {
          time: slotTime,
          endTime,
          available: false,
          reason: anyStaffOff && staffIds.length === 1 ? 'STAFF_OFF' : 'BOOKED',
          availableStaffIds: [],
        };
      }

      return {
        time: slotTime,
        endTime,
        available: true,
        availableStaffIds: freeStaffIds,
      };
    });

    return {
      date,
      staffId: staffIdParam,
      durationMinutes,
      slots,
    };
  }

  /**
   * Tìm hoặc tạo hồ sơ Customer hợp lệ trong DB
   */
  private async resolveCustomerId(requestedCustomerId?: string): Promise<string> {
    if (requestedCustomerId && /^\d+$/.test(requestedCustomerId)) {
      const byCustomerId = await this.customerRepository.findOne({
        where: { id: requestedCustomerId },
      });
      if (byCustomerId) return String(byCustomerId.id);

      const byUserId = await this.customerRepository.findOne({
        where: { userId: requestedCustomerId },
      });
      if (byUserId) return String(byUserId.id);
    }

    const firstCustomer = await this.customerRepository.findOne({
      where: {},
      order: { id: 'ASC' },
    });
    if (firstCustomer) {
      return String(firstCustomer.id);
    }

    // Tự động khởi tạo khách hàng mặc định nếu DB trống
    let defaultUser = await this.userRepository.findOne({
      where: { email: 'mai.nguyen@gmail.com' },
    });
    if (!defaultUser) {
      const passwordHash = await bcrypt.hash('Password123!', 10);
      defaultUser = await this.userRepository.save(
        this.userRepository.create({
          fullName: 'Nguyễn Thị Mai',
          email: 'mai.nguyen@gmail.com',
          phoneNumber: '0901234567',
          passwordHash,
          role: UserRole.CUSTOMER,
        }),
      );
    }

    const createdCustomer = await this.customerRepository.save(
      this.customerRepository.create({
        userId: defaultUser.id,
        membershipLevel: 'VIP',
      }),
    );

    return String(createdCustomer.id);
  }

  /**
   * Phân giải staffId từ ID bảng staffs hoặc userId của nhân viên
   */
  private async resolveStaffId(requestedStaffId?: string): Promise<string | null> {
    if (!requestedStaffId || !/^\d+$/.test(requestedStaffId)) {
      return null;
    }
    const byStaffId = await this.staffRepository.findOne({
      where: { id: requestedStaffId },
    });
    if (byStaffId) return String(byStaffId.id);

    const byUserId = await this.staffRepository.findOne({
      where: { userId: requestedStaffId },
    });
    if (byUserId) return String(byUserId.id);

    return requestedStaffId;
  }

  /**
   * API Tạo lịch hẹn mới (kiểm tra giờ quá khứ, kiểm tra trùng lịch, hỗ trợ chọn nhân viên hoặc 'bất kỳ')
   */
  async createAppointment(dto: CreateAppointmentDto) {
    await this.staffsService.ensureDefaultStaffs();

    // 1. Chuẩn hóa danh sách serviceIds
    const rawServiceIds: string[] = [];
    if (Array.isArray(dto.serviceIds) && dto.serviceIds.length > 0) {
      rawServiceIds.push(...dto.serviceIds);
    } else if (dto.serviceId) {
      rawServiceIds.push(dto.serviceId);
    }

    const cleanServiceIds = Array.from(
      new Set(
        rawServiceIds
          .map((id) => String(id).trim())
          .filter((id) => /^\d+$/.test(id)),
      ),
    );

    let selectedServices: Service[] = [];
    if (cleanServiceIds.length > 0) {
      selectedServices = await this.serviceRepository.find({
        where: { id: In(cleanServiceIds) },
      });
    }

    // Fallback nếu DB chỉ có các dịch vụ đầu tiên hoặc ID từ client gửi sang lệch
    if (selectedServices.length === 0) {
      const firstServices = await this.serviceRepository.find({
        take: Math.max(1, rawServiceIds.length || 1),
        order: { id: 'ASC' },
      });
      if (firstServices.length === 0) {
        throw new BadRequestException(
          'Vui lòng chọn ít nhất một dịch vụ hợp lệ để đặt lịch.',
        );
      }
      selectedServices = firstServices;
    }

    // 2. Tính tổng thời lượng và tổng tiền
    const totalDurationMinutes = selectedServices.reduce(
      (sum, svc) => sum + Number(svc.durationMinutes || 45),
      0,
    );
    const subtotalPrice = selectedServices.reduce(
      (sum, svc) => sum + Number(svc.price || 0),
      0,
    );
    const discountAmount = Math.max(
      0,
      Math.min(subtotalPrice, Number(dto.discountAmount || 0)),
    );
    const totalPrice = Math.max(0, subtotalPrice - discountAmount);

    // 3. Kiểm tra ngày & giờ hợp lệ (chặn đặt giờ quá khứ)
    const startMins = this.timeToMinutes(dto.startTime);
    const endMins = startMins + totalDurationMinutes;
    const formattedStartTime = this.minutesToTime(startMins);
    const formattedEndTime = this.minutesToTime(endMins);

    if (startMins < SALON_OPEN_MINUTES || endMins > SALON_CLOSE_MINUTES) {
      throw new BadRequestException(
        `Khung giờ ${formattedStartTime} – ${formattedEndTime} nằm ngoài giờ phục vụ của salon (08:00 – 22:00).`,
      );
    }

    const { todayStr, nowMinutes } = this.getCurrentVietnamDateTime();
    if (dto.appointmentDate < todayStr) {
      throw new BadRequestException(
        'Không thể đặt lịch hẹn vào ngày trong quá khứ.',
      );
    }
    if (dto.appointmentDate === todayStr && startMins <= nowMinutes) {
      throw new BadRequestException(
        'Không thể đặt lịch hẹn vào khung giờ đã qua trong ngày hôm nay.',
      );
    }

    const customerId = await this.resolveCustomerId(dto.customerId);
    const hairStyleId =
      dto.hairStyleId && /^\d+$/.test(String(dto.hairStyleId))
        ? String(dto.hairStyleId)
        : null;

    const isAnyStaff =
      !dto.staffId ||
      dto.staffId.trim() === '' ||
      dto.staffId === 'any' ||
      dto.staffId === 'all' ||
      !/^\d+$/.test(dto.staffId);

    // 4. Xử lý đặt đồng thời trong Transaction kèm khóa bi quan (pessimistic_write / SELECT ... FOR UPDATE)
    // để chống Race Condition (2 người cùng bấm đặt 1 khung giờ ở cùng 1 mili-giây)
    const savedAppointment = await this.dataSource.transaction(
      async (manager) => {
        let chosenStaff: Staff | null = null;

        if (!isAnyStaff) {
          // Khóa dòng Staff bằng SELECT ... FOR UPDATE trong transaction
          chosenStaff = manager.findOne
            ? await manager.findOne(Staff, {
                where: { id: dto.staffId, isActive: 1 },
                relations: ['user'],
                lock: { mode: 'pessimistic_write' },
              })
            : await this.staffRepository.findOne({
                where: { id: dto.staffId, isActive: 1 },
                relations: ['user'],
              });

          if (!chosenStaff) {
            throw new NotFoundException(
              `Nhân viên với ID "${dto.staffId}" không tồn tại hoặc không hoạt động.`,
            );
          }

          // Kiểm tra lịch làm việc (work_schedules) của nhân viên trong ngày đặt
          const chosenStaffSchedules =
            (await this.workScheduleRepository.find({
              where: {
                staffId: chosenStaff.id,
                workDate: dto.appointmentDate,
              },
            })) || [];
          const scheduleCheck = this.checkStaffWorkScheduleAvailability(
            chosenStaffSchedules,
            startMins,
            endMins,
          );
          if (!scheduleCheck.available) {
            throw new ConflictException(
              `Nhân viên ${chosenStaff.user?.fullName || '#' + chosenStaff.id} không có lịch làm việc phù hợp trong khung giờ ${formattedStartTime} – ${formattedEndTime} ngày ${dto.appointmentDate}. Vui lòng chọn khung giờ hoặc nhân viên khác!`,
            );
          }

          // Đọc và khóa các lịch hẹn hiện có của nhân viên trong ngày đó
          const existingAppts = manager.find
            ? await manager.find(Appointment, {
                where: {
                  staffId: chosenStaff.id,
                  appointmentDate: dto.appointmentDate,
                  status: In([
                    AppointmentStatus.PENDING,
                    AppointmentStatus.CONFIRMED,
                  ]),
                },
                lock: { mode: 'pessimistic_write' },
              })
            : await this.appointmentRepository.find({
                where: {
                  staffId: chosenStaff.id,
                  appointmentDate: dto.appointmentDate,
                  status: In([
                    AppointmentStatus.PENDING,
                    AppointmentStatus.CONFIRMED,
                  ]),
                },
              });

          const conflicting = existingAppts.find((appt) =>
            this.isOverlapping(
              startMins,
              endMins,
              this.timeToMinutes(appt.startTime),
              this.timeToMinutes(appt.endTime),
            ),
          );

          if (conflicting) {
            throw new ConflictException(
              `Nhân viên ${chosenStaff.user?.fullName || '#' + chosenStaff.id} đã có lịch hẹn từ ${conflicting.startTime.slice(0, 5)} đến ${conflicting.endTime.slice(0, 5)} ngày ${dto.appointmentDate}. Vui lòng chọn khung giờ hoặc nhân viên khác!`,
            );
          }
        } else {
          // Tự động phân công nhân viên đang hoạt động không bị trùng lịch (khóa SELECT ... FOR UPDATE)
          const activeStaffs = manager.find
            ? await manager.find(Staff, {
                where: { isActive: 1 },
                relations: ['user'],
                order: { ratingAvg: 'DESC', experienceYears: 'DESC' },
                lock: { mode: 'pessimistic_write' },
              })
            : await this.staffRepository.find({
                where: { isActive: 1 },
                relations: ['user'],
                order: { ratingAvg: 'DESC', experienceYears: 'DESC' },
              });

          if (activeStaffs.length === 0) {
            throw new BadRequestException(
              'Hiện không có nhân viên nào đang hoạt động.',
            );
          }

          const existingAppts = manager.find
            ? await manager.find(Appointment, {
                where: {
                  appointmentDate: dto.appointmentDate,
                  status: In([
                    AppointmentStatus.PENDING,
                    AppointmentStatus.CONFIRMED,
                  ]),
                },
                lock: { mode: 'pessimistic_write' },
              })
            : await this.appointmentRepository.find({
                where: {
                  appointmentDate: dto.appointmentDate,
                  status: In([
                    AppointmentStatus.PENDING,
                    AppointmentStatus.CONFIRMED,
                  ]),
                },
              });

          const activeStaffIds = activeStaffs.map((s) => String(s.id));
          const daySchedules =
            activeStaffIds.length > 0
              ? (await this.workScheduleRepository.find({
                  where: {
                    workDate: dto.appointmentDate,
                    staffId: In(activeStaffIds),
                  },
                })) || []
              : [];

          for (const candidate of activeStaffs) {
            // Bỏ qua nhân viên đang nghỉ (OFF), bận (BUSY) hoặc ngoài ca làm việc (work_schedules)
            const candidateSchedules = daySchedules.filter(
              (ws) => String(ws.staffId) === String(candidate.id),
            );
            const scheduleCheck = this.checkStaffWorkScheduleAvailability(
              candidateSchedules,
              startMins,
              endMins,
            );
            if (!scheduleCheck.available) {
              continue;
            }

            const staffAppts = existingAppts.filter(
              (appt) => String(appt.staffId) === String(candidate.id),
            );
            const hasConflict = staffAppts.some((appt) =>
              this.isOverlapping(
                startMins,
                endMins,
                this.timeToMinutes(appt.startTime),
                this.timeToMinutes(appt.endTime),
              ),
            );
            if (!hasConflict) {
              chosenStaff = candidate;
              break;
            }
          }

          if (!chosenStaff) {
            throw new ConflictException(
              `Tất cả nhân viên đều đã kín lịch trong khung giờ ${formattedStartTime} – ${formattedEndTime} ngày ${dto.appointmentDate}. Vui lòng chọn khung giờ khác!`,
            );
          }
        }

        // 5. Tạo lịch hẹn với trạng thái ban đầu luôn là PENDING (Chờ xác nhận)
        const apptEntity = manager.create(Appointment, {
          customerId,
          staffId: chosenStaff!.id,
          hairStyleId,
          appointmentDate: dto.appointmentDate,
          startTime: this.toSqlTime(formattedStartTime),
          endTime: this.toSqlTime(formattedEndTime),
          totalPrice,
          status: AppointmentStatus.PENDING,
        });

        const createdAppt = await manager.save(Appointment, apptEntity);

        const detailEntities = selectedServices.map((svc) =>
          manager.create(AppointmentDetail, {
            appointmentId: createdAppt.id,
            serviceId: svc.id,
            priceAtBooking: Number(svc.price),
          }),
        );

        await manager.save(AppointmentDetail, detailEntities);
        return createdAppt;
      },
    );

    return this.formatAppointmentResponse(
      savedAppointment.id,
      discountAmount,
      dto.note,
    );
  }

  /**
   * Định dạng dữ liệu thực thể lịch hẹn đầy đủ thông tin cho UI
   */
  formatAppointmentEntity(
    appt: Appointment,
    discountAmount: number = 0,
    note?: string,
  ) {
    const services = (appt.appointmentDetails || []).map((d) => ({
      id: String(d.serviceId),
      name: d.service?.name || `Dịch vụ #${d.serviceId}`,
      price: Number(d.priceAtBooking ?? d.service?.price ?? 0),
      durationMinutes: Number(d.service?.durationMinutes ?? 45),
    }));

    const totalDurationMinutes =
      services.reduce((sum, s) => sum + s.durationMinutes, 0) ||
      Math.max(
        30,
        this.timeToMinutes(appt.endTime) - this.timeToMinutes(appt.startTime),
      );

    const subtotalPrice =
      services.reduce((sum, s) => sum + s.price, 0) || Number(appt.totalPrice || 0);

    let apptDateStr = '';
    const rawDate: unknown = appt.appointmentDate;
    if (rawDate instanceof Date) {
      const y = rawDate.getFullYear();
      const m = String(rawDate.getMonth() + 1).padStart(2, '0');
      const d = String(rawDate.getDate()).padStart(2, '0');
      apptDateStr = `${y}-${m}-${d}`;
    } else {
      apptDateStr = String(rawDate || '').slice(0, 10);
    }

    const dateCompact = apptDateStr.replace(/-/g, '');
    const bookingCode = `#HS-${dateCompact || 'BOOK'}-${String(appt.id).padStart(2, '0')}`;

    const statusLabelMap: Record<string, string> = {
      [AppointmentStatus.PENDING]: 'Chờ xác nhận',
      [AppointmentStatus.CONFIRMED]: 'Đã xác nhận',
      [AppointmentStatus.COMPLETED]: 'Hoàn thành',
      [AppointmentStatus.CANCELLED]: 'Đã hủy',
      [AppointmentStatus.NO_SHOW]: 'Không đến',
    };

    const invoiceObj = appt.invoice
      ? {
          id: String(appt.invoice.id),
          subtotal: subtotalPrice,
          discount: Math.max(0, subtotalPrice - Number(appt.invoice.amount || 0)),
          amount: Number(appt.invoice.amount || 0),
          paymentStatus: appt.invoice.paymentStatus,
          paidAt: appt.invoice.paidAt,
          payments: (appt.invoice.payments || []).map((p) => ({
            id: String(p.id),
            amount: Number(p.amount || 0),
            paymentMethod: p.paymentMethod,
            transactionCode: p.transactionCode || null,
          })),
        }
      : null;

    return {
      id: String(appt.id),
      bookingCode,
      customerId: String(appt.customerId),
      customerName: appt.customer?.user?.fullName || 'Khách hàng',
      staffId: String(appt.staffId),
      staffName: appt.staff?.user?.fullName || `Stylist #${appt.staffId}`,
      staffRole: appt.staff?.bio?.split('·')[0]?.trim() || 'Stylist cao cấp',
      staffRating: Number(appt.staff?.ratingAvg ?? 4.9),
      hairStyleId: appt.hairStyleId ? String(appt.hairStyleId) : null,
      hairStyleName: appt.hairStyle?.name || null,
      aiTryOnResultId: appt.aiTryOnResultId ? String(appt.aiTryOnResultId) : null,
      aiTryOnResultImageUrl: appt.aiTryOnResult?.resultImageUrl
        ? (this.aiTryOnResultsService?.buildSignedMediaUrl(
            appt.aiTryOnResult.resultImageUrl,
            String(appt.customerId),
          ) ?? appt.aiTryOnResult.resultImageUrl)
        : null,
      consultationNote: appt.consultationNote || '',
      appointmentDate: apptDateStr,
      startTime: String(appt.startTime || '09:00').slice(0, 5),
      endTime: String(appt.endTime || '10:00').slice(0, 5),
      totalDurationMinutes,
      subtotalPrice,
      discountAmount,
      totalPrice: Number(appt.totalPrice || 0),
      status: appt.status,
      statusLabel: statusLabelMap[appt.status] || 'Chờ xác nhận',
      isNotificationRead: Boolean((appt as any).isNotificationRead),
      services,
      invoice: invoiceObj,
      note: note || appt.consultationNote || '',
      location: 'Hair Salon · 123 Nguyễn Huệ, Q.1',
      createdAt: appt.createdAt,
    };
  }

  /**
   * Định dạng dữ liệu trả về của lịch hẹn theo ID
   */
  async formatAppointmentResponse(
    appointmentId: string,
    discountAmount: number = 0,
    note?: string,
  ) {
    const appt = await this.appointmentRepository.findOne({
      where: { id: appointmentId },
      relations: [
        'staff',
        'staff.user',
        'customer',
        'customer.user',
        'appointmentDetails',
        'appointmentDetails.service',
        'hairStyle',
        'aiTryOnResult',
        'invoice',
        'invoice.payments',
      ],
    });

    if (!appt) {
      throw new NotFoundException(
        `Không tìm thấy lịch hẹn với ID "${appointmentId}".`,
      );
    }

    return this.formatAppointmentEntity(appt, discountAmount, note);
  }

  /**
   * Hydrate danh sách Appointment theo danh sách ID bằng 1 câu SQL chọn lọc đúng cột cần thiết
   * (tránh SELECT * qua 10 bảng gồm passwordHash, description, originalImageUrl...)
   */
  private async hydrateAppointmentsByIds(ids: string[]): Promise<Appointment[]> {
    if (ids.length === 0) return [];

    const rows = await this.appointmentRepository
      .createQueryBuilder('a')
      .leftJoin('a.staff', 'staff')
      .leftJoin('staff.user', 'staffUser')
      .leftJoin('a.customer', 'customer')
      .leftJoin('customer.user', 'customerUser')
      .leftJoin('a.appointmentDetails', 'details')
      .leftJoin('details.service', 'service')
      .leftJoin('a.hairStyle', 'hairStyle')
      .leftJoin('a.aiTryOnResult', 'aiTryOnResult')
      .leftJoin('a.invoice', 'invoice')
      .leftJoin('invoice.payments', 'payments')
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
        'a.isNotificationRead',
        'a.createdAt',
        'staff.id',
        'staff.bio',
        'staff.ratingAvg',
        'staffUser.id',
        'staffUser.fullName',
        'customer.id',
        'customerUser.id',
        'customerUser.fullName',
        'details.id',
        'details.serviceId',
        'details.priceAtBooking',
        'service.id',
        'service.name',
        'service.price',
        'service.durationMinutes',
        'hairStyle.id',
        'hairStyle.name',
        'aiTryOnResult.id',
        'aiTryOnResult.resultImageUrl',
        'invoice.id',
        'invoice.amount',
        'invoice.paymentStatus',
        'invoice.paidAt',
        'payments.id',
        'payments.amount',
        'payments.paymentMethod',
        'payments.transactionCode',
      ])
      .where('a.id IN (:...ids)', { ids })
      .getMany();

    const byId = new Map<string, Appointment>();
    for (const row of rows) {
      byId.set(String(row.id), row);
    }

    return ids
      .map((id) => byId.get(String(id)))
      .filter((item): item is Appointment => Boolean(item));
  }

  /**
   * Lấy danh sách lịch hẹn linh hoạt theo khách hàng, nhân viên, ngày hoặc trạng thái
   * Tối ưu truy vấn 2 bước (ID trước không JOIN -> Hydrate chỉ các cột cần dùng)
   */
  async findAppointments(filters: {
    customerId?: string;
    staffId?: string;
    status?: string;
    date?: string;
  }) {
    const idQb = this.appointmentRepository
      .createQueryBuilder('a')
      .select('a.id', 'id');

    if (filters.customerId && /^\d+$/.test(filters.customerId)) {
      const resolvedCustomerId = await this.resolveCustomerId(filters.customerId);
      idQb.andWhere('a.customerId = :customerId', {
        customerId: resolvedCustomerId,
      });
    }
    if (filters.staffId && /^\d+$/.test(filters.staffId)) {
      const resolvedStaffId = await this.resolveStaffId(filters.staffId);
      if (resolvedStaffId) {
        idQb.andWhere('a.staffId = :staffId', { staffId: resolvedStaffId });
      }
    }
    if (filters.status && filters.status.trim() !== '' && filters.status !== 'all') {
      idQb.andWhere('a.status = :status', { status: filters.status.trim() });
    }
    if (filters.date && /^\d{4}-\d{2}-\d{2}$/.test(filters.date.trim())) {
      idQb.andWhere('a.appointmentDate = :date', { date: filters.date.trim() });
    }

    const rawIds = await idQb
      .orderBy('a.appointmentDate', 'DESC')
      .addOrderBy('a.startTime', 'DESC')
      .addOrderBy('a.id', 'DESC')
      .limit(60)
      .getRawMany<{ id: string }>();

    const ids = rawIds.map((r) => String(r.id));
    if (ids.length === 0) return [];

    const appointments = await this.hydrateAppointmentsByIds(ids);
    return appointments.map((a) => this.formatAppointmentEntity(a));
  }

  /**
   * Lấy danh sách lịch hẹn có phân trang phía Server + bộ đếm trạng thái nhanh (dùng cho màn hình Nhân viên)
   */
  async findAppointmentsPaged(filters: {
    staffId?: string;
    status?: string;
    date?: string;
    page?: number;
    limit?: number;
  }) {
    const page = Math.max(1, Math.floor(Number(filters.page) || 1));
    const limit = Math.min(50, Math.max(1, Math.floor(Number(filters.limit) || 10)));

    let resolvedStaffId: string | null = null;
    if (filters.staffId && /^\d+$/.test(filters.staffId)) {
      resolvedStaffId = await this.resolveStaffId(filters.staffId);
    }
    const cleanDate =
      filters.date && /^\d{4}-\d{2}-\d{2}$/.test(filters.date.trim())
        ? filters.date.trim()
        : null;
    const cleanStatus =
      filters.status && filters.status.trim() !== '' && filters.status !== 'all'
        ? filters.status.trim()
        : null;

    // 1. Query đếm số lượng theo trạng thái (theo staffId & date)
    const statsQb = this.appointmentRepository
      .createQueryBuilder('a')
      .select('a.status', 'status')
      .addSelect('COUNT(a.id)', 'cnt');
    if (resolvedStaffId) {
      statsQb.andWhere('a.staffId = :staffId', { staffId: resolvedStaffId });
    }
    if (cleanDate) {
      statsQb.andWhere('a.appointmentDate = :date', { date: cleanDate });
    }
    statsQb.groupBy('a.status');

    // 2. Query tổng số & danh sách ID của trang hiện tại (không JOIN -> cực nhanh)
    const baseQb = this.appointmentRepository.createQueryBuilder('a');
    if (resolvedStaffId) {
      baseQb.andWhere('a.staffId = :staffId', { staffId: resolvedStaffId });
    }
    if (cleanDate) {
      baseQb.andWhere('a.appointmentDate = :date', { date: cleanDate });
    }
    if (cleanStatus) {
      baseQb.andWhere('a.status = :status', { status: cleanStatus });
    }

    const [statsRows, total, rawIds] = await Promise.all([
      statsQb.getRawMany<{ status: string; cnt: string }>(),
      baseQb.getCount(),
      baseQb
        .clone()
        .select('a.id', 'id')
        .orderBy('a.appointmentDate', 'DESC')
        .addOrderBy('a.startTime', 'DESC')
        .addOrderBy('a.id', 'DESC')
        .offset((page - 1) * limit)
        .limit(limit)
        .getRawMany<{ id: string }>(),
    ]);

    const statsMap = new Map<string, number>();
    for (const row of statsRows) {
      statsMap.set(String(row.status), Number(row.cnt || 0));
    }

    const ids = rawIds.map((r) => String(r.id));
    const appointments = await this.hydrateAppointmentsByIds(ids);

    return {
      data: appointments.map((a) => this.formatAppointmentEntity(a)),
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      stats: {
        pendingCount: statsMap.get(AppointmentStatus.PENDING) ?? 0,
        confirmedCount: statsMap.get(AppointmentStatus.CONFIRMED) ?? 0,
        completedCount: statsMap.get(AppointmentStatus.COMPLETED) ?? 0,
      },
    };
  }

  /**
   * Lấy danh sách lịch hẹn của khách hàng (hỗ trợ tương thích ngược)
   */
  async findMyHistory(customerId?: string) {
    return this.findAppointments({ customerId });
  }

  /**
   * Xem chi tiết một lịch hẹn
   */
  async findOne(id: string) {
    if (!/^\d+$/.test(id)) {
      throw new BadRequestException(`ID lịch hẹn "${id}" không hợp lệ.`);
    }
    return this.formatAppointmentResponse(id);
  }

  /**
   * Khách hàng hủy lịch hẹn
   */
  async cancelAppointment(id: string) {
    if (!/^\d+$/.test(id)) {
      throw new BadRequestException(`ID lịch hẹn "${id}" không hợp lệ.`);
    }

    const appt = await this.appointmentRepository.findOne({
      where: { id },
    });

    if (!appt) {
      throw new NotFoundException(`Lịch hẹn với ID "${id}" không tồn tại.`);
    }

    if (appt.status === AppointmentStatus.COMPLETED) {
      throw new BadRequestException(
        'Không thể hủy lịch hẹn đã hoàn thành.',
      );
    }

    if (appt.status === AppointmentStatus.CANCELLED) {
      throw new BadRequestException(
        'Lịch hẹn này đã được hủy trước đó.',
      );
    }

    appt.status = AppointmentStatus.CANCELLED;
    appt.isNotificationRead = 0;
    await this.appointmentRepository.save(appt);

    return this.formatAppointmentResponse(id);
  }

  /**
   * Cập nhật trạng thái lịch hẹn (PENDING, CONFIRMED, COMPLETED, CANCELLED)
   */
  async updateStatus(id: string, status: AppointmentStatus) {
    if (!/^\d+$/.test(id)) {
      throw new BadRequestException(`ID lịch hẹn "${id}" không hợp lệ.`);
    }

    const appt = await this.appointmentRepository.findOne({
      where: { id },
    });

    if (!appt) {
      throw new NotFoundException(`Lịch hẹn với ID "${id}" không tồn tại.`);
    }

    if (appt.status !== status) {
      appt.isNotificationRead = 0;
    }
    appt.status = status;
    await this.appointmentRepository.save(appt);

    // Cách 1: Tự động sinh hóa đơn UNPAID ngay khi lịch hẹn hoàn thành (nếu chưa có)
    if (status === AppointmentStatus.COMPLETED) {
      const existingInv = await this.invoiceRepository.findOne({
        where: { appointmentId: String(appt.id) },
      });
      if (!existingInv) {
        const autoInv = this.invoiceRepository.create({
          appointmentId: String(appt.id),
          amount: Math.max(0, Number(appt.totalPrice || 0)),
          paymentStatus: PaymentStatus.UNPAID,
          paidAt: null,
        });
        await this.invoiceRepository.save(autoInv);
      }
    }

    return this.formatAppointmentResponse(id);
  }

  /**
   * Đánh dấu thông báo của 1 lịch hẹn là đã đọc trong DB
   */
  async markNotificationRead(id: string) {
    if (!/^\d+$/.test(id)) {
      throw new BadRequestException(`ID lịch hẹn "${id}" không hợp lệ.`);
    }

    const appt = await this.appointmentRepository.findOne({
      where: { id },
    });

    if (!appt) {
      throw new NotFoundException(`Lịch hẹn với ID "${id}" không tồn tại.`);
    }

    appt.isNotificationRead = 1;
    await this.appointmentRepository.save(appt);

    return {
      id: String(appt.id),
      isNotificationRead: true,
    };
  }

  /**
   * Đánh dấu tất cả thông báo lịch hẹn của khách hàng là đã đọc trong DB
   */
  async markAllNotificationsRead(customerId?: string) {
    const whereCondition: Record<string, any> = {};
    if (customerId && /^\d+$/.test(customerId)) {
      const resolvedId = await this.resolveCustomerId(customerId);
      whereCondition.customerId = resolvedId;
    }

    const result = await this.appointmentRepository.update(whereCondition, {
      isNotificationRead: 1,
    });

    return {
      updatedCount: result.affected ?? 0,
      isNotificationRead: true,
    };
  }

  /**
   * Nhân viên / Admin tư vấn tại quán & chốt lại kiểu tóc, danh sách dịch vụ thực tế, ghi chú tư vấn
   * Chỉ áp dụng khi lịch hẹn đang ở trạng thái PENDING hoặc CONFIRMED và chưa xuất hóa đơn
   */
  async updateConsultationServices(
    id: string,
    payload: {
      hairStyleId?: string | null;
      serviceIds?: string[];
      consultationNote?: string;
      aiTryOnResultId?: string | null;
    },
  ) {
    if (!/^\d+$/.test(id)) {
      throw new BadRequestException(`ID lịch hẹn "${id}" không hợp lệ.`);
    }

    const appt = await this.appointmentRepository.findOne({
      where: { id },
      relations: ['invoice', 'appointmentDetails'],
    });

    if (!appt) {
      throw new NotFoundException(`Lịch hẹn với ID "${id}" không tồn tại.`);
    }

    if (
      appt.status !== AppointmentStatus.PENDING &&
      appt.status !== AppointmentStatus.CONFIRMED
    ) {
      throw new BadRequestException(
        'Chỉ có thể tư vấn & chốt lại dịch vụ khi lịch hẹn đang Chờ xác nhận hoặc Đã xác nhận.',
      );
    }

    if (appt.invoice) {
      throw new BadRequestException(
        'Lịch hẹn đã có hóa đơn nên không thể thay đổi danh sách dịch vụ.',
      );
    }

    const cleanServiceIds = Array.from(
      new Set(
        (payload.serviceIds || [])
          .map((sid) => String(sid).trim())
          .filter((sid) => /^\d+$/.test(sid)),
      ),
    );

    if (cleanServiceIds.length === 0) {
      throw new BadRequestException(
        'Vui lòng chọn ít nhất một dịch vụ để chốt cho khách hàng.',
      );
    }

    const selectedServices = await this.serviceRepository.find({
      where: { id: In(cleanServiceIds) },
    });

    if (selectedServices.length === 0) {
      throw new BadRequestException('Không tìm thấy dịch vụ hợp lệ trong hệ thống.');
    }

    const totalDuration = selectedServices.reduce(
      (sum, svc) => sum + Number(svc.durationMinutes || 45),
      0,
    );
    const newTotalPrice = selectedServices.reduce(
      (sum, svc) => sum + Number(svc.price || 0),
      0,
    );

    const startMins = this.timeToMinutes(appt.startTime);
    const clampedEndMins = Math.min(23 * 60 + 55, startMins + Math.max(30, totalDuration));
    const endH = String(Math.floor(clampedEndMins / 60)).padStart(2, '0');
    const endM = String(clampedEndMins % 60).padStart(2, '0');
    appt.endTime = `${endH}:${endM}:00`;
    appt.totalPrice = newTotalPrice;

    if (payload.hairStyleId !== undefined) {
      appt.hairStyleId =
        payload.hairStyleId && /^\d+$/.test(String(payload.hairStyleId))
          ? String(payload.hairStyleId)
          : null;
    }

    if (payload.consultationNote !== undefined) {
      appt.consultationNote = payload.consultationNote.trim() || null;
    }

    if (payload.aiTryOnResultId !== undefined) {
      const rawTryOnId = payload.aiTryOnResultId
        ? String(payload.aiTryOnResultId).trim()
        : '';
      if (rawTryOnId.startsWith('draft_')) {
        const persisted =
          await this.aiTryOnResultsService?.persistDraftForCustomer(
            rawTryOnId,
            String(appt.customerId),
          );
        if (persisted) {
          appt.aiTryOnResultId = String(persisted.id);
        }
      } else if (/^\d+$/.test(rawTryOnId)) {
        appt.aiTryOnResultId = rawTryOnId;
      } else if (!rawTryOnId) {
        appt.aiTryOnResultId = null;
      }
    }

    await this.appointmentRepository.save(appt);

    // Ghi đè lại danh sách appointment_details theo dịch vụ đã chốt thực tế
    await this.appointmentDetailRepository.delete({ appointmentId: id });
    const newDetails = selectedServices.map((svc) =>
      this.appointmentDetailRepository.create({
        appointmentId: id,
        serviceId: String(svc.id),
        priceAtBooking: Number(svc.price || 0),
      }),
    );
    await this.appointmentDetailRepository.save(newDetails);

    return this.formatAppointmentResponse(id);
  }

  /**
   * Tự động tạo (hoặc lấy lại nếu đã có) hóa đơn UNPAID khi khách hàng bấm Thanh toán trên lịch hẹn COMPLETED
   */
  async ensureInvoiceForAppointment(id: string) {
    if (!/^\d+$/.test(id)) {
      throw new BadRequestException(`ID lịch hẹn "${id}" không hợp lệ.`);
    }

    const appt = await this.appointmentRepository.findOne({
      where: { id },
      relations: ['appointmentDetails', 'invoice', 'invoice.payments'],
    });
    if (!appt) {
      throw new NotFoundException(`Lịch hẹn với ID "${id}" không tồn tại.`);
    }
    if (appt.status !== AppointmentStatus.COMPLETED) {
      throw new BadRequestException(
        'Chỉ có thể tạo hóa đơn thanh toán khi lịch hẹn đã hoàn thành.',
      );
    }

    const subtotal =
      appt.appointmentDetails && appt.appointmentDetails.length > 0
        ? appt.appointmentDetails.reduce(
            (sum, d) => sum + Number(d.priceAtBooking || 0),
            0,
          )
        : Number(appt.totalPrice || 0);

    let inv = appt.invoice;
    if (!inv) {
      const created = this.invoiceRepository.create({
        appointmentId: String(appt.id),
        amount: Math.max(0, Number(appt.totalPrice || subtotal)),
        paymentStatus: PaymentStatus.UNPAID,
        paidAt: null,
      });
      inv = await this.invoiceRepository.save(created);
      inv.payments = [];
    }

    const finalAmount = Number(inv.amount || 0);
    return {
      id: String(inv.id),
      subtotal,
      discount: Math.max(0, subtotal - finalAmount),
      amount: finalAmount,
      paymentStatus: inv.paymentStatus,
      paidAt: inv.paidAt,
      payments: (inv.payments || []).map((p) => ({
        id: String(p.id),
        amount: Number(p.amount || 0),
        paymentMethod: p.paymentMethod,
        transactionCode: p.transactionCode || null,
      })),
    };
  }
}

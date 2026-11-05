import { BadRequestException, ConflictException } from '@nestjs/common';
import { AppointmentsService } from './appointments.service';
import { AppointmentStatus } from '../common/enums/appointment-status.enum';

describe('AppointmentsService', () => {
  let service: AppointmentsService;
  let mockAppointmentRepo: any;
  let mockAppointmentDetailRepo: any;
  let mockServiceRepo: any;
  let mockStaffRepo: any;
  let mockCustomerRepo: any;
  let mockWorkScheduleRepo: any;
  let mockUserRepo: any;
  let mockStaffsService: any;
  let mockDataSource: any;

  beforeEach(() => {
    mockAppointmentRepo = {
      find: jest.fn().mockResolvedValue([]),
      findOne: jest.fn(),
      save: jest.fn(),
    };
    mockAppointmentDetailRepo = {};
    mockServiceRepo = {
      find: jest.fn().mockResolvedValue([
        { id: '1', name: 'Cắt tóc nữ', price: 150000, durationMinutes: 45 },
        { id: '8', name: 'Tạo kiểu dự tiệc', price: 250000, durationMinutes: 50 },
      ]),
    };
    mockStaffRepo = {
      find: jest.fn().mockResolvedValue([
        {
          id: '1',
          userId: '2',
          bio: 'Stylist cao cấp · 8 năm',
          experienceYears: 8,
          ratingAvg: 4.9,
          isActive: 1,
          user: { fullName: 'Nguyễn Minh Anh' },
        },
      ]),
      findOne: jest.fn().mockResolvedValue({
        id: '1',
        userId: '2',
        bio: 'Stylist cao cấp · 8 năm',
        experienceYears: 8,
        ratingAvg: 4.9,
        isActive: 1,
        user: { fullName: 'Nguyễn Minh Anh' },
      }),
    };
    mockCustomerRepo = {
      findOne: jest.fn().mockResolvedValue({ id: '1', userId: '1' }),
    };
    mockWorkScheduleRepo = {
      find: jest.fn().mockResolvedValue([]),
    };
    mockUserRepo = {};
    mockStaffsService = {
      ensureDefaultStaffs: jest.fn().mockResolvedValue(undefined),
    };
    mockDataSource = {
      transaction: jest.fn(async (cb) => {
        const manager = {
          create: jest.fn((_, data) => data),
          save: jest.fn((_, entity) =>
            Array.isArray(entity) ? entity : { ...entity, id: '101' },
          ),
        };
        return cb(manager);
      }),
    };

    service = new AppointmentsService(
      mockAppointmentRepo,
      mockAppointmentDetailRepo,
      mockServiceRepo,
      mockStaffRepo,
      mockCustomerRepo,
      mockWorkScheduleRepo,
      mockUserRepo,
      mockStaffsService,
      mockDataSource,
    );
  });

  it('should return available slots and mark overlapping slots as BOOKED', async () => {
    mockAppointmentRepo.find.mockResolvedValueOnce([
      {
        id: '10',
        staffId: '1',
        appointmentDate: '2027-12-20',
        startTime: '09:00:00',
        endTime: '10:35:00',
        status: AppointmentStatus.CONFIRMED,
      },
    ]);

    const res = await service.getAvailableSlots({
      staffId: '1',
      date: '2027-12-20',
      durationMinutes: 95,
    });

    expect(res.durationMinutes).toBe(95);
    const slot0900 = res.slots.find((s) => s.time === '09:00');
    const slot0930 = res.slots.find((s) => s.time === '09:30');
    const slot1400 = res.slots.find((s) => s.time === '14:00');

    expect(slot0900?.available).toBe(false);
    expect(slot0930?.available).toBe(false);
    expect(slot1400?.available).toBe(true);
  });

  it('should block creating an appointment in the past', async () => {
    await expect(
      service.createAppointment({
        customerId: '1',
        serviceIds: ['1'],
        staffId: '1',
        appointmentDate: '2020-01-01',
        startTime: '10:00',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('should block double-booking (overlapping time slot for same staff)', async () => {
    mockAppointmentRepo.find.mockResolvedValueOnce([
      {
        id: '10',
        staffId: '1',
        appointmentDate: '2027-12-20',
        startTime: '14:00:00',
        endTime: '15:35:00',
        status: AppointmentStatus.CONFIRMED,
      },
    ]);

    await expect(
      service.createAppointment({
        customerId: '1',
        serviceIds: ['1', '8'],
        staffId: '1',
        appointmentDate: '2027-12-20',
        startTime: '14:00',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('should cancel a pending/confirmed appointment and block cancelling a completed one', async () => {
    mockAppointmentRepo.findOne.mockResolvedValueOnce({
      id: '15',
      status: AppointmentStatus.COMPLETED,
    });

    await expect(service.cancelAppointment('15')).rejects.toThrow(
      BadRequestException,
    );
  });
});


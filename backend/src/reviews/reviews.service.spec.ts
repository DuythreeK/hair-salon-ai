import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { ReviewsService } from './reviews.service';
import { Review } from './entities/review.entity';
import { Appointment } from '../appointments/entities/appointment.entity';
import { Staff } from '../staffs/entities/staff.entity';
import { Service } from '../services/entities/service.entity';
import { Customer } from '../customers/entities/customer.entity';
import { AppointmentStatus } from '../common/enums/appointment-status.enum';

describe('ReviewsService', () => {
  let service: ReviewsService;
  let reviewRepo: any;
  let appointmentRepo: any;
  let staffRepo: any;
  let serviceRepo: any;
  let customerRepo: any;

  beforeEach(async () => {
    reviewRepo = {
      findOne: jest.fn(),
      find: jest.fn(),
      create: jest.fn((dto) => ({ id: '1', ...dto })),
      save: jest.fn((entity) => Promise.resolve({ id: '1', ...entity, createdAt: new Date() })),
      query: jest.fn().mockResolvedValue([]),
    };

    appointmentRepo = {
      findOne: jest.fn(),
      save: jest.fn(),
    };

    staffRepo = {
      findOne: jest.fn(),
      update: jest.fn().mockResolvedValue({ affected: 1 }),
    };

    serviceRepo = {
      findOne: jest.fn(),
      update: jest.fn().mockResolvedValue({ affected: 1 }),
      query: jest.fn().mockResolvedValue([]),
    };

    customerRepo = {
      findOne: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ReviewsService,
        { provide: getRepositoryToken(Review), useValue: reviewRepo },
        { provide: getRepositoryToken(Appointment), useValue: appointmentRepo },
        { provide: getRepositoryToken(Staff), useValue: staffRepo },
        { provide: getRepositoryToken(Service), useValue: serviceRepo },
        { provide: getRepositoryToken(Customer), useValue: customerRepo },
      ],
    }).compile();

    service = module.get<ReviewsService>(ReviewsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('createReview constraints', () => {
    it('Chặn đánh giá lịch hẹn chưa hoàn thành (ví dụ: PENDING hoặc CONFIRMED)', async () => {
      appointmentRepo.findOne.mockResolvedValue({
        id: '101',
        status: AppointmentStatus.PENDING,
        customerId: '1',
      });

      await expect(
        service.createReview({
          appointmentId: '101',
          serviceRating: 5,
          staffRating: 5,
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('Chặn đánh giá lịch hẹn của người khác', async () => {
      appointmentRepo.findOne.mockResolvedValue({
        id: '102',
        status: AppointmentStatus.COMPLETED,
        customerId: '2', // Của khách hàng ID 2
      });
      customerRepo.findOne.mockResolvedValue({ id: '1' }); // Người gửi là ID 1

      await expect(
        service.createReview({
          appointmentId: '102',
          customerId: '1',
          serviceRating: 5,
          staffRating: 5,
        }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('Chặn đánh giá lặp lại (mỗi lịch chỉ được đánh giá 1 lần)', async () => {
      appointmentRepo.findOne.mockResolvedValue({
        id: '103',
        status: AppointmentStatus.COMPLETED,
        customerId: '1',
        review: { id: '99' }, // Đã có review liên kết
      });

      await expect(
        service.createReview({
          appointmentId: '103',
          customerId: '1',
          serviceRating: 5,
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('Gửi đánh giá thành công khi thỏa mãn toàn bộ tiêu chí', async () => {
      appointmentRepo.findOne.mockResolvedValue({
        id: '104',
        status: AppointmentStatus.COMPLETED,
        customerId: '1',
        staffId: '4',
        appointmentDate: '2026-10-02',
        appointmentDetails: [{ serviceId: '3', service: { name: 'Uốn tóc' } }],
        staff: { id: '4', user: { fullName: 'Vũ Ngọc Lan' } },
        customer: { id: '1', user: { fullName: 'Nguyễn Thị Mai' } },
        review: null,
      });

      reviewRepo.findOne.mockResolvedValue(null);
      customerRepo.findOne.mockResolvedValue({ id: '1' });

      // Mock query AVG
      reviewRepo.query.mockImplementation((sql: string) => {
        if (sql.includes('staffId')) {
          return Promise.resolve([{ avgRating: 4.9, count: 5 }]);
        }
        if (sql.includes('serviceId')) {
          return Promise.resolve([{ avgRating: 4.8, count: 12 }]);
        }
        return Promise.resolve([]);
      });

      const result = await service.createReview({
        appointmentId: '104',
        customerId: '1',
        serviceRating: 5,
        staffRating: 4,
        tags: ['Tận tâm', 'Đúng giờ'],
        comment: 'Tóc uốn rất đẹp, đúng ý mình. Chị Lan tư vấn rất kỹ...',
      });

      expect(result.success).toBe(true);
      expect(result.data.serviceRating).toBe(5);
      expect(result.data.staffRating).toBe(4);
      expect(result.data.tags).toContain('Tận tâm');
      expect(staffRepo.update).toHaveBeenCalledWith('4', { ratingAvg: 4.9 });
      expect(serviceRepo.update).toHaveBeenCalledWith('3', {
        ratingAvg: 4.8,
        reviewCount: 12,
      });
    });
  });
});


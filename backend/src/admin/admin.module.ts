import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';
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

@Module({
  imports: [
    TypeOrmModule.forFeature([
      User,
      Customer,
      Staff,
      WorkSchedule,
      Appointment,
      AppointmentDetail,
      Service,
      ServicePriceHistory,
      HairStyle,
      StaffSkill,
      Invoice,
      Payment,
      Review,
    ]),
  ],
  controllers: [AdminController],
  providers: [AdminService],
  exports: [AdminService],
})
export class AdminModule {}

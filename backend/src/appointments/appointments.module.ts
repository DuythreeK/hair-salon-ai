import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppointmentsController } from './appointments.controller';
import { AppointmentsService } from './appointments.service';
import { Appointment } from './entities/appointment.entity';
import { AppointmentDetail } from '../appointment-details/entities/appointment-detail.entity';
import { Service } from '../services/entities/service.entity';
import { Staff } from '../staffs/entities/staff.entity';
import { Customer } from '../customers/entities/customer.entity';
import { WorkSchedule } from '../work-schedules/entities/work-schedule.entity';
import { HairStyle } from '../hair-styles/entities/hair-style.entity';
import { User } from '../users/entities/user.entity';
import { Invoice } from '../invoices/entities/invoice.entity';
import { StaffsModule } from '../staffs/staffs.module';
import { AITryOnResultsModule } from '../ai-try-on-results/ai-try-on-results.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Appointment,
      AppointmentDetail,
      Service,
      Staff,
      Customer,
      WorkSchedule,
      HairStyle,
      User,
      Invoice,
    ]),
    StaffsModule,
    AITryOnResultsModule,
  ],
  controllers: [AppointmentsController],
  providers: [AppointmentsService],
  exports: [AppointmentsService, TypeOrmModule],
})
export class AppointmentsModule {}

import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { StaffsController } from './staffs.controller';
import { StaffsService } from './staffs.service';
import { Staff } from './entities/staff.entity';
import { User } from '../users/entities/user.entity';
import { StaffSkill } from '../staff-skills/entities/staff-skill.entity';
import { Service } from '../services/entities/service.entity';
import { HairStyle } from '../hair-styles/entities/hair-style.entity';
import { Appointment } from '../appointments/entities/appointment.entity';
import { WorkSchedule } from '../work-schedules/entities/work-schedule.entity';
import { Review } from '../reviews/entities/review.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Staff,
      User,
      StaffSkill,
      Service,
      HairStyle,
      Appointment,
      WorkSchedule,
      Review,
    ]),
  ],
  controllers: [StaffsController],
  providers: [StaffsService],
  exports: [StaffsService, TypeOrmModule],
})
export class StaffsModule {}

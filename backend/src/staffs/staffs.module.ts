import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { StaffsController } from './staffs.controller';
import { StaffsService } from './staffs.service';
import { Staff } from './entities/staff.entity';
import { StaffSkill } from '../staff-skills/entities/staff-skill.entity';
import { Review } from '../reviews/entities/review.entity';
import { Appointment } from '../appointments/entities/appointment.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([Staff, StaffSkill, Review, Appointment]),
  ],
  controllers: [StaffsController],
  providers: [StaffsService],
  exports: [StaffsService, TypeOrmModule],
})
export class StaffsModule {}

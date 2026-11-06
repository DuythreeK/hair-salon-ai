import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ReviewsController } from './reviews.controller';
import { ReviewsService } from './reviews.service';
import { Review } from './entities/review.entity';
<<<<<<< HEAD
import { Appointment } from '../appointments/entities/appointment.entity';
import { Staff } from '../staffs/entities/staff.entity';
import { Service } from '../services/entities/service.entity';
import { Customer } from '../customers/entities/customer.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Review,
      Appointment,
      Staff,
      Service,
      Customer,
    ]),
  ],
=======

@Module({
  imports: [TypeOrmModule.forFeature([Review])],
>>>>>>> origin/dev
  controllers: [ReviewsController],
  providers: [ReviewsService],
  exports: [ReviewsService, TypeOrmModule],
})
<<<<<<< HEAD
export class ReviewsModule { }
=======
export class ReviewsModule {}
>>>>>>> origin/dev

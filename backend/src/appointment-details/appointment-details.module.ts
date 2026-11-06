import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppointmentDetailsController } from './appointment-details.controller';
import { AppointmentDetailsService } from './appointment-details.service';
import { AppointmentDetail } from './entities/appointment-detail.entity';

@Module({
  imports: [TypeOrmModule.forFeature([AppointmentDetail])],
  controllers: [AppointmentDetailsController],
  providers: [AppointmentDetailsService],
  exports: [AppointmentDetailsService, TypeOrmModule],
})
export class AppointmentDetailsModule {}

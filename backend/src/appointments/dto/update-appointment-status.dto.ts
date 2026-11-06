import { IsEnum, IsNotEmpty } from 'class-validator';
import { AppointmentStatus } from '../../common/enums/appointment-status.enum';

export class UpdateAppointmentStatusDto {
  @IsNotEmpty({ message: 'Trạng thái không được để trống' })
  @IsEnum(AppointmentStatus, {
    message: 'Trạng thái lịch hẹn không hợp lệ (PENDING, CONFIRMED, COMPLETED, CANCELLED)',
  })
  status: AppointmentStatus;
}


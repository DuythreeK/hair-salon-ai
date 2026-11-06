import {
  IsArray,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  IsNumber,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';

export class CreateAppointmentDto {
  @IsOptional()
  @IsString()
  customerId?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  serviceIds?: string[];

  @IsOptional()
  @IsString()
  serviceId?: string;

  @IsOptional()
  @IsString()
  staffId?: string;

  @IsOptional()
  @IsString()
  hairStyleId?: string | null;

  @IsNotEmpty({ message: 'Ngày hẹn (appointmentDate) không được để trống' })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'Ngày hẹn phải có định dạng YYYY-MM-DD',
  })
  appointmentDate: string;

  @IsNotEmpty({ message: 'Giờ bắt đầu (startTime) không được để trống' })
  @Matches(/^\d{2}:\d{2}(:\d{2})?$/, {
    message: 'Giờ bắt đầu phải có định dạng HH:mm',
  })
  startTime: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  discountAmount?: number;

  @IsOptional()
  @IsString()
  note?: string;
}


import {
  IsNotEmpty,
  IsInt,
  Min,
  Max,
  IsOptional,
  IsString,
} from 'class-validator';

export class CreateReviewDto {
  @IsNotEmpty({ message: 'Vui lòng cung cấp mã lịch hẹn (appointmentId).' })
  appointmentId: string | number;

  @IsOptional()
  customerId?: string | number;

  @IsOptional()
  @IsInt({ message: 'Đánh giá dịch vụ phải là số nguyên từ 1 đến 5 sao.' })
  @Min(1, { message: 'Đánh giá dịch vụ tối thiểu là 1 sao.' })
  @Max(5, { message: 'Đánh giá dịch vụ tối đa là 5 sao.' })
  serviceRating?: number;

  @IsOptional()
  @IsInt({ message: 'Đánh giá nhân viên phải là số nguyên từ 1 đến 5 sao.' })
  @Min(1, { message: 'Đánh giá nhân viên tối thiểu là 1 sao.' })
  @Max(5, { message: 'Đánh giá nhân viên tối đa là 5 sao.' })
  staffRating?: number;

  @IsOptional()
  @IsInt({ message: 'Số sao đánh giá phải là số nguyên từ 1 đến 5 sao.' })
  @Min(1, { message: 'Số sao tối thiểu là 1.' })
  @Max(5, { message: 'Số sao tối đa là 5.' })
  rating?: number;

  @IsOptional()
  tags?: string[] | string;

  @IsOptional()
  @IsString({ message: 'Nhận xét phải là chuỗi ký tự.' })
  comment?: string;

  @IsOptional()
  serviceId?: string | number;

  @IsOptional()
  staffId?: string | number;
}


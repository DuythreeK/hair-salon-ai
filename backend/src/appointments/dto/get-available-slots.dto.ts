import { IsNotEmpty, IsOptional, IsString, Matches, IsNumber, Min } from 'class-validator';
import { Type } from 'class-transformer';

export class GetAvailableSlotsQueryDto {
  @IsOptional()
  @IsString()
  staffId?: string;

  @IsNotEmpty({ message: 'Vui lòng truyền ngày cần kiểm tra (date: YYYY-MM-DD)' })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'Ngày kiểm tra phải có định dạng YYYY-MM-DD',
  })
  date: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(15)
  durationMinutes?: number;

  @IsOptional()
  @IsString()
  serviceIds?: string;
}


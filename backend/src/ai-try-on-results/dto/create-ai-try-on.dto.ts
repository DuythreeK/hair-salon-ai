import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsBoolean,
  IsObject,
  MaxLength,
  Equals,
} from 'class-validator';
import { Transform } from 'class-transformer';

export class UploadPortraitDto {
  @IsOptional()
  @IsString()
  imageBase64?: string;

  @IsOptional()
  @IsString()
  mimeType?: string;
}

export class CreateAITryOnDto {
  @IsString()
  @IsNotEmpty({ message: 'Vui lòng chọn kiểu tóc muốn thử (hairStyleId không được để trống).' })
  hairStyleId: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  imageKey?: string;

  @IsOptional()
  @IsString()
  imageBase64?: string;

  @Transform(({ value }) => value === true || value === 'true' || value === 1 || value === '1')
  @IsBoolean({ message: 'Trường xác nhận đồng ý sử dụng ảnh (consentGiven) không hợp lệ.' })
  @Equals(true, {
    message: 'Bạn cần đồng ý cho phép sử dụng ảnh cá nhân để xử lý bằng AI.',
  })
  consentGiven: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(150)
  hairStyleName?: string;

  @IsOptional()
  @IsString()
  customerId?: string;

  @IsOptional()
  @IsObject()
  customizationOptions?: Record<string, string>;
}

export class GetTryOnHistoryQueryDto {
  @IsOptional()
  @IsString()
  savedOnly?: string;

  @IsOptional()
  @IsString()
  customerId?: string;
}

export class SignedMediaQueryDto {
  @IsOptional()
  @IsString()
  uid?: string;

  @IsOptional()
  @IsString()
  expires?: string;

  @IsOptional()
  @IsString()
  sig?: string;
}

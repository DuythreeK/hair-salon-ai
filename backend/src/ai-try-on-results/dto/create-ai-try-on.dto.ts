import { IsString, IsNotEmpty, IsOptional, MaxLength } from 'class-validator';

export class CreateAITryOnDto {
  @IsOptional()
  @IsString()
  customerId?: string;

  @IsString()
  @IsNotEmpty({ message: 'hairStyleId không được để trống.' })
  hairStyleId: string;

  @IsOptional()
  @IsString()
  @MaxLength(150)
  hairStyleName?: string;

  @IsOptional()
  @IsString()
  originalImageUrl?: string;

  @IsOptional()
  @IsString()
  imageBase64?: string;
}

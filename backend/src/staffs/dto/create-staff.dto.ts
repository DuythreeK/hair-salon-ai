import { IsNotEmpty, IsOptional, IsString, IsInt, Min, Max, IsArray } from 'class-validator';

export class CreateStaffDto {
  @IsNotEmpty()
  @IsString()
  userId: string;

  @IsOptional()
  @IsString()
  bio?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  experienceYears?: number = 0;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  hairStyleIds?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  serviceIds?: string[];
}

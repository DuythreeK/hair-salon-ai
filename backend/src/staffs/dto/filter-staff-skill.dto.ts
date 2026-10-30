import { IsOptional, IsString } from 'class-validator';

export class FilterStaffSkillDto {
  @IsOptional()
  @IsString()
  hairStyleId?: string;

  @IsOptional()
  @IsString()
  serviceId?: string;
}

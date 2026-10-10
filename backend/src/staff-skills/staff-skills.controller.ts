import { Controller } from '@nestjs/common';
import { StaffSkillsService } from './staff-skills.service';

@Controller('staff-skills')
export class StaffSkillsController {
  constructor(private readonly staffSkillsService: StaffSkillsService) {}
}

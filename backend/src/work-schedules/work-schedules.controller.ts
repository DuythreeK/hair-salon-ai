import { Controller } from '@nestjs/common';
import { WorkSchedulesService } from './work-schedules.service';

@Controller('work-schedules')
export class WorkSchedulesController {
  constructor(private readonly workSchedulesService: WorkSchedulesService) {}
}

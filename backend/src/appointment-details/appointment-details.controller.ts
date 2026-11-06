import { Controller } from '@nestjs/common';
import { AppointmentDetailsService } from './appointment-details.service';

@Controller('appointment-details')
export class AppointmentDetailsController {
  constructor(
    private readonly appointmentDetailsService: AppointmentDetailsService,
  ) {}
}

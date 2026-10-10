import { Controller } from '@nestjs/common';
import { HairStylesService } from './hair-styles.service';

@Controller('hair-styles')
export class HairStylesController {
  constructor(private readonly hairStylesService: HairStylesService) {}
}

import { Controller } from '@nestjs/common';
import { HairstylesService } from './hairstyles.service';

@Controller('hairstyles')
export class HairstylesController {
  constructor(private readonly hairstylesService: HairstylesService) {}
}

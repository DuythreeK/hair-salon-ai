import { Controller } from '@nestjs/common';
import { AiHairstyleTryOnService } from './ai-hairstyle-try-on.service';

@Controller('ai-hairstyle-try-on')
export class AiHairstyleTryOnController {
  constructor(private readonly aiHairstyleTryOnService: AiHairstyleTryOnService) {}
}

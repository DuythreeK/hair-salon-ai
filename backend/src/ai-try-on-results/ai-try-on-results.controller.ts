import { Controller } from '@nestjs/common';
import { AITryOnResultsService } from './ai-try-on-results.service';

@Controller('ai-try-on-results')
export class AITryOnResultsController {
  constructor(
    private readonly aiTryOnResultsService: AITryOnResultsService,
  ) {}
}

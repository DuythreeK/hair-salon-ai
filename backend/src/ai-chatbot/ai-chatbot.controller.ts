import { Controller } from '@nestjs/common';
import { AiChatbotService } from './ai-chatbot.service';

@Controller('ai-chatbot')
export class AiChatbotController {
  constructor(private readonly aiChatbotService: AiChatbotService) {}
}

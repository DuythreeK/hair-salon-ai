import { Controller, Post, Body, Get, Param } from '@nestjs/common';
import { ChatMessagesService } from './chat-messages.service';

export class SendChatMessageDto {
  customerId: string;
  sessionId: string;
  content: string;
}

@Controller('chat-messages')
export class ChatMessagesController {
  constructor(private readonly chatMessagesService: ChatMessagesService) {}

  /**
   * POST /chat-messages/send
   * Khách chat với AI Stylist (Google Gemini API)
   */
  @Post('send')
  async sendMessage(@Body() dto: SendChatMessageDto) {
    return this.chatMessagesService.sendMessage(
      dto.customerId || '1',
      dto.sessionId || 'default-session',
      dto.content,
    );
  }

  /**
   * GET /chat-messages/session/:sessionId
   * Lấy lịch sử hội thoại
   */
  @Get('session/:sessionId')
  async getSessionMessages(@Param('sessionId') sessionId: string) {
    return this.chatMessagesService.getSessionMessages(sessionId);
  }
}

import { Controller, Post, Body, Get, Param, Query, BadRequestException } from '@nestjs/common';
import { ChatMessagesService } from './chat-messages.service';
import { SendChatMessageDto } from './dto/send-chat-message.dto';
import { randomUUID } from 'crypto';

@Controller('chat-messages')
export class ChatMessagesController {
  constructor(private readonly chatMessagesService: ChatMessagesService) {}

  /**
   * POST /chat-messages/send
   * Khách chat với AI Stylist (Google Gemini API) + gợi ý kiểu tóc & dịch vụ
   */
  @Post('send')
  async sendMessage(@Body() dto: SendChatMessageDto) {
    if (!dto.content?.trim()) {
      throw new BadRequestException('Nội dung tin nhắn không được để trống.');
    }

    const customerId = dto.customerId;
    // Tự động sinh sessionId nếu client không cung cấp
    const sessionId = dto.sessionId ?? randomUUID();

    return this.chatMessagesService.sendMessage(customerId, sessionId, dto.content.trim());
  }

  /**
   * GET /chat-messages/history?customerId=1
   * Lấy lịch sử hội thoại gần nhất của khách hàng
   */
  @Get('history')
  async getCustomerHistory(@Query('customerId') customerId?: string) {
    return this.chatMessagesService.getLatestCustomerHistory(customerId);
  }

  /**
   * GET /chat-messages/session/:sessionId
   * Lấy lịch sử hội thoại theo sessionId
   */
  @Get('session/:sessionId')
  async getSessionMessages(@Param('sessionId') sessionId: string) {
    return this.chatMessagesService.getSessionMessages(sessionId);
  }
}

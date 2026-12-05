import {
  Controller,
  Post,
  Body,
  Get,
  Param,
  Query,
  Res,
  BadRequestException,
} from '@nestjs/common';
import type { Response } from 'express';
import { ChatMessagesService } from './chat-messages.service';
import { SendChatMessageDto } from './dto/send-chat-message.dto';
import { randomUUID } from 'crypto';

@Controller('chat-messages')
export class ChatMessagesController {
  constructor(private readonly chatMessagesService: ChatMessagesService) {}

  /**
   * POST /chat-messages/send
   * Khách chat với AI Stylist (Google Gemini API) + tổng hợp thông tin & gợi ý kiểu tóc/dịch vụ thực tế
   */
  @Post('send')
  async sendMessage(@Body() dto: SendChatMessageDto) {
    if (!dto.content?.trim()) {
      throw new BadRequestException('Nội dung tin nhắn không được để trống.');
    }

    const customerId = dto.customerId;
    const sessionId = dto.sessionId ?? randomUUID();

    return this.chatMessagesService.sendMessage(
      customerId,
      sessionId,
      dto.content.trim(),
    );
  }

  /**
   * POST /chat-messages/send-stream
   * Streaming SSE phản hồi từng đoạn từ Google Gemini AI Stylist
   */
  @Post('send-stream')
  async sendMessageStream(
    @Body() dto: SendChatMessageDto,
    @Res() res: Response,
  ) {
    if (!dto.content?.trim()) {
      throw new BadRequestException('Nội dung tin nhắn không được để trống.');
    }

    const customerId = dto.customerId;
    const sessionId = dto.sessionId ?? randomUUID();

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    try {
      for await (const event of this.chatMessagesService.streamMessage(
        customerId,
        sessionId,
        dto.content.trim(),
      )) {
        res.write(`data: ${JSON.stringify(event)}\n\n`);
      }
    } catch (error: any) {
      res.write(
        `data: ${JSON.stringify({
          type: 'error',
          message: error?.message || 'Có lỗi xảy ra khi xử lý tin nhắn.',
        })}\n\n`,
      );
    } finally {
      res.end();
    }
  }

  /**
   * GET /chat-messages/history?customerId=1
   * Lấy lịch sử hội thoại gần nhất theo từng khách hàng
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

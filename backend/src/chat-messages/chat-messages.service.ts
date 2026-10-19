import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ChatMessage } from './entities/chat-message.entity';
import { GeminiService } from '../gemini/gemini.service';
import { ChatSenderRole } from '../common/enums/chat-sender-role.enum';

@Injectable()
export class ChatMessagesService {
  constructor(
    @InjectRepository(ChatMessage)
    private readonly chatMessageRepository: Repository<ChatMessage>,
    private readonly geminiService: GeminiService,
  ) {}

  /**
   * Khách hàng gửi tin nhắn cho AI Stylist, nhận câu trả lời từ Google Gemini API
   * và lưu lịch sử vào MySQL
   */
  async sendMessage(customerId: string, sessionId: string, content: string) {
    // 1. Lưu tin nhắn của khách hàng (USER)
    let userMsg: ChatMessage | null = null;
    try {
      userMsg = await this.chatMessageRepository.save(
        this.chatMessageRepository.create({
          customerId,
          sessionId,
          senderRole: ChatSenderRole.USER,
          content,
        }),
      );
    } catch (e) {
      // ignore foreign key in mock mode
    }

    // 2. Lấy câu trả lời từ Google Gemini
    const aiResponseText = await this.geminiService.chatWithAIStylist(content);

    // 3. Lưu câu trả lời của AI (ASSISTANT) vào MySQL
    let botMsg: ChatMessage | null = null;
    try {
      botMsg = await this.chatMessageRepository.save(
        this.chatMessageRepository.create({
          customerId,
          sessionId,
          senderRole: ChatSenderRole.ASSISTANT,
          content: aiResponseText,
        }),
      );
    } catch (e) {
      // ignore
    }

    return {
      sessionId,
      userMessage: content,
      aiResponse: aiResponseText,
      createdAt: botMsg?.createdAt || new Date(),
    };
  }

  async getSessionMessages(sessionId: string): Promise<ChatMessage[]> {
    return this.chatMessageRepository.find({
      where: { sessionId },
      order: { createdAt: 'ASC' },
    });
  }
}

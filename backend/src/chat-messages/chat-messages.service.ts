import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ChatMessage } from './entities/chat-message.entity';
import { HairStyle } from '../hair-styles/entities/hair-style.entity';
import { Service } from '../services/entities/service.entity';
import { GeminiService } from '../gemini/gemini.service';
import { ChatSenderRole } from '../common/enums/chat-sender-role.enum';

export interface ChatSuggestionItem {
  id: string;
  type: 'hairstyle' | 'service';
  name: string;
  subtitle: string;
  price: number;
  durationMinutes?: number;
  imageUrl?: string | null;
}

@Injectable()
export class ChatMessagesService {
  private readonly logger = new Logger(ChatMessagesService.name);

  constructor(
    @InjectRepository(ChatMessage)
    private readonly chatMessageRepository: Repository<ChatMessage>,
    @InjectRepository(HairStyle)
    private readonly hairStyleRepository: Repository<HairStyle>,
    @InjectRepository(Service)
    private readonly serviceRepository: Repository<Service>,
    private readonly geminiService: GeminiService,
  ) {}

  /**
   * Gợi ý kiểu tóc & dịch vụ phù hợp dựa trên nội dung hội thoại
   */
  private async buildSuggestions(
    userContent: string,
    aiResponse: string,
  ): Promise<{ hairStyles: ChatSuggestionItem[]; services: ChatSuggestionItem[] }> {
    const combined = `${userContent} ${aiResponse}`.toLowerCase();
    const hairStyles: ChatSuggestionItem[] = [];
    const services: ChatSuggestionItem[] = [];

    try {
      const dbHairStyles = await this.hairStyleRepository.find({ take: 12 });
      const matchedHairStyles = dbHairStyles.filter((hs) => {
        const nameLower = hs.name.toLowerCase();
        const descLower = (hs.description || '').toLowerCase();
        if (combined.includes(nameLower)) return true;
        if (combined.includes('nam') && hs.genderCategory === 'MALE') return true;
        if (combined.includes('nữ') && hs.genderCategory === 'FEMALE') return true;
        if (combined.includes('tròn') && (nameLower.includes('layer') || nameLower.includes('sóng'))) return true;
        if (combined.includes('ngắn') && (nameLower.includes('bob') || nameLower.includes('pixie') || nameLower.includes('fade'))) return true;
        if (combined.includes('uốn') && (nameLower.includes('uốn') || descLower.includes('uốn'))) return true;
        return false;
      });

      const chosenHair = (matchedHairStyles.length > 0 ? matchedHairStyles : dbHairStyles).slice(0, 2);
      for (const hs of chosenHair) {
        hairStyles.push({
          id: String(hs.id),
          type: 'hairstyle',
          name: hs.name,
          subtitle: `${hs.genderCategory === 'MALE' ? 'Nam' : hs.genderCategory === 'FEMALE' ? 'Nữ' : 'Unisex'} · Phù hợp gương mặt`,
          price: 150000,
          imageUrl: hs.imageUrl || null,
        });
      }
    } catch (e) {
      this.logger.warn('Could not load hairstyle suggestions from DB:', e);
    }

    try {
      const dbServices = await this.serviceRepository.find({ take: 12 });
      const matchedServices = dbServices.filter((svc) => {
        const nameLower = svc.name.toLowerCase();
        if (combined.includes(nameLower)) return true;
        if (combined.includes('uốn') && nameLower.includes('uốn')) return true;
        if (combined.includes('nhuộm') && nameLower.includes('nhuộm')) return true;
        if ((combined.includes('phục hồi') || combined.includes('hư tổn') || combined.includes('dưỡng')) && nameLower.includes('phục hồi')) return true;
        if (combined.includes('gội') && nameLower.includes('gội')) return true;
        if (combined.includes('cắt') && nameLower.includes('cắt')) return true;
        return false;
      });

      const chosenSvc = (matchedServices.length > 0 ? matchedServices : dbServices).slice(0, 2);
      for (const svc of chosenSvc) {
        services.push({
          id: String(svc.id),
          type: 'service',
          name: svc.name,
          subtitle: `${svc.durationMinutes || 45} phút`,
          price: Number(svc.price || 0),
          durationMinutes: Number(svc.durationMinutes || 45),
          imageUrl: svc.imageUrl || null,
        });
      }
    } catch (e) {
      this.logger.warn('Could not load service suggestions from DB:', e);
    }

    return { hairStyles, services };
  }

  /**
   * Khách hàng gửi tin nhắn cho AI Stylist, nhận câu trả lời từ Google Gemini API
   * và lưu lịch sử vào MySQL
   */
  async sendMessage(customerId: string | undefined, sessionId: string, content: string) {
    let recentContext = '';
    try {
      const prevMessages = await this.chatMessageRepository.find({
        where: { sessionId },
        order: { createdAt: 'DESC' },
        take: 4,
      });
      if (prevMessages.length > 0) {
        recentContext = prevMessages
          .reverse()
          .map((m) => `${m.senderRole === ChatSenderRole.USER ? 'Khách' : 'AI'}: ${m.content}`)
          .join('\n');
      }
    } catch {
      // Ignore context load failure in mock mode
    }

    // 1. Lưu tin nhắn của khách hàng (USER)
    let userMsg: ChatMessage | null = null;
    try {
      if (customerId) {
        userMsg = await this.chatMessageRepository.save(
          this.chatMessageRepository.create({
            customerId,
            sessionId,
            senderRole: ChatSenderRole.USER,
            content,
          }),
        );
      }
    } catch (e) {
      this.logger.warn('Failed to save user message to DB (mock/FK mode):', e);
    }

    // 2. Lấy câu trả lời từ Google Gemini
    const aiResponseText = await this.geminiService.chatWithAIStylist(content, recentContext);

    // 3. Lưu câu trả lời của AI (ASSISTANT) vào MySQL
    let botMsg: ChatMessage | null = null;
    try {
      if (customerId) {
        botMsg = await this.chatMessageRepository.save(
          this.chatMessageRepository.create({
            customerId,
            sessionId,
            senderRole: ChatSenderRole.ASSISTANT,
            content: aiResponseText,
          }),
        );
      }
    } catch (e) {
      this.logger.warn('Failed to save AI response to DB (mock/FK mode):', e);
    }

    // 4. Tạo thẻ gợi ý kiểu tóc & dịch vụ đi kèm
    const suggestions = await this.buildSuggestions(content, aiResponseText);

    return {
      id: botMsg?.id ? String(botMsg.id) : undefined,
      userMessageId: userMsg?.id ? String(userMsg.id) : undefined,
      sessionId,
      userMessage: content,
      aiResponse: aiResponseText,
      suggestions,
      createdAt: botMsg?.createdAt || new Date(),
    };
  }

  async getSessionMessages(sessionId: string): Promise<ChatMessage[]> {
    try {
      return await this.chatMessageRepository.find({
        where: { sessionId },
        order: { createdAt: 'ASC' },
      });
    } catch {
      return [];
    }
  }

  async getLatestCustomerHistory(customerId?: string): Promise<ChatMessage[]> {
    if (!customerId || !/^\d+$/.test(customerId)) {
      return [];
    }
    try {
      const latest = await this.chatMessageRepository.findOne({
        where: { customerId },
        order: { createdAt: 'DESC' },
      });
      if (!latest) return [];
      return this.getSessionMessages(latest.sessionId);
    } catch {
      return [];
    }
  }
}

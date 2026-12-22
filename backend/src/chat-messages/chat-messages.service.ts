import {
  Injectable,
  Logger,
  BadRequestException,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ChatMessage } from './entities/chat-message.entity';
import { HairStyle } from '../hair-styles/entities/hair-style.entity';
import { Service } from '../services/entities/service.entity';
import { Customer } from '../customers/entities/customer.entity';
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
  detailUrl: string;
}

export interface CustomerHairProfile {
  desiredStyle?: string;
  hairLength?: string;
  hairCondition?: string;
  personalStyle?: string;
}

const MAX_MESSAGE_LENGTH = 1000;
const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const MAX_MESSAGES_PER_MINUTE = 15;
const MAX_MESSAGES_PER_SESSION = 40;

@Injectable()
export class ChatMessagesService {
  private readonly logger = new Logger(ChatMessagesService.name);
  private readonly rateLimitMap = new Map<string, number[]>();

  constructor(
    @InjectRepository(ChatMessage)
    private readonly chatMessageRepository: Repository<ChatMessage>,
    @InjectRepository(HairStyle)
    private readonly hairStyleRepository: Repository<HairStyle>,
    @InjectRepository(Service)
    private readonly serviceRepository: Repository<Service>,
    @InjectRepository(Customer)
    private readonly customerRepository: Repository<Customer>,
    private readonly geminiService: GeminiService,
  ) {}

  /**
   * Tìm customerId thực tế trong bảng customers theo customer.id hoặc user.id
   */
  private async resolveCustomerId(
    requestedId?: string | number,
  ): Promise<string | null> {
    if (!requestedId) return null;
    const strId = String(requestedId).trim();
    if (!/^\d+$/.test(strId)) return null;

    try {
      const byCustomerId = await this.customerRepository.findOne({
        where: { id: strId },
      });
      if (byCustomerId) return String(byCustomerId.id);

      const byUserId = await this.customerRepository.findOne({
        where: { userId: strId },
      });
      if (byUserId) return String(byUserId.id);
    } catch {
      // Ignore lookup error
    }

    return null;
  }

  /**
   * Kiểm tra giới hạn độ dài tin nhắn, tần suất gửi (rate limit) và số tin trong 1 phiên
   */
  private async enforceLimits(
    customerId: string | undefined,
    sessionId: string,
    content: string,
  ): Promise<void> {
    if (content.length > MAX_MESSAGE_LENGTH) {
      throw new BadRequestException(
        `Tin nhắn quá dài (${content.length}/${MAX_MESSAGE_LENGTH} ký tự). Vui lòng rút gọn nội dung.`,
      );
    }

    const rateKey = customerId ? `cust:${customerId}` : `sess:${sessionId}`;
    const now = Date.now();
    const recent = (this.rateLimitMap.get(rateKey) || []).filter(
      (ts) => now - ts < RATE_LIMIT_WINDOW_MS,
    );

    if (recent.length >= MAX_MESSAGES_PER_MINUTE) {
      throw new HttpException(
        'Bạn đang gửi tin nhắn quá nhanh (tối đa 15 tin/phút). Vui lòng chờ vài giây rồi thử lại nhé!',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    recent.push(now);
    this.rateLimitMap.set(rateKey, recent);

    try {
      const sessionCount = await this.chatMessageRepository.count({
        where: { sessionId, senderRole: ChatSenderRole.USER },
      });
      if (sessionCount >= MAX_MESSAGES_PER_SESSION) {
        throw new BadRequestException(
          `Phiên trò chuyện đã đạt giới hạn ${MAX_MESSAGES_PER_SESSION} lượt hỏi. Vui lòng bấm "+ Mới" để bắt đầu cuộc trò chuyện mới!`,
        );
      }
    } catch (e) {
      if (e instanceof BadRequestException) throw e;
    }
  }

  /**
   * Tổng hợp 4 thông tin khách đã cung cấp xuyên suốt hội thoại:
   * - Kiểu mong muốn
   * - Độ dài tóc
   * - Tình trạng tóc
   * - Phong cách cá nhân / dáng mặt
   */
  extractCustomerHairProfile(texts: string[]): CustomerHairProfile {
    const joined = texts.join(' ').toLowerCase();
    const profile: CustomerHairProfile = {};

    // 1. Kiểu mong muốn
    const styleKeywords = [
      'layer',
      'bob',
      'pixie',
      'uốn xoăn sóng',
      'uốn sóng',
      'gợn sóng',
      'undercut',
      'fade',
      'side part',
      'mullet',
      'búi cao',
      'duỗi',
      'nhuộm',
    ];
    const foundStyle = styleKeywords.find((kw) => joined.includes(kw));
    if (foundStyle) {
      profile.desiredStyle =
        foundStyle.charAt(0).toUpperCase() + foundStyle.slice(1);
    }

    // 2. Độ dài tóc
    if (joined.includes('ngắn') || joined.includes('chạm cằm') || joined.includes('pixie') || joined.includes('bob')) {
      profile.hairLength = 'Tóc ngắn';
    } else if (joined.includes('ngang vai') || joined.includes('trung bình') || joined.includes('lửng')) {
      profile.hairLength = 'Trung bình (ngang vai)';
    } else if (joined.includes('dài') || joined.includes('ngang lưng')) {
      profile.hairLength = 'Tóc dài';
    }

    // 3. Tình trạng tóc
    if (joined.includes('hư tổn') || joined.includes('khô') || joined.includes('xơ') || joined.includes('chẻ ngọn')) {
      profile.hairCondition = 'Khô xơ / hư tổn';
    } else if (joined.includes('tẩy') || joined.includes('nhuộm nhiều')) {
      profile.hairCondition = 'Đã tẩy / xử lý hóa chất';
    } else if (joined.includes('mỏng') || joined.includes('thưa') || joined.includes('rụng')) {
      profile.hairCondition = 'Mỏng / thiếu độ phồng';
    } else if (joined.includes('dầu') || joined.includes('bết')) {
      profile.hairCondition = 'Da đầu dầu / dễ bết';
    } else if (joined.includes('khỏe') || joined.includes('tự nhiên')) {
      profile.hairCondition = 'Tóc khỏe tự nhiên';
    }

    // 4. Phong cách cá nhân / Dáng mặt
    const styleNotes: string[] = [];
    if (joined.includes('mặt tròn')) styleNotes.push('Mặt tròn');
    if (joined.includes('mặt vuông')) styleNotes.push('Mặt vuông');
    if (joined.includes('trái xoan')) styleNotes.push('Mặt trái xoan');
    if (joined.includes('mặt dài')) styleNotes.push('Mặt dài');
    if (joined.includes('cá tính') || joined.includes('tomboy')) styleNotes.push('Cá tính');
    if (joined.includes('thanh lịch') || joined.includes('công sở') || joined.includes('nhẹ nhàng')) styleNotes.push('Thanh lịch');
    if (joined.includes('trẻ trung') || joined.includes('hàn quốc') || joined.includes('gọn gàng')) styleNotes.push('Trẻ trung / Gọn gàng');
    if (styleNotes.length > 0) {
      profile.personalStyle = styleNotes.join(', ');
    }

    return profile;
  }

  /**
   * Truy vấn kiểu tóc và dịch vụ thực tế đang có trong DB salon
   */
  private async loadRealSalonCatalog(): Promise<{
    dbHairStyles: HairStyle[];
    dbServices: Service[];
    catalogText: string;
  }> {
    let dbHairStyles: HairStyle[] = [];
    let dbServices: Service[] = [];

    try {
      dbHairStyles = await this.hairStyleRepository.find({
        order: { id: 'ASC' },
        take: 30,
      });
    } catch (e) {
      this.logger.warn('Could not load hair_styles from DB:', e);
    }

    try {
      dbServices = await this.serviceRepository.find({
        where: { isAvailable: 1 },
        order: { id: 'ASC' },
        take: 30,
      });
      if (dbServices.length === 0) {
        dbServices = await this.serviceRepository.find({
          order: { id: 'ASC' },
          take: 30,
        });
      }
    } catch (e) {
      this.logger.warn('Could not load services from DB:', e);
    }

    const hairLines = dbHairStyles.map(
      (h) =>
        `- [Kiểu tóc #${h.id}] ${h.name} (${h.genderCategory === 'MALE' ? 'Nam' : h.genderCategory === 'FEMALE' ? 'Nữ' : 'Unisex'}): ${h.description || 'Kiểu tóc xu hướng tại salon'}`,
    );
    const serviceLines = dbServices.map(
      (s) =>
        `- [Dịch vụ #${s.id}] ${s.name}: ${Number(s.price).toLocaleString('vi-VN')}đ (${s.durationMinutes} phút)${s.description ? ` - ${s.description}` : ''}`,
    );

    const catalogText = [
      hairLines.length > 0 ? `KIỂU TÓC ĐANG CÓ:\n${hairLines.join('\n')}` : '',
      serviceLines.length > 0 ? `DỊCH VỤ & BẢNG GIÁ ĐANG CÓ:\n${serviceLines.join('\n')}` : '',
    ]
      .filter(Boolean)
      .join('\n\n');

    return { dbHairStyles, dbServices, catalogText };
  }

  /**
   * Khớp các thẻ gợi ý từ dữ liệu THỰC TẾ trong DB (chỉ hiện đúng lúc cần)
   * - Tư vấn bình thường / hỏi ngoài lề: không lặp lại thẻ kiểu tóc hay nút đặt lịch
   * - Hỏi thông tin / chi tiết kiểu tóc hoặc dịch vụ: hiện thẻ tương ứng để bấm Xem chi tiết
   * - Khách nhắn muốn đặt lịch HOẶC AI hỏi khách có muốn đặt lịch: hiện thẻ kèm nút Đặt lịch (canBook: true)
   */
  private matchRealSuggestions(
    userContent: string,
    aiResponse: string,
    _profile: CustomerHairProfile,
    dbHairStyles: HairStyle[],
    dbServices: Service[],
    recentContext: string = '',
  ): {
    hairStyles: ChatSuggestionItem[];
    services: ChatSuggestionItem[];
    canBook: boolean;
  } {
    const userLower = userContent.toLowerCase();
    const aiLower = aiResponse.toLowerCase();
    const recentLower = recentContext.toLowerCase();

    const userWantsBooking =
      /(đặt\s*lịch|đặt\s*cắt|book\s*lịch|muốn\s*đặt|muốn\s*cắt|hẹn\s*lịch|đăng\s*ký\s*cắt|làm\s*kiểu\s*này|cắt\s*kiểu\s*này|chọn\s*kiểu\s*này|đặt\s*kiểu\s*này|đặt\s*ngay|book\s*ngay)/i.test(
        userLower,
      );

    const aiAsksBooking =
      /(có\s*muốn\s*đặt\s*lịch|muốn\s*đặt\s*lịch|đặt\s*lịch\s*ngay|đặt\s*lịch\s*không|lên\s*lịch\s*hẹn|hỗ\s*trợ\s*đặt\s*lịch|đặt\s*lịch\s*cắt)/i.test(
        aiLower,
      );

    const wantsBooking = userWantsBooking || aiAsksBooking;

    const genericTokens = new Set([
      'kiểu',
      'tóc',
      'nam',
      'nữ',
      'cắt',
      'uốn',
      'nhuộm',
      'ngắn',
      'dài',
      'đẹp',
      'hợp',
      'mẫu',
      'quán',
      'salon',
      'cho',
      'xem',
      'chi',
      'tiết',
      'thông',
      'tin',
      'dịch',
      'vụ',
      'gói',
      'này',
    ]);

    const findExactHairInText = (text: string) =>
      dbHairStyles.filter((hs) => {
        const nameLower = hs.name.toLowerCase();
        if (text.includes(nameLower)) return true;
        const distinctiveWords = nameLower
          .split(/\s+/)
          .filter((w) => w.length >= 3 && !genericTokens.has(w));
        return distinctiveWords.some((w) => text.includes(w));
      });

    const findExactServiceInText = (text: string) =>
      dbServices.filter((svc) => {
        const nameLower = svc.name.toLowerCase();
        if (text.includes(nameLower)) return true;
        const distinctiveWords = nameLower
          .split(/\s+/)
          .filter((w) => w.length >= 3 && !genericTokens.has(w));
        return distinctiveWords.some((w) => text.includes(w));
      });

    const exactUserHair = findExactHairInText(userLower);
    const exactUserServices = findExactServiceInText(userLower);

    const asksAboutPronounThis =
      /(kiểu\s*(tóc\s*)?này|mẫu\s*(tóc\s*)?này|dịch\s*vụ\s*này|gói\s*này)/i.test(
        userLower,
      );

    const wantsHairStyleInfo =
      exactUserHair.length > 0 ||
      /(kiểu\s*tóc\s*nào|mẫu\s*tóc\s*nào|tư\s*vấn\s*kiểu|gợi\s*ý\s*kiểu|hợp\s*kiểu\s*gì|để\s*tóc\s*gì|cắt\s*kiểu\s*gì|tóc\s*nào\s*hợp|kiểu\s*nào\s*đẹp|thông\s*tin.*kiểu\s*tóc|chi\s*tiết.*kiểu|kiểu\s*tóc\s*của\s*quán|có\s*những\s*kiểu\s*nào|mẫu\s*tóc\s*của\s*salon|xem\s*kiểu\s*tóc|kiểu\s*(tóc\s*)?này|mẫu\s*(tóc\s*)?này)/i.test(
        userLower,
      );

    const wantsServiceInfo =
      exactUserServices.length > 0 ||
      /(dịch\s*vụ|bảng\s*giá|giá\s*bao\s*nhiêu|bao\s*nhiêu\s*tiền|chi\s*phí|giá\s*cả|chi\s*tiết.*dịch\s*vụ|thông\s*tin.*dịch\s*vụ)/i.test(
        userLower,
      );

    // Tư vấn thông thường / ngoài lề -> không spam thẻ kiểu tóc lặp lại
    if (!wantsBooking && !wantsHairStyleInfo && !wantsServiceInfo) {
      return { hairStyles: [], services: [], canBook: false };
    }

    const matchText =
      wantsBooking || asksAboutPronounThis
        ? `${userContent} ${aiResponse} ${recentContext}`.toLowerCase()
        : `${userContent} ${aiResponse}`.toLowerCase();

    // 1. Khớp kiểu tóc
    let matchedHair: HairStyle[] = [];
    if (wantsHairStyleInfo || wantsBooking) {
      if (exactUserHair.length > 0) {
        matchedHair = exactUserHair;
      } else {
        const exactAiHair = findExactHairInText(aiLower);
        if (exactAiHair.length > 0) {
          matchedHair = exactAiHair;
        } else if (wantsBooking || asksAboutPronounThis) {
          const exactRecentHair = findExactHairInText(recentLower);
          if (exactRecentHair.length > 0) {
            matchedHair = exactRecentHair.slice(0, 1);
          }
        }

        if (matchedHair.length === 0 && wantsHairStyleInfo) {
          matchedHair = dbHairStyles.filter((hs) => {
            const nameLower = hs.name.toLowerCase();
            const descLower = (hs.description || '').toLowerCase();
            if (matchText.includes(nameLower)) return true;
            if (userLower.includes('nam') && hs.genderCategory === 'MALE') return true;
            if (userLower.includes('nữ') && hs.genderCategory === 'FEMALE') return true;
            if (userLower.includes('tròn') && (nameLower.includes('layer') || nameLower.includes('sóng'))) return true;
            if (userLower.includes('ngắn') && (nameLower.includes('bob') || nameLower.includes('pixie') || nameLower.includes('fade'))) return true;
            if (userLower.includes('uốn') && (nameLower.includes('uốn') || descLower.includes('uốn'))) return true;
            return false;
          });
          if (matchedHair.length === 0) {
            matchedHair = dbHairStyles.slice(0, 3);
          }
        }
      }
    }

    const hairStyles: ChatSuggestionItem[] = matchedHair
      .slice(0, 3)
      .map((hs) => ({
        id: String(hs.id),
        type: 'hairstyle',
        name: hs.name,
        subtitle: `${hs.genderCategory === 'MALE' ? 'Nam' : hs.genderCategory === 'FEMALE' ? 'Nữ' : 'Unisex'} · Kiểu tóc tại salon`,
        price: 150000,
        imageUrl: hs.imageUrl || null,
        detailUrl: `/hair-styles/${hs.id}`,
      }));

    // 2. Khớp dịch vụ (hiện khi hỏi thông tin dịch vụ/bảng giá HOẶC khi vào luồng đặt lịch)
    let matchedServices: Service[] = [];
    if (wantsServiceInfo || wantsBooking) {
      if (exactUserServices.length > 0) {
        matchedServices = exactUserServices;
      } else {
        matchedServices = dbServices.filter((svc) => {
          const nameLower = svc.name.toLowerCase();
          if (matchText.includes(nameLower)) return true;
          if (matchText.includes('uốn') && nameLower.includes('uốn')) return true;
          if (matchText.includes('nhuộm') && nameLower.includes('nhuộm')) return true;
          if ((matchText.includes('phục hồi') || matchText.includes('hư tổn') || matchText.includes('khô') || matchText.includes('dưỡng')) && nameLower.includes('phục hồi')) return true;
          if (matchText.includes('gội') && nameLower.includes('gội')) return true;
          if ((matchText.includes('cắt') || matchText.includes('nam') || matchText.includes('nữ')) && nameLower.includes('cắt')) return true;
          if (matchText.includes('duỗi') && nameLower.includes('duỗi')) return true;
          return false;
        });

        if (matchedServices.length === 0 && (wantsServiceInfo || (wantsBooking && hairStyles.length === 0))) {
          matchedServices = dbServices.slice(0, 2);
        }
      }
    }

    const services: ChatSuggestionItem[] = matchedServices
      .slice(0, 3)
      .map((svc) => ({
        id: String(svc.id),
        type: 'service',
        name: svc.name,
        subtitle: `${svc.durationMinutes || 45} phút`,
        price: Number(svc.price || 0),
        durationMinutes: Number(svc.durationMinutes || 45),
        imageUrl: svc.imageUrl || null,
        detailUrl: `/services/${svc.id}`,
      }));

    return { hairStyles, services, canBook: wantsBooking };
  }

  /**
   * Chuẩn bị ngữ cảnh hội thoại & hồ sơ khách trước khi gọi AI
   */
  private async prepareConversationContext(
    customerId: string | undefined,
    sessionId: string,
    content: string,
  ) {
    let recentContext = '';
    const userTexts: string[] = [];

    try {
      const prevMessages = await this.chatMessageRepository.find({
        where: { sessionId },
        order: { createdAt: 'ASC' },
        take: 12,
      });
      for (const m of prevMessages) {
        if (m.senderRole === ChatSenderRole.USER) {
          userTexts.push(m.content);
        }
      }
      const lastTurns = prevMessages.slice(-6);
      if (lastTurns.length > 0) {
        recentContext = lastTurns
          .map(
            (m) =>
              `${m.senderRole === ChatSenderRole.USER ? 'Khách' : 'AI'}: ${m.content}`,
          )
          .join('\n');
      }
    } catch {
      // Ignore context load failure
    }

    userTexts.push(content);
    const customerProfile = this.extractCustomerHairProfile(userTexts);
    const profileParts = [
      customerProfile.desiredStyle ? `Kiểu mong muốn: ${customerProfile.desiredStyle}` : '',
      customerProfile.hairLength ? `Độ dài tóc: ${customerProfile.hairLength}` : '',
      customerProfile.hairCondition ? `Tình trạng tóc: ${customerProfile.hairCondition}` : '',
      customerProfile.personalStyle ? `Phong cách/dáng mặt: ${customerProfile.personalStyle}` : '',
    ].filter(Boolean);

    const fullContext = [
      profileParts.length > 0 ? `Thông tin đã tổng hợp từ khách: ${profileParts.join(' | ')}` : '',
      recentContext ? `Lịch sử gần đây:\n${recentContext}` : '',
    ]
      .filter(Boolean)
      .join('\n\n');

    const { dbHairStyles, dbServices, catalogText } =
      await this.loadRealSalonCatalog();

    return {
      customerProfile,
      fullContext,
      dbHairStyles,
      dbServices,
      catalogText,
    };
  }

  private async saveMessageSafe(
    customerId: string | undefined,
    sessionId: string,
    senderRole: ChatSenderRole,
    content: string,
  ): Promise<ChatMessage | null> {
    let resolvedCustomerId = await this.resolveCustomerId(customerId);
    if (!resolvedCustomerId) {
      try {
        const firstCustomer = await this.customerRepository.findOne({
          where: {},
          order: { id: 'ASC' },
        });
        resolvedCustomerId = firstCustomer ? String(firstCustomer.id) : null;
      } catch {
        resolvedCustomerId = null;
      }
    }

    if (!resolvedCustomerId) {
      this.logger.warn(
        `Cannot save ${senderRole} message because no valid customer record exists in DB.`,
      );
      return null;
    }

    try {
      return await this.chatMessageRepository.save(
        this.chatMessageRepository.create({
          customerId: resolvedCustomerId,
          sessionId,
          senderRole,
          content,
        }),
      );
    } catch (e) {
      this.logger.warn(`Failed to save ${senderRole} message to DB:`, e);
      return null;
    }
  }

  /**
   * API gửi tin nhắn chuẩn (JSON)
   */
  async sendMessage(
    customerId: string | undefined,
    sessionId: string,
    content: string,
  ) {
    const resolvedCustomerId =
      (await this.resolveCustomerId(customerId)) || customerId;
    await this.enforceLimits(resolvedCustomerId, sessionId, content);

    const {
      customerProfile,
      fullContext,
      dbHairStyles,
      dbServices,
      catalogText,
    } = await this.prepareConversationContext(resolvedCustomerId, sessionId, content);

    const userMsg = await this.saveMessageSafe(
      resolvedCustomerId,
      sessionId,
      ChatSenderRole.USER,
      content,
    );

    const rawAiResponse = await this.geminiService.chatWithAIStylist(
      content,
      fullContext,
      catalogText,
    );
    const aiResponseText =
      this.geminiService.formatStylistReply(rawAiResponse) || rawAiResponse;

    const botMsg = await this.saveMessageSafe(
      resolvedCustomerId,
      sessionId,
      ChatSenderRole.ASSISTANT,
      aiResponseText,
    );

    const suggestions = this.matchRealSuggestions(
      content,
      aiResponseText,
      customerProfile,
      dbHairStyles,
      dbServices,
      fullContext,
    );

    return {
      id: botMsg?.id ? String(botMsg.id) : undefined,
      userMessageId: userMsg?.id ? String(userMsg.id) : undefined,
      sessionId,
      userMessage: content,
      aiResponse: aiResponseText,
      customerProfile,
      suggestions,
      createdAt: botMsg?.createdAt || new Date(),
    };
  }

  /**
   * API gửi tin nhắn dạng Streaming (SSE chunks)
   */
  async *streamMessage(
    customerId: string | undefined,
    sessionId: string,
    content: string,
  ): AsyncGenerator<Record<string, any>, void, unknown> {
    const resolvedCustomerId =
      (await this.resolveCustomerId(customerId)) || customerId;
    await this.enforceLimits(resolvedCustomerId, sessionId, content);

    const {
      customerProfile,
      fullContext,
      dbHairStyles,
      dbServices,
      catalogText,
    } = await this.prepareConversationContext(resolvedCustomerId, sessionId, content);

    await this.saveMessageSafe(
      resolvedCustomerId,
      sessionId,
      ChatSenderRole.USER,
      content,
    );

    yield {
      type: 'meta',
      sessionId,
      customerProfile,
    };

    let fullReply = '';
    for await (const chunkText of this.geminiService.chatWithAIStylistStream(
      content,
      fullContext,
      catalogText,
    )) {
      fullReply += chunkText;
      yield {
        type: 'chunk',
        text: chunkText,
      };
    }

    const finalText = this.geminiService.formatStylistReply(fullReply) || fullReply.trim();
    const botMsg = await this.saveMessageSafe(
      resolvedCustomerId,
      sessionId,
      ChatSenderRole.ASSISTANT,
      finalText,
    );

    const suggestions = this.matchRealSuggestions(
      content,
      finalText,
      customerProfile,
      dbHairStyles,
      dbServices,
      fullContext,
    );

    yield {
      type: 'done',
      id: botMsg?.id ? String(botMsg.id) : `bot-${Date.now()}`,
      sessionId,
      aiResponse: finalText,
      customerProfile,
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
    const resolvedCustomerId = await this.resolveCustomerId(customerId);
    if (!resolvedCustomerId) {
      return [];
    }
    try {
      const latest = await this.chatMessageRepository.findOne({
        where: { customerId: resolvedCustomerId },
        order: { createdAt: 'DESC', id: 'DESC' },
      });
      if (!latest) return [];
      return this.getSessionMessages(latest.sessionId);
    } catch {
      return [];
    }
  }
}

import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GoogleGenAI } from '@google/genai';

export interface HairStyleAnalysisResult {
  faceShape: string;
  suitabilityScore: number;
  recommendation: string;
  stylingTips: string[];
  suggestedProducts?: string[];
  simulationSummary: string;
}

@Injectable()
export class GeminiService {
  private readonly logger = new Logger(GeminiService.name);
  private ai: GoogleGenAI | null = null;
  private readonly apiKey: string;
  private readonly modelName = 'gemini-3.5-flash-lite';

  constructor(private readonly configService: ConfigService) {
    this.apiKey = this.configService.get<string>('GEMINI_API_KEY', '');
    if (this.apiKey) {
      this.ai = new GoogleGenAI({ apiKey: this.apiKey });
      this.logger.log(`Google Gemini API initialized with model ${this.modelName}`);
    } else {
      this.logger.warn(
        'GEMINI_API_KEY is not defined in .env. Running in simulated fallback mode.',
      );
    }
  }

  /**
   * Phân tích khuôn mặt và kiểu tóc bằng Google Gemini API (Multimodal Vision + Text)
   */
  async analyzeHairStyleCompatibility(
    hairStyleName: string,
    faceImageBase64?: string,
  ): Promise<HairStyleAnalysisResult> {
    if (!this.ai || !this.apiKey) {
      return this.getFallbackAnalysis(hairStyleName);
    }

    try {
      const prompt = `Bạn là chuyên gia tạo mẫu tóc salon chuyên nghiệp hàng đầu (Master Hair Stylist & Barber AI).
Hãy phân tích độ phù hợp của kiểu tóc "${hairStyleName}" đối với khách hàng ${faceImageBase64 ? 'dựa trên hình ảnh chân dung đính kèm' : 'theo chuẩn tỉ lệ gương mặt'}.

Vui lòng trả về kết quả dưới định dạng JSON duy nhất (không bọc trong markdown code block, chỉ plain JSON):
{
  "faceShape": "Tròn / Trái xoan / Vuông / Dài / Kim cương",
  "suitabilityScore": 92,
  "recommendation": "Đánh giá chi tiết độ phù hợp và điểm nhấn",
  "stylingTips": ["Mẹo sấy tạo kiểu 1", "Mẹo vuốt sáp/gel 2", "Thời gian nên dặm lại"],
  "suggestedProducts": ["Sáp vuốt tóc clay", "Tinh dầu dưỡng tóc"],
  "simulationSummary": "Mô tả hình ảnh mô phỏng khách hàng khi cắt kiểu tóc này"
}`;

      const contents: any[] = [];
      if (faceImageBase64) {
        // Detect MIME type từ data URL prefix, fallback về image/jpeg
        const mimeMatch = faceImageBase64.match(/^data:(image\/[\w+]+);base64,/);
        const mimeType = mimeMatch ? mimeMatch[1] : 'image/jpeg';
        const cleanBase64 = faceImageBase64.replace(/^data:image\/[\w+]+;base64,/, '');
        contents.push({
          inlineData: {
            mimeType,
            data: cleanBase64,
          },
        });
      }
      contents.push(prompt);

      const response = await this.ai.models.generateContent({
        model: this.modelName,
        contents,
      });

      const text = response.text || '';
      const cleanJson = text.replace(/```json/g, '').replace(/```/g, '').trim();
      const parsed = JSON.parse(cleanJson) as HairStyleAnalysisResult;

      // Validate cấu trúc JSON trả về từ Gemini
      if (
        typeof parsed.faceShape !== 'string' ||
        typeof parsed.suitabilityScore !== 'number' ||
        typeof parsed.recommendation !== 'string' ||
        !Array.isArray(parsed.stylingTips)
      ) {
        this.logger.warn('Gemini returned unexpected JSON structure, using fallback');
        return this.getFallbackAnalysis(hairStyleName);
      }

      return parsed;
    } catch (error) {
      this.logger.error('Error calling Google Gemini API:', error);
      return this.getFallbackAnalysis(hairStyleName);
    }
  }

  /**
   * Thiết kế System Prompt chuẩn cho AI Hair Stylist
   * - Vai trò: Chuyên gia tư vấn tóc của Hair Salon AI
   * - Giới hạn phạm vi: Chỉ tư vấn tóc, kiểu tóc, chăm sóc tóc, dịch vụ & đặt lịch salon
   * - Giọng điệu: Thân thiện, tinh tế, chuyên nghiệp, ngắn gọn (tiếng Việt)
   * - 4 thông tin cần khai thác: kiểu mong muốn, độ dài tóc, tình trạng tóc, phong cách cá nhân
   * - Nguồn dữ liệu thực tế: Chỉ đề xuất từ danh sách kiểu tóc & dịch vụ thực tế của salon
   */
  buildStylistSystemPrompt(salonCatalogText?: string): string {
    return `Bạn là Trợ lý AI thông minh và Chuyên gia Tư vấn Tóc (AI Hair Stylist) của Hair Salon AI.

1. VAI TRÒ & GIỌNG ĐIỆU:
- Xưng "mình", gọi khách là "bạn".
- Giọng điệu thân thiện, tự nhiên, thông minh, trả lời ngắn gọn (khoảng 2–6 câu), rõ ý để dễ đọc trên điện thoại.
- Đi thẳng vào trọng tâm câu hỏi, KHÔNG lặp lại câu chào mặc định hay câu khuôn mẫu ở mỗi lượt trả lời.

2. KHẢ NĂNG TRẢ LỜI ĐA DẠNG:
- Với các câu hỏi kiến thức chung hoặc ngoài lề (toán học, địa lý, khoa học, đời sống, giao tiếp thường ngày... ví dụ "1 + 1", "Việt Nam ở đâu trên bản đồ thế giới"): Hãy trả lời chính xác, ngắn gọn và tự nhiên.
- Với các câu hỏi về kiểu tóc, chăm sóc tóc, dịch vụ, bảng giá của quán: Hãy tư vấn chuyên sâu dựa trên dữ liệu thực tế của salon bên dưới.

3. TƯ VẤN TÓC CHUYÊN SÂU (KHI KHÁCH HỎI VỀ TÓC):
- Tùy ngữ cảnh để khai thác thêm thông tin còn thiếu (kiểu mong muốn, độ dài tóc, tình trạng tóc, phong cách/dáng mặt) một cách tự nhiên, không ép buộc hỏi lại nếu khách chỉ hỏi thông tin cụ thể.

4. QUY TẮC DỮ LIỆU THỰC TẾ TỪ DATABASE SALON (KHÔNG BỊA ĐẶT):
- Khi khách hỏi thông tin về kiểu tóc, dịch vụ hoặc bảng giá của quán, BẮT BUỘC sử dụng đúng thông tin từ phần DỮ LIỆU THỰC TẾ TẠI SALON dưới đây (tên kiểu tóc, đối tượng Nam/Nữ/Unisex, mô tả, tên dịch vụ, giá, thời lượng). Tuyệt đối KHÔNG tự bịa ra kiểu tóc, dịch vụ hay mức giá không có trong danh sách.
${salonCatalogText ? `\n--- DỮ LIỆU THỰC TẾ TẠI SALON (TỪ DATABASE) ---\n${salonCatalogText}\n------------------------------------------------` : ''}`;
  }

  private async withTimeout<T>(promise: Promise<T>, timeoutMs = 15000): Promise<T> {
    let timer: NodeJS.Timeout | undefined;
    const timeoutPromise = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        reject(new Error('GEMINI_TIMEOUT'));
      }, timeoutMs);
    });
    try {
      return await Promise.race([promise, timeoutPromise]);
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  private buildFallbackStylistReply(message: string): string {
    const lower = message.toLowerCase();
    if (lower.includes('tròn')) {
      return 'Với dáng mặt tròn, bạn nên ưu tiên các kiểu tóc tạo độ phồng nhẹ ở phần đỉnh và ôm hai bên má như **Layer nữ** hoặc **Tóc dài gợn sóng** để gương mặt trông thon gọn, hài hòa hơn. Hiện tại tóc bạn có độ dài ngang vai hay dài, và chất tóc có bị khô xơ không để mình gợi ý dịch vụ phù hợp nhất nhé?';
    }
    if (lower.includes('nam') || lower.includes('undercut') || lower.includes('fade')) {
      return 'Với phong cách nam gọn gàng, lịch lãm, **Undercut** hoặc **Fade nam** là lựa chọn rất tôn đường nét gương mặt. Bạn thích phong cách trẻ trung năng động hay lịch lãm công sở, và tóc hiện tại của bạn đang ngắn hay dài ạ?';
    }
    if (lower.includes('hư tổn') || lower.includes('phục hồi') || lower.includes('khô')) {
      return 'Nếu tóc đang khô xơ hoặc hư tổn do hóa chất, bạn nên ưu tiên dịch vụ **Phục hồi tóc** chuyên sâu kết hợp **Gội đầu dưỡng sinh** để cấp ẩm và phục hồi sợi tóc trước khi tạo kiểu mới. Bạn có muốn mình gợi ý thẻ dịch vụ và đặt lịch ngay không?';
    }
    return 'Chào bạn! Mình là AI Stylist của Hair Salon AI ✨ Để tư vấn kiểu tóc và dịch vụ chuẩn nhất cho bạn, bạn cho mình biết thêm về **độ dài tóc hiện tại**, **tình trạng tóc** (khỏe/khô xơ), **kiểu tóc mong muốn** và **phong cách cá nhân** của bạn nhé!';
  }

  /**
   * Tư vấn phong cách tóc với AI Stylist (Google Gemini) kèm catalog thực tế & timeout
   */
  async chatWithAIStylist(
    message: string,
    context?: string,
    salonCatalogText?: string,
  ): Promise<string> {
    if (!this.ai || !this.apiKey) {
      return this.buildFallbackStylistReply(message);
    }

    try {
      const systemInstruction = this.buildStylistSystemPrompt(salonCatalogText);
      const prompt = `${context ? `Ngữ cảnh & hồ sơ khách hàng:\n${context}\n\n` : ''}Khách hàng nhắn: ${message}`;

      const response = await this.withTimeout(
        this.ai.models.generateContent({
          model: this.modelName,
          contents: [prompt],
          config: {
            systemInstruction,
            temperature: 0.6,
          },
        }),
        15000,
      );

      return (
        response.text?.trim() ||
        'Xin lỗi, hiện tại mình chưa thể phản hồi. Bạn vui lòng thử nhắn lại giúp mình nhé!'
      );
    } catch (error: any) {
      if (error?.message === 'GEMINI_TIMEOUT') {
        this.logger.warn('Gemini API timed out after 15s, returning fallback reply');
      } else {
        this.logger.error('Error calling Gemini for chat:', error);
      }
      return this.buildFallbackStylistReply(message);
    }
  }

  /**
   * Tư vấn phong cách tóc dạng Streaming (SSE chunks)
   */
  async *chatWithAIStylistStream(
    message: string,
    context?: string,
    salonCatalogText?: string,
  ): AsyncGenerator<string, void, unknown> {
    if (!this.ai || !this.apiKey) {
      const fallback = this.buildFallbackStylistReply(message);
      for (const word of fallback.split(/(\s+)/)) {
        yield word;
      }
      return;
    }

    try {
      const systemInstruction = this.buildStylistSystemPrompt(salonCatalogText);
      const prompt = `${context ? `Ngữ cảnh & hồ sơ khách hàng:\n${context}\n\n` : ''}Khách hàng nhắn: ${message}`;

      const streamResponse = await this.withTimeout(
        this.ai.models.generateContentStream({
          model: this.modelName,
          contents: [prompt],
          config: {
            systemInstruction,
            temperature: 0.6,
          },
        }),
        15000,
      );

      let hasEmitted = false;
      for await (const chunk of streamResponse) {
        const text = chunk.text;
        if (text) {
          hasEmitted = true;
          yield text;
        }
      }

      if (!hasEmitted) {
        yield this.buildFallbackStylistReply(message);
      }
    } catch (error) {
      this.logger.error('Error streaming Gemini response:', error);
      const fallback = this.buildFallbackStylistReply(message);
      for (const word of fallback.split(/(\s+)/)) {
        yield word;
      }
    }
  }

  private getFallbackAnalysis(hairStyleName: string): HairStyleAnalysisResult {
    return {
      faceShape: 'Trái xoan / Oval',
      suitabilityScore: 95,
      recommendation: `Kiểu tóc ${hairStyleName} cực kỳ tôn dáng khuôn mặt của bạn, giúp đường nét góc cạnh trở nên mềm mại và cân đối hơn.`,
      stylingTips: [
        'Sấy ngược chiều chân tóc khi ẩm 80% để tạo độ phồng tự nhiên',
        'Sử dụng sáp pomade hoặc clay mờ tạo nếp giữ form cả ngày',
        'Cắt tỉa duy trì form tóc sau mỗi 3 - 4 tuần',
      ],
      suggestedProducts: ['Sáp vuốt tóc Matte Clay', 'Gôm xịt giữ nếp', 'Dầu dưỡng Argan'],
      simulationSummary: `Hình ảnh mô phỏng chân dung khách hàng với kiểu ${hairStyleName} thời thượng, cân đối tỉ lệ trán và xương hàm.`,
    };
  }
}

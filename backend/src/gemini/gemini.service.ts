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
  private readonly modelName: string;

  constructor(private readonly configService: ConfigService) {
    this.modelName = this.configService.get<string>(
      'GEMINI_MODEL',
      'gemini-3.5-flash-lite',
    );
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
- Giọng điệu thân thiện, tự nhiên, thông minh, rõ ý để dễ đọc trên điện thoại.
- Đi thẳng vào trọng tâm câu hỏi, KHÔNG lặp lại câu chào mặc định hay câu khuôn mẫu ở mỗi lượt trả lời.

2. QUY TẮC TRÌNH BÀY & ĐỊNH DẠNG (BẮT BUỘC):
- Tuyệt đối KHÔNG dùng dấu sao (*) hay cặp dấu ** để in đậm hoặc làm đầu dòng.
- Khi có nhiều ý, gợi ý kiểu tóc, dịch vụ, bảng giá hoặc các bước chăm sóc: BẮT BUỘC dùng gạch đầu dòng "- " và mỗi gạch đầu dòng phải xuống dòng riêng biệt.
- Ví dụ định dạng chuẩn:
Mình gợi ý cho bạn các lựa chọn phù hợp:
- Kiểu Layer nữ: ôm nhẹ hai bên má, giúp mặt tròn thon gọn hơn.
- Dịch vụ Uốn sóng: 800.000đ (khoảng 120 phút).

3. KHẢ NĂNG TRẢ LỜI ĐA DẠNG:
- Với các câu hỏi kiến thức chung hoặc ngoài lề (toán học, địa lý, khoa học, đời sống, giao tiếp thường ngày...): Hãy trả lời chính xác, ngắn gọn và tự nhiên.
- Với các câu hỏi về kiểu tóc, chăm sóc tóc, dịch vụ, bảng giá của quán: Hãy tư vấn chuyên sâu dựa trên dữ liệu thực tế của salon bên dưới.

4. TƯ VẤN TÓC CHUYÊN SÂU (KHI KHÁCH HỎI VỀ TÓC):
- Tùy ngữ cảnh để khai thác thêm thông tin còn thiếu (kiểu mong muốn, độ dài tóc, tình trạng tóc, phong cách/dáng mặt) một cách tự nhiên, không ép buộc hỏi lại nếu khách chỉ hỏi thông tin cụ thể.

5. QUY TẮC DỮ LIỆU THỰC TẾ TỪ DATABASE SALON (KHÔNG BỊA ĐẶT):
- Khi khách hỏi thông tin về kiểu tóc, dịch vụ hoặc bảng giá của quán, BẮT BUỘC sử dụng đúng thông tin từ phần DỮ LIỆU THỰC TẾ TẠI SALON dưới đây (tên kiểu tóc, đối tượng Nam/Nữ/Unisex, mô tả, tên dịch vụ, giá, thời lượng). Tuyệt đối KHÔNG tự bịa ra kiểu tóc, dịch vụ hay mức giá không có trong danh sách.
${salonCatalogText ? `\n--- DỮ LIỆU THỰC TẾ TẠI SALON (TỪ DATABASE) ---\n${salonCatalogText}\n------------------------------------------------` : ''}`;
  }

  /**
   * Chuẩn hóa câu trả lời để hiển thị đẹp trên Mobile:
   * - Loại bỏ markdown ** / __
   * - Đổi bullet * hoặc • thành gạch đầu dòng "- " và xuống dòng rõ ràng
   */
  formatStylistReply(rawText: string): string {
    if (!rawText) return '';

    let text = rawText
      .replace(/\r\n/g, '\n')
      // Bỏ **bold** và __underline__
      .replace(/\*\*([^*\n]+)\*\*/g, '$1')
      .replace(/__([^_\n]+)__/g, '$1')
      // Đổi bullet đầu dòng (* hoặc • hoặc +) thành "- "
      .replace(/^[ \t]*[*•+][ \t]+/gm, '- ')
      // Tách các bullet * hoặc • nằm giữa dòng (sau dấu câu hoặc dấu :) xuống dòng thành "- "
      .replace(/([.:!?])[ \t]+[*•][ \t]+/g, '$1\n- ')
      // Tách trường hợp "nội dung: - Ý 1 - Ý 2" xuống từng dòng "- "
      .replace(/([.:!?])[ \t]+-[ \t]+/g, '$1\n- ')
      // Bỏ các dấu * lẻ còn sót lại nếu là markdown
      .replace(/\*/g, '')
      // Gom dòng trống thừa
      .replace(/\n{3,}/g, '\n\n')
      .trim();

    return text;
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
      return [
        'Với dáng mặt tròn, bạn nên ưu tiên các kiểu tạo độ phồng nhẹ ở đỉnh và ôm hai bên má:',
        '- Layer nữ: tỉa tầng mềm mại giúp gương mặt thon gọn, hài hòa hơn.',
        '- Tóc dài gợn sóng: tạo nét thanh thoát, che khuyết điểm phần má bầu.',
        'Hiện tại tóc bạn dài ngang vai hay dài hơn, và chất tóc có bị khô xơ không để mình tư vấn dịch vụ phù hợp nhé?',
      ].join('\n');
    }
    if (lower.includes('nam') || lower.includes('undercut') || lower.includes('fade')) {
      return [
        'Với phong cách nam gọn gàng, lịch lãm, bạn có thể tham khảo:',
        '- Undercut: gọn hai bên, dễ vuốt tạo kiểu đi làm hoặc đi chơi.',
        '- Fade nam: cắt sát chuyển tầng sắc nét, trẻ trung và mát mẻ.',
        'Bạn thích phong cách năng động hay công sở, và tóc hiện tại đang ngắn hay dài ạ?',
      ].join('\n');
    }
    if (lower.includes('hư tổn') || lower.includes('phục hồi') || lower.includes('khô')) {
      return [
        'Nếu tóc đang khô xơ hoặc hư tổn do hóa chất, bạn nên ưu tiên:',
        '- Phục hồi tóc chuyên sâu: cấp ẩm và tái tạo sợi tóc trước khi tạo kiểu mới.',
        '- Gội đầu dưỡng sinh: thư giãn da đầu và nuôi dưỡng chân tóc khỏe hơn.',
        'Bạn có muốn mình gợi ý thẻ dịch vụ để đặt lịch ngay không?',
      ].join('\n');
    }
    return [
      'Chào bạn! Để tư vấn kiểu tóc và dịch vụ chuẩn nhất của salon, bạn chia sẻ giúp mình:',
      '- Độ dài tóc hiện tại (ngắn, ngang vai hay dài)',
      '- Tình trạng tóc (khỏe, khô xơ hay đã tẩy nhuộm)',
      '- Kiểu tóc mong muốn và phong cách cá nhân của bạn nhé!',
    ].join('\n');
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

      const formatted = this.formatStylistReply(response.text || '');
      return (
        formatted ||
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

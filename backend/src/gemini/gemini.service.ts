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
  private readonly modelName = 'gemini-2.5-flash';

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
   * Tư vấn phong cách tóc với AI Stylist (Google Gemini)
   */
  async chatWithAIStylist(message: string, context?: string): Promise<string> {
    if (!this.ai || !this.apiKey) {
      return `[Google Gemini AI Stylist] Chào bạn! Đối với câu hỏi "${message}", salon chúng tôi khuyên bạn nên chọn kiểu tóc phù hợp với dáng mặt, chất tóc dày mỏng và phong cách cá nhân. Bạn có thể sử dụng tính năng "Thử kiểu tóc bằng AI" trên app để xem trước diện mạo nhé!`;
    }

    try {
      const systemInstruction = `Bạn là Chuyên gia Tư vấn Tóc AI của Salon Tóc Thông Minh (Hair Salon AI).
Bạn thân thiện, chuyên nghiệp, am hiểu mọi xu hướng tóc nam, tóc nữ, uốn, nhuộm, tẩy, phục hồi và chăm sóc tóc.
Hãy trả lời ngắn gọn, tinh tế và hấp dẫn khách hàng đặt lịch hoặc thử kiểu tóc mới.`;

      const prompt = `${context ? `Ngữ cảnh: ${context}\n` : ''}Khách hàng hỏi: ${message}`;

      const response = await this.ai.models.generateContent({
        model: this.modelName,
        contents: [prompt],
        config: {
          systemInstruction,
        },
      });

      return response.text || 'Xin lỗi, hiện tại tôi chưa thể đưa ra câu trả lời. Vui lòng thử lại sau.';
    } catch (error) {
      this.logger.error('Error calling Gemini for chat:', error);
      return 'Hệ thống AI đang bận xử lý, xin quý khách thử lại trong giây lát.';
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

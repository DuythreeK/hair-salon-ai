import { Injectable, NotFoundException, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AITryOnResult } from './entities/ai-try-on-result.entity';
import { GeminiService, HairStyleAnalysisResult } from '../gemini/gemini.service';
import { HairStylesService } from '../hair-styles/hair-styles.service';
import { CreateAITryOnDto } from './dto/create-ai-try-on.dto';

export interface TryOnSimulationResponse {
  resultId?: string;
  hairStyleId: string;
  hairStyleName: string;
  originalImageUrl: string;
  resultImageUrl: string;
  geminiAnalysis: HairStyleAnalysisResult;
  createdAt: Date;
}

@Injectable()
export class AITryOnResultsService {
  private readonly logger = new Logger(AITryOnResultsService.name);

  constructor(
    @InjectRepository(AITryOnResult)
    private readonly aiTryOnResultRepository: Repository<AITryOnResult>,
    private readonly geminiService: GeminiService,
    private readonly hairStylesService: HairStylesService,
  ) {}

  /**
   * Chạy thử kiểu tóc bằng Google Gemini AI (Multimodal Image + Prompt Analysis)
   */
  async simulateTryOn(dto: CreateAITryOnDto): Promise<TryOnSimulationResponse> {
    // 1. Tìm thông tin kiểu tóc mẫu từ MySQL
    const hairStyle = await this.hairStylesService.findOne(dto.hairStyleId);
    if (!hairStyle) {
      throw new NotFoundException(`Kiểu tóc với ID ${dto.hairStyleId} không tồn tại.`);
    }

    const hairStyleName = dto.hairStyleName || hairStyle.name;
    const originalImage = dto.originalImageUrl || dto.imageBase64 || hairStyle.imageUrl;

    // 2. Gọi Google Gemini API phân tích khuôn mặt & độ phù hợp kiểu tóc
    const geminiAnalysis = await this.geminiService.analyzeHairStyleCompatibility(
      hairStyleName,
      dto.imageBase64,
    );

    // 3. Chuẩn bị kết quả ảnh mô phỏng
    const resultImageUrl = hairStyle.imageUrl;

    // 4. Nếu có customerId, lưu kết quả thử kiểu tóc vào CSDL MySQL (bảng ai_try_on_results)
    let savedResult: AITryOnResult | null = null;
    if (dto.customerId) {
      try {
        const newRecord = this.aiTryOnResultRepository.create({
          customerId: dto.customerId,
          hairStyleId: dto.hairStyleId,
          originalImageUrl: originalImage,
          resultImageUrl: resultImageUrl,
        });
        savedResult = await this.aiTryOnResultRepository.save(newRecord);
      } catch (e) {
        this.logger.warn('Failed to save AI try-on result to DB (customerId may not exist):', e);
      }
    }

    return {
      resultId: savedResult?.id,
      hairStyleId: hairStyle.id,
      hairStyleName: hairStyle.name,
      originalImageUrl: originalImage,
      resultImageUrl,
      geminiAnalysis,
      createdAt: savedResult?.createdAt || new Date(),
    };
  }

  /**
   * Lấy lịch sử thử kiểu tóc AI của khách hàng từ MySQL
   */
  async findByCustomer(customerId: string): Promise<AITryOnResult[]> {
    return this.aiTryOnResultRepository.find({
      where: { customerId },
      relations: ['hairStyle'],
      order: { createdAt: 'DESC' },
    });
  }
}

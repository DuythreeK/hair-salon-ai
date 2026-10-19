import { Controller, Post, Body, Get, Param } from '@nestjs/common';
import { AITryOnResultsService } from './ai-try-on-results.service';
import { CreateAITryOnDto } from './dto/create-ai-try-on.dto';

@Controller('ai-try-on-results')
export class AITryOnResultsController {
  constructor(
    private readonly aiTryOnResultsService: AITryOnResultsService,
  ) {}

  /**
   * POST /ai-try-on-results/simulate
   * Thử kiểu tóc bằng Google Gemini API và lưu kết quả vào MySQL
   */
  @Post('simulate')
  async simulate(@Body() dto: CreateAITryOnDto) {
    return this.aiTryOnResultsService.simulateTryOn(dto);
  }

  /**
   * GET /ai-try-on-results/customer/:customerId
   * Lấy danh sách kết quả thử kiểu tóc AI của khách hàng từ MySQL
   */
  @Get('customer/:customerId')
  async findByCustomer(@Param('customerId') customerId: string) {
    return this.aiTryOnResultsService.findByCustomer(customerId);
  }
}

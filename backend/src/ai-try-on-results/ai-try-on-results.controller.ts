import {
  Controller,
  Post,
  Get,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  Res,
  Req,
  UseInterceptors,
  UploadedFile,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Request, Response } from 'express';
import {
  AITryOnResultsService,
  MAX_IMAGE_SIZE_BYTES,
} from './ai-try-on-results.service';
import {
  CreateAITryOnDto,
  GetTryOnHistoryQueryDto,
  SignedMediaQueryDto,
  UploadPortraitDto,
} from './dto/create-ai-try-on.dto';
import { AuthService } from '../auth/auth.service';

interface MulterUploadedFile {
  buffer: Buffer;
  mimetype: string;
  originalname: string;
  size: number;
}

@Controller(['ai-try-on-results', 'api/v1/ai-try-on-results'])
export class AITryOnResultsController {
  constructor(
    private readonly aiTryOnResultsService: AITryOnResultsService,
    private readonly authService: AuthService,
  ) {}

  /**
   * Trích xuất userId từ Bearer JWT Token hoặc header x-user-id / customerId
   */
  private extractUserIdFromRequest(
    req: Request,
    fallbackId?: string,
  ): string {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.slice(7).trim();
      if (token && !token.startsWith('mock-dev-token-')) {
        const payload = this.authService.verifyToken(token);
        return String(payload.sub);
      }
    }

    const headerUserId = req.headers['x-user-id'];
    if (typeof headerUserId === 'string' && /^\d+$/.test(headerUserId.trim())) {
      return headerUserId.trim();
    }

    if (fallbackId && /^\d+$/.test(fallbackId.trim())) {
      return fallbackId.trim();
    }

    return '1';
  }

  /**
   * POST /ai-try-on-results/upload
   * Upload ảnh cá nhân (chấp nhận multipart/form-data hoặc base64 JSON)
   */
  @Post('upload')
  @UseInterceptors(
    FileInterceptor('image', {
      limits: { fileSize: MAX_IMAGE_SIZE_BYTES },
    }),
  )
  @HttpCode(HttpStatus.CREATED)
  async uploadPortrait(
    @Req() req: Request,
    @UploadedFile() file?: MulterUploadedFile,
    @Body() dto?: UploadPortraitDto,
  ) {
    const userId = this.extractUserIdFromRequest(req);
    return this.aiTryOnResultsService.uploadPortrait(userId, file, dto);
  }

  /**
   * DELETE /ai-try-on-results/upload/:filename
   * Xóa ảnh chân dung đã chọn trước khi gửi xử lý AI
   */
  @Delete(['upload/:filename', 'upload/originals/:filename'])
  async deleteUploadedDraft(
    @Req() req: Request,
    @Param('filename') filename: string,
  ) {
    const userId = this.extractUserIdFromRequest(req);
    return this.aiTryOnResultsService.deleteUploadedDraftImage(filename, userId);
  }

  /**
   * POST /ai-try-on-results/try-on (và alias /simulate)
   * Gửi yêu cầu tạo ảnh mô phỏng kiểu tóc bằng AI
   */
  @Post(['try-on', 'simulate'])
  @HttpCode(HttpStatus.CREATED)
  async executeTryOn(
    @Req() req: Request,
    @Body() dto: CreateAITryOnDto,
  ) {
    const userId = this.extractUserIdFromRequest(req, dto.customerId);
    return this.aiTryOnResultsService.executeTryOn(dto, userId);
  }

  /**
   * PATCH /ai-try-on-results/:id/save
   * Lưu kết quả thử kiểu tóc vào trang cá nhân
   */
  @Patch(':id/save')
  async saveResult(
    @Req() req: Request,
    @Param('id') id: string,
  ) {
    const userId = this.extractUserIdFromRequest(req);
    return this.aiTryOnResultsService.markResultAsSaved(id, userId);
  }

  /**
   * GET /ai-try-on-results/my-history
   * Lấy danh sách lịch sử thử kiểu tóc của tài khoản đang đăng nhập
   */
  @Get('my-history')
  async getMyHistory(
    @Req() req: Request,
    @Query() query: GetTryOnHistoryQueryDto,
  ) {
    const userId = this.extractUserIdFromRequest(req, query.customerId);
    const savedOnly = query.savedOnly === 'true' || query.savedOnly === '1';
    return this.aiTryOnResultsService.findMyHistory(userId, savedOnly);
  }

  /**
   * GET /ai-try-on-results/customer/:customerId
   * Tương thích ngược lấy danh sách kết quả theo customerId
   */
  @Get('customer/:customerId')
  async findByCustomer(
    @Req() req: Request,
    @Param('customerId') customerId: string,
  ) {
    const userId = this.extractUserIdFromRequest(req, customerId);
    return this.aiTryOnResultsService.findMyHistory(userId, false);
  }

  /**
   * GET /ai-try-on-results/media/:folder/:filename
   * Truy cập ảnh riêng tư qua Signed URL có thời hạn hoặc Bearer Token
   */
  @Get('media/:folder/:filename')
  async getPrivateMedia(
    @Param('folder') folder: string,
    @Param('filename') filename: string,
    @Query() query: SignedMediaQueryDto,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    let authenticatedUserId: string | undefined;
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.slice(7).trim();
      if (token && !token.startsWith('mock-dev-token-')) {
        const payload = this.authService.verifyToken(token);
        authenticatedUserId = payload.sub;
      }
    }

    const { filePath, mimeType } =
      await this.aiTryOnResultsService.resolvePrivateMediaFile(
        folder,
        filename,
        query,
        authenticatedUserId,
      );

    res.setHeader('Content-Type', mimeType);
    res.setHeader('Cache-Control', 'private, max-age=300');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return res.sendFile(filePath);
  }

  /**
   * GET /ai-try-on-results/:id
   * Xem chi tiết một kết quả thử kiểu tóc (chỉ chủ sở hữu mới có quyền)
   */
  @Get(':id')
  async findOne(
    @Req() req: Request,
    @Param('id') id: string,
  ) {
    const userId = this.extractUserIdFromRequest(req);
    return this.aiTryOnResultsService.findOneResult(id, userId);
  }

  /**
   * DELETE /ai-try-on-results/:id
   * Xóa kết quả thử tóc và tệp ảnh liên quan (chỉ chủ sở hữu mới có quyền)
   */
  @Delete(':id')
  async remove(
    @Req() req: Request,
    @Param('id') id: string,
  ) {
    const userId = this.extractUserIdFromRequest(req);
    return this.aiTryOnResultsService.deleteResult(id, userId);
  }
}

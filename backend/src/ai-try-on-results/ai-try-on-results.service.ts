import {
  Injectable,
  Optional,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
  UnauthorizedException,
  PayloadTooLargeException,
  UnsupportedMediaTypeException,
  HttpException,
  HttpStatus,
  Logger,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, MoreThanOrEqual } from 'typeorm';
import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';
import type sharpType from 'sharp';
// eslint-disable-next-line @typescript-eslint/no-var-requires
const sharpModule = require('sharp');
const sharp: typeof sharpType = sharpModule.default || sharpModule;
import { AITryOnResult } from './entities/ai-try-on-result.entity';
import { Customer } from '../customers/entities/customer.entity';
import { HairStyle } from '../hair-styles/entities/hair-style.entity';
import { Service } from '../services/entities/service.entity';
import { HairStylesService } from '../hair-styles/hair-styles.service';
import { AIHairstyleProvider } from './ai-hairstyle.provider';
import { CloudinaryService } from '../cloudinary/cloudinary.service';
import { AITryOnStatus } from '../common/enums/ai-try-on-status.enum';
import {
  CreateAITryOnDto,
  SignedMediaQueryDto,
  UploadPortraitDto,
} from './dto/create-ai-try-on.dto';

export const MAX_IMAGE_SIZE_BYTES = 10 * 1024 * 1024; // 10MB
const MIN_IMAGE_SIZE_BYTES = 64;
const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/jpg', 'image/png'] as const;

export interface UploadedImageResponse {
  imageKey: string;
  mimeType: 'image/jpeg' | 'image/png';
  sizeBytes: number;
  signedUrl: string;
}

export interface TryOnResultItemResponse {
  id: string;
  customerId: string;
  hairStyleId: string;
  hairStyleName: string;
  hairStyleDescription: string | null;
  genderCategory: string;
  originalImageKey: string;
  originalImageUrl: string;
  resultImageKey: string | null;
  resultImageUrl: string | null;
  status: AITryOnStatus;
  consentGiven: boolean;
  consentAt: Date | null;
  processingTimeMs: number | null;
  cost: number | null;
  errorMessage: string | null;
  isSaved: boolean;
  suggestedServices: Array<{
    id: string;
    name: string;
    price: number;
    durationMinutes: number;
  }>;
  createdAt: Date;
  updatedAt: Date;
}

interface PendingTryOnDraft {
  draftId: string;
  customerId: string;
  hairStyle: HairStyle;
  originalKey: string;
  portraitBuffer: Buffer;
  portraitMimeType: 'image/jpeg' | 'image/png';
  resultBuffer: Buffer;
  resultMimeType: 'image/jpeg' | 'image/png';
  processingTimeMs: number;
  cost: number;
  consentAt: Date;
  createdAt: Date;
}

const DRAFT_TTL_MS = 30 * 60 * 1000; // 30 phút

@Injectable()
export class AITryOnResultsService implements OnModuleInit {
  private readonly logger = new Logger(AITryOnResultsService.name);
  private readonly pendingDrafts = new Map<string, PendingTryOnDraft>();
  private readonly customerIdCache = new Map<string, string>();
  private readonly storageRoot: string;
  private readonly originalsDir: string;
  private readonly generatedDir: string;
  private readonly signingSecret: string;
  private readonly signedUrlTtlSeconds: number;
  private readonly dailyLimit: number;
  private readonly cooldownSeconds: number;

  constructor(
    @InjectRepository(AITryOnResult)
    private readonly aiTryOnResultRepository: Repository<AITryOnResult>,
    @InjectRepository(Customer)
    private readonly customerRepository: Repository<Customer>,
    @InjectRepository(Service)
    private readonly serviceRepository: Repository<Service>,
    private readonly hairStylesService: HairStylesService,
    private readonly aiHairstyleProvider: AIHairstyleProvider,
    private readonly configService: ConfigService,
    @Optional() private readonly cloudinaryService?: CloudinaryService,
  ) {
    const configuredRoot = this.configService.get<string>(
      'STORAGE_ROOT',
      'storage/uploads/ai-hairstyle',
    );
    this.storageRoot = path.isAbsolute(configuredRoot)
      ? configuredRoot
      : path.resolve(process.cwd(), configuredRoot);
    this.originalsDir = path.join(this.storageRoot, 'originals');
    this.generatedDir = path.join(this.storageRoot, 'generated');

    this.signingSecret = this.configService.get<string>(
      'MEDIA_SIGNING_SECRET',
      this.configService.get<string>(
        'JWT_SECRET',
        'hair-salon-ai-media-signing-secret-2026',
      ),
    );
    this.signedUrlTtlSeconds = Number(
      this.configService.get<number>('MEDIA_URL_TTL_SECONDS', 3600),
    );
    this.dailyLimit = Number(
      this.configService.get<number>('AI_TRY_ON_DAILY_LIMIT', 10),
    );
    this.cooldownSeconds = Number(
      this.configService.get<number>('AI_TRY_ON_COOLDOWN_SECONDS', 10),
    );

    this.ensureStorageDirectories();
  }

  async onModuleInit(): Promise<void> {
    this.ensureStorageDirectories();
    await this.ensureDatabaseColumns();
  }

  /**
   * Khởi tạo cấu trúc thư mục lưu trữ ảnh cá nhân và ảnh AI tách biệt
   */
  private ensureStorageDirectories(): void {
    try {
      fs.mkdirSync(this.originalsDir, { recursive: true });
      fs.mkdirSync(this.generatedDir, { recursive: true });
    } catch (err) {
      this.logger.error('Failed to initialize storage directories', err);
    }
  }

  /**
   * Đảm bảo các cột mới tồn tại trong bảng ai_try_on_results khi khởi chạy
   */
  private async ensureDatabaseColumns(): Promise<void> {
    try {
      const statusCol: unknown[] = await this.aiTryOnResultRepository.query(
        'SHOW COLUMNS FROM `ai_try_on_results` LIKE "status"',
      );
      if (!statusCol || statusCol.length === 0) {
        await this.aiTryOnResultRepository.query(
          'ALTER TABLE `ai_try_on_results` ' +
            'MODIFY COLUMN `resultImageUrl` VARCHAR(255) NULL, ' +
            'ADD COLUMN `status` VARCHAR(20) NOT NULL DEFAULT "PENDING", ' +
            'ADD COLUMN `consentGiven` TINYINT(1) NOT NULL DEFAULT 1, ' +
            'ADD COLUMN `consentAt` TIMESTAMP NULL, ' +
            'ADD COLUMN `processingTimeMs` INT UNSIGNED NULL, ' +
            'ADD COLUMN `cost` DECIMAL(10,4) NULL, ' +
            'ADD COLUMN `errorMessage` VARCHAR(255) NULL, ' +
            'ADD COLUMN `isSaved` TINYINT(1) NOT NULL DEFAULT 0, ' +
            'ADD COLUMN `updatedAt` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP',
        );
      }
    } catch {
      // Bỏ qua trong môi trường unit test dùng mock repository
    }
  }

  /**
   * Xác định customerId hợp lệ từ userId trong JWT Token
   */
  async resolveOwnedCustomerId(userId?: string): Promise<string> {
    if (!userId || !/^\d+$/.test(String(userId).trim())) {
      throw new UnauthorizedException(
        'Vui lòng đăng nhập để sử dụng tính năng thử kiểu tóc AI.',
      );
    }

    const cleanId = String(userId).trim();
    const cachedCustomerId = this.customerIdCache.get(cleanId);
    if (cachedCustomerId) {
      return cachedCustomerId;
    }

    const byUserId = await this.customerRepository.findOne({
      where: { userId: cleanId },
    });
    if (byUserId) {
      const resolved = String(byUserId.id);
      this.customerIdCache.set(cleanId, resolved);
      return resolved;
    }

    const byCustomerId = await this.customerRepository.findOne({
      where: { id: cleanId },
    });
    if (byCustomerId) {
      const resolved = String(byCustomerId.id);
      this.customerIdCache.set(cleanId, resolved);
      return resolved;
    }

    const created = await this.customerRepository.save(
      this.customerRepository.create({
        userId: cleanId,
        membershipLevel: 'NORMAL',
      }),
    );
    const resolved = String(created.id);
    this.customerIdCache.set(cleanId, resolved);
    return resolved;
  }

  /**
   * Kiểm tra MIME type, kích thước và định dạng thực tế (magic bytes) của file ảnh
   */
  validateImageFile(
    buffer: Buffer | undefined | null,
    declaredMimeType?: string,
  ): { mimeType: 'image/jpeg' | 'image/png'; extension: 'jpg' | 'png' } {
    if (!buffer || !Buffer.isBuffer(buffer) || buffer.length < MIN_IMAGE_SIZE_BYTES) {
      throw new BadRequestException(
        'Dữ liệu tệp hình ảnh không hợp lệ hoặc bị rỗng.',
      );
    }

    if (buffer.length > MAX_IMAGE_SIZE_BYTES) {
      throw new PayloadTooLargeException(
        'Dung lượng ảnh vượt quá giới hạn cho phép (tối đa 10MB). Vui lòng chọn ảnh nhỏ hơn.',
      );
    }

    if (declaredMimeType) {
      const normalizedMime = declaredMimeType.trim().toLowerCase();
      if (
        !(ALLOWED_MIME_TYPES as readonly string[]).includes(normalizedMime)
      ) {
        throw new UnsupportedMediaTypeException(
          'Định dạng ảnh không được hỗ trợ. Chỉ chấp nhận ảnh JPG/JPEG hoặc PNG.',
        );
      }
    }

    const actualMime = this.aiHairstyleProvider.detectImageMime(buffer);
    if (!actualMime) {
      throw new UnsupportedMediaTypeException(
        'Nội dung tệp không phải là ảnh JPG/JPEG hoặc PNG hợp lệ.',
      );
    }

    if (
      declaredMimeType &&
      declaredMimeType.trim() !== '' &&
      this.normalizeMime(declaredMimeType) !== actualMime
    ) {
      throw new UnsupportedMediaTypeException(
        'Định dạng thực tế của tệp không khớp với khai báo MIME type.',
      );
    }

    return {
      mimeType: actualMime,
      extension: actualMime === 'image/png' ? 'png' : 'jpg',
    };
  }

  private normalizeMime(mime: string): string {
    const lower = mime.trim().toLowerCase();
    return lower === 'image/jpg' ? 'image/jpeg' : lower;
  }

  /**
   * Giải mã chuỗi Base64 thành Buffer và trích xuất MIME type nếu có prefix data URL
   */
  private parseBase64Image(
    rawBase64: string,
    fallbackMime?: string,
  ): { buffer: Buffer; declaredMime?: string } {
    const trimmed = rawBase64.trim();
    const dataUrlMatch = trimmed.match(/^data:([^;]+);base64,(.+)$/s);
    const declaredMime = dataUrlMatch ? dataUrlMatch[1] : fallbackMime;
    const base64Payload = dataUrlMatch ? dataUrlMatch[2] : trimmed;

    if (!base64Payload || !/^[A-Za-z0-9+/=\s]+$/.test(base64Payload)) {
      throw new BadRequestException('Dữ liệu ảnh Base64 không đúng định dạng.');
    }

    const buffer = Buffer.from(base64Payload, 'base64');
    return { buffer, declaredMime };
  }

  /**
   * Upload và lưu ảnh chân dung gốc vào storage/uploads/ai-hairstyle/originals/
   */
  async uploadPortrait(
    userId: string,
    file?: { buffer: Buffer; mimetype?: string; size?: number },
    dto?: UploadPortraitDto,
  ): Promise<UploadedImageResponse> {
    const customerId = await this.resolveOwnedCustomerId(userId);

    let buffer: Buffer | undefined;
    let declaredMime: string | undefined;

    if (file && file.buffer) {
      buffer = file.buffer;
      declaredMime = file.mimetype;
    } else if (dto?.imageBase64) {
      const parsed = this.parseBase64Image(dto.imageBase64, dto.mimeType);
      buffer = parsed.buffer;
      declaredMime = parsed.declaredMime;
    } else {
      throw new BadRequestException(
        'Vui lòng chọn hoặc chụp một bức ảnh chân dung để tải lên.',
      );
    }

    const { mimeType, extension } = this.validateImageFile(buffer, declaredMime);

    const uniqueId = crypto.randomUUID();
    const filename = `orig_${customerId}_${uniqueId}.${extension}`;
    const relativeKey = `originals/${filename}`;
    const absolutePath = path.join(this.originalsDir, filename);

    await fs.promises.writeFile(absolutePath, buffer);

    return {
      imageKey: relativeKey,
      mimeType,
      sizeBytes: buffer.length,
      signedUrl: this.buildSignedMediaUrl(relativeKey, customerId)!,
    };
  }

  /**
   * Kiểm tra tính hợp lệ và quyền sở hữu đối với imageKey
   */
  verifyOwnedImageKey(
    imageKey: string,
    customerId: string,
  ): { folder: 'originals' | 'generated'; filename: string; absolutePath: string } {
    const normalized = String(imageKey || '').trim().replace(/\\/g, '/');
    const match = normalized.match(
      /^(originals|generated)\/((orig|gen)_(\d+)_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp))$/i,
    );

    if (!match) {
      throw new BadRequestException('Định danh tệp ảnh (imageKey) không hợp lệ.');
    }

    const folder = match[1].toLowerCase() as 'originals' | 'generated';
    const filename = path.basename(match[2]);
    const ownerId = match[4];

    if (String(ownerId) !== String(customerId)) {
      throw new ForbiddenException(
        'Bạn không có quyền truy cập hoặc sử dụng hình ảnh của người dùng khác.',
      );
    }

    const baseDir = folder === 'originals' ? this.originalsDir : this.generatedDir;
    const absolutePath = path.join(baseDir, filename);

    return { folder, filename, absolutePath };
  }

  /**
   * Xóa ảnh chân dung vừa upload khi người dùng đổi ý hoặc chọn ảnh khác trước khi gửi AI
   */
  async deleteUploadedDraftImage(
    imageKey: string,
    userId: string,
  ): Promise<{ success: boolean; message: string }> {
    const customerId = await this.resolveOwnedCustomerId(userId);
    const normalizedKey = imageKey.startsWith('originals/')
      ? imageKey
      : `originals/${path.basename(imageKey)}`;

    const { absolutePath } = this.verifyOwnedImageKey(normalizedKey, customerId);

    const usageCount = await this.aiTryOnResultRepository.count({
      where: { originalImageUrl: normalizedKey },
    });

    if (usageCount === 0 && fs.existsSync(absolutePath)) {
      await fs.promises.unlink(absolutePath).catch(() => {});
    }

    if (this.cloudinaryService?.isConfigured()) {
      const baseNameNoExt = path.parse(path.basename(normalizedKey)).name;
      await this.cloudinaryService.deleteByPublicId(
        `salon-app/ai-try-on/originals/${baseNameNoExt}`,
      );
    }

    return {
      success: true,
      message: 'Đã xóa ảnh tải lên thành công.',
    };
  }

  /**
   * Chỉ chặn gửi trùng khi yêu cầu trước đó đang trong trạng thái PROCESSING;
   * đã gỡ bỏ giới hạn số lượt thử trong ngày và thời gian chờ giữa các lượt.
   */
  private async enforceRateLimitAndQuota(customerId: string): Promise<void> {
    const latestAttempt = await this.aiTryOnResultRepository.findOne({
      where: { customerId },
      order: { createdAt: 'DESC', id: 'DESC' },
    });

    if (latestAttempt) {
      const elapsedMs = Date.now() - new Date(latestAttempt.createdAt).getTime();

      if (
        latestAttempt.status === AITryOnStatus.PROCESSING &&
        elapsedMs < 60 * 1000
      ) {
        throw new HttpException(
          'Yêu cầu thử tóc trước đó của bạn đang được AI xử lý. Vui lòng đợi hoàn tất.',
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }
    }
  }

  /**
   * Thực hiện luồng thử kiểu tóc bằng AI (Module 2)
   */
  async executeTryOn(
    dto: CreateAITryOnDto,
    userId: string,
  ): Promise<TryOnResultItemResponse> {
    if (dto.consentGiven !== true) {
      throw new BadRequestException(
        'Bạn cần xác nhận đồng ý sử dụng ảnh cá nhân để xử lý AI trước khi tiếp tục.',
      );
    }

    const customerId = await this.resolveOwnedCustomerId(userId);
    await this.enforceRateLimitAndQuota(customerId);

    // 1. Kiểm tra kiểu tóc tồn tại (hỗ trợ cả ID số từ DB và mã hs1..hs8 từ mobile preset)
    const rawStyleId = String(dto.hairStyleId).trim();
    const hsPresetMatch = rawStyleId.match(/^hs(\d+)$/i);
    let hairStyle: HairStyle;

    if (hsPresetMatch) {
      const numericId = hsPresetMatch[1];
      try {
        hairStyle = await this.hairStylesService.findOne(numericId);
      } catch {
        const allStyles = await this.hairStylesService.findAll();
        if (!allStyles || allStyles.length === 0) {
          throw new NotFoundException(
            `Kiểu tóc với ID ${dto.hairStyleId} không tồn tại.`,
          );
        }
        hairStyle = allStyles[(Number(numericId) - 1) % allStyles.length];
      }
    } else {
      hairStyle = await this.hairStylesService.findOne(rawStyleId);
    }

    // 2. Xác thực ảnh gốc của người dùng
    let originalKey: string;
    let portraitBuffer: Buffer;
    let portraitMimeType: 'image/jpeg' | 'image/png';

    if (dto.imageKey) {
      const verified = this.verifyOwnedImageKey(dto.imageKey, customerId);
      if (!fs.existsSync(verified.absolutePath)) {
        throw new NotFoundException(
          'Không tìm thấy ảnh chân dung đã tải lên. Vui lòng tải ảnh lên lại.',
        );
      }
      portraitBuffer = await fs.promises.readFile(verified.absolutePath);
      const validated = this.validateImageFile(portraitBuffer);
      originalKey = `originals/${verified.filename}`;
      portraitMimeType = validated.mimeType;
    } else if (dto.imageBase64) {
      const uploaded = await this.uploadPortrait(userId, undefined, {
        imageBase64: dto.imageBase64,
      });
      const verified = this.verifyOwnedImageKey(uploaded.imageKey, customerId);
      portraitBuffer = await fs.promises.readFile(verified.absolutePath);
      originalKey = uploaded.imageKey;
      portraitMimeType = uploaded.mimeType;
    } else {
      throw new BadRequestException(
        'Vui lòng tải lên ảnh chân dung trước khi thử kiểu tóc bằng AI.',
      );
    }

    // 3. Chạy AI tạo ảnh nháp tạm thời — KHÔNG upload lên Cloudinary và KHÔNG ghi DB cho đến khi người dùng bấm "Lưu kết quả"
    this.pruneExpiredDrafts();
    const consentTimestamp = new Date();

    const aiOutput = await this.aiHairstyleProvider.generateHairstyleTryOn({
      portraitBuffer,
      portraitMimeType,
      hairStyleId: String(hairStyle.id),
      hairStyleName: hairStyle.name,
      hairStyleDescription: hairStyle.description,
      referenceImageUrl: hairStyle.imageUrl,
      customizationOptions: dto.customizationOptions,
    });

    // Chuẩn hóa ảnh kết quả sang JPEG để app Android/iOS hiển thị mượt (kể cả trên 4G)
    let normalizedResultBuffer = aiOutput.resultImageBuffer;
    let normalizedResultMime: 'image/jpeg' | 'image/png' =
      aiOutput.resultMimeType === 'image/png' ? 'image/png' : 'image/jpeg';

    if (aiOutput.resultMimeType === 'image/webp') {
      try {
        normalizedResultBuffer = await sharp(aiOutput.resultImageBuffer)
          .jpeg({ quality: 92 })
          .toBuffer();
        normalizedResultMime = 'image/jpeg';
      } catch {
        // Giữ nguyên buffer nếu sharp lỗi
      }
    }

    const draftId = `draft_${crypto.randomUUID()}`;
    const now = new Date();
    this.pendingDrafts.set(draftId, {
      draftId,
      customerId,
      hairStyle,
      originalKey,
      portraitBuffer,
      portraitMimeType,
      resultBuffer: normalizedResultBuffer,
      resultMimeType: normalizedResultMime,
      processingTimeMs: aiOutput.processingTimeMs,
      cost: aiOutput.cost,
      consentAt: consentTimestamp,
      createdAt: now,
    });

    const suggestedServices = await this.resolveSuggestedServices(hairStyle);
    const originalDataUrl = `data:${portraitMimeType};base64,${portraitBuffer.toString('base64')}`;
    const resultDataUrl = `data:${normalizedResultMime};base64,${normalizedResultBuffer.toString('base64')}`;

    return {
      id: draftId,
      customerId: String(customerId),
      hairStyleId: String(hairStyle.id),
      hairStyleName: hairStyle.name || `Kiểu tóc #${hairStyle.id}`,
      hairStyleDescription: hairStyle.description || null,
      genderCategory: hairStyle.genderCategory || 'UNISEX',
      originalImageKey: originalKey,
      originalImageUrl: originalDataUrl,
      resultImageKey: null,
      resultImageUrl: resultDataUrl,
      status: AITryOnStatus.COMPLETED,
      consentGiven: true,
      consentAt: consentTimestamp,
      processingTimeMs: aiOutput.processingTimeMs,
      cost: aiOutput.cost,
      errorMessage: null,
      isSaved: false,
      suggestedServices,
      createdAt: now,
      updatedAt: now,
    };
  }

  private pruneExpiredDrafts(): void {
    const now = Date.now();
    for (const [key, draft] of this.pendingDrafts.entries()) {
      if (now - draft.createdAt.getTime() > DRAFT_TTL_MS) {
        this.pendingDrafts.delete(key);
      }
    }
  }

  /**
   * Kiểm tra quyền sở hữu đối với một bản ghi AITryOnResult
   */
  private async findOwnedResultOrFail(
    resultId: string,
    customerId: string,
  ): Promise<AITryOnResult> {
    if (!resultId || !/^\d+$/.test(String(resultId).trim())) {
      throw new BadRequestException(`ID kết quả "${resultId}" không hợp lệ.`);
    }

    const record = await this.aiTryOnResultRepository.findOne({
      where: { id: String(resultId).trim() },
      relations: ['hairStyle', 'hairStyle.staffSkills', 'hairStyle.staffSkills.service'],
    });

    if (!record) {
      throw new NotFoundException(
        `Không tìm thấy kết quả thử kiểu tóc với ID #${resultId}.`,
      );
    }

    if (String(record.customerId) !== String(customerId)) {
      throw new ForbiddenException(
        'Bạn không có quyền xem hoặc thao tác trên kết quả thử tóc của người dùng khác.',
      );
    }

    return record;
  }

  /**
   * Đưa bản nháp AI trong bộ nhớ (pendingDrafts) lên Cloudinary / ổ đĩa và lưu bản ghi chính thức vào MySQL
   * thuộc quyền sở hữu của ownerCustomerId.
   */
  private async persistPendingDraft(
    draft: PendingTryOnDraft,
    ownerCustomerId: string,
  ): Promise<AITryOnResult> {
    const targetCustomerId = String(ownerCustomerId);
    let storedOriginalUrl = draft.originalKey;
    const origPublicId = path.parse(path.basename(draft.originalKey)).name;

    const generatedBaseName = `gen_${targetCustomerId}_${crypto.randomUUID()}`;
    const ext = draft.resultMimeType === 'image/png' ? 'png' : 'jpg';
    const generatedFilename = `${generatedBaseName}.${ext}`;
    let storedResultUrl = `generated/${generatedFilename}`;

    if (this.cloudinaryService?.isConfigured()) {
      // Upload song song ảnh gốc & ảnh kết quả AI lên Cloudinary để giảm một nửa thời gian chờ
      const [origUpload, genUpload] = await Promise.all([
        this.cloudinaryService
          .uploadBuffer(draft.portraitBuffer, {
            folder: 'salon-app/ai-try-on/originals',
            publicId: origPublicId,
            format: 'jpg',
          })
          .catch((cloudErr) => {
            this.logger.warn(
              `Upload ảnh gốc lên Cloudinary thất bại, giữ lưu cục bộ: ${
                cloudErr instanceof Error ? cloudErr.message : String(cloudErr)
              }`,
            );
            return null;
          }),
        this.cloudinaryService
          .uploadBuffer(draft.resultBuffer, {
            folder: 'salon-app/ai-try-on/generated',
            publicId: generatedBaseName,
            format: 'jpg',
          })
          .catch((cloudErr) => {
            this.logger.warn(
              `Upload ảnh kết quả lên Cloudinary thất bại, chuyển sang lưu cục bộ: ${
                cloudErr instanceof Error ? cloudErr.message : String(cloudErr)
              }`,
            );
            return null;
          }),
      ]);

      if (origUpload?.secureUrl) {
        storedOriginalUrl = origUpload.secureUrl;
      }
      if (genUpload?.secureUrl) {
        storedResultUrl = genUpload.secureUrl;
      } else {
        const generatedAbsPath = path.join(this.generatedDir, generatedFilename);
        await fs.promises.writeFile(generatedAbsPath, draft.resultBuffer);
      }
    } else {
      const generatedAbsPath = path.join(this.generatedDir, generatedFilename);
      await fs.promises.writeFile(generatedAbsPath, draft.resultBuffer);
    }

    const officialRecord = this.aiTryOnResultRepository.create({
      customerId: targetCustomerId,
      hairStyleId: String(draft.hairStyle.id),
      originalImageUrl: storedOriginalUrl,
      resultImageUrl: storedResultUrl,
      status: AITryOnStatus.COMPLETED,
      consentGiven: true,
      consentAt: draft.consentAt,
      processingTimeMs: draft.processingTimeMs,
      cost: draft.cost,
      errorMessage: null,
      isSaved: true,
    });

    const saved = await this.aiTryOnResultRepository.save(officialRecord);
    saved.hairStyle = draft.hairStyle;
    this.pendingDrafts.delete(draft.draftId);
    return saved;
  }

  /**
   * Lưu bản nháp AI từ phiên tư vấn của nhân viên trực tiếp vào hồ sơ khách hàng của lịch hẹn
   */
  async persistDraftForCustomer(
    draftId: string,
    targetCustomerId: string,
  ): Promise<AITryOnResult | null> {
    const trimmedId = String(draftId || '').trim();
    if (!trimmedId.startsWith('draft_') || !/^\d+$/.test(String(targetCustomerId || '').trim())) {
      return null;
    }

    this.pruneExpiredDrafts();
    const draft = this.pendingDrafts.get(trimmedId);
    if (!draft) {
      return null;
    }

    return this.persistPendingDraft(draft, String(targetCustomerId).trim());
  }

  /**
   * Lưu kết quả thử tóc chính thức: lúc này mới upload ảnh lên Cloudinary và ghi bản ghi vào MySQL
   */
  async markResultAsSaved(
    resultId: string,
    userId: string,
  ): Promise<TryOnResultItemResponse> {
    const customerId = await this.resolveOwnedCustomerId(userId);
    const trimmedId = String(resultId || '').trim();

    if (trimmedId.startsWith('draft_')) {
      this.pruneExpiredDrafts();
      const draft = this.pendingDrafts.get(trimmedId);
      if (!draft) {
        throw new NotFoundException(
          'Kết quả thử tóc tạm thời đã hết hạn. Vui lòng thử tạo lại.',
        );
      }
      if (String(draft.customerId) !== String(customerId)) {
        throw new ForbiddenException(
          'Bạn không có quyền lưu kết quả thử tóc của người dùng khác.',
        );
      }

      const saved = await this.persistPendingDraft(draft, customerId);
      return this.formatResultResponse(saved, customerId);
    }

    const record = await this.findOwnedResultOrFail(trimmedId, customerId);

    if (record.status !== AITryOnStatus.COMPLETED || !record.resultImageUrl) {
      throw new BadRequestException(
        'Chỉ có thể lưu những kết quả thử kiểu tóc đã xử lý hoàn tất.',
      );
    }

    record.isSaved = true;
    const updated = await this.aiTryOnResultRepository.save(record);
    return this.formatResultResponse(updated, customerId);
  }

  /**
   * Lấy danh sách lịch sử thử tóc của người dùng đang đăng nhập
   */
  async findMyHistory(
    userId: string,
    savedOnly: boolean = false,
  ): Promise<TryOnResultItemResponse[]> {
    const customerId = await this.resolveOwnedCustomerId(userId);
    const whereClause: Record<string, unknown> = { customerId };
    if (savedOnly) {
      whereClause.isSaved = true;
    }

    const records = await this.aiTryOnResultRepository.find({
      where: whereClause,
      relations: ['hairStyle'],
      order: { createdAt: 'DESC', id: 'DESC' },
    });

    return Promise.all(
      records.map((record) => this.formatResultResponse(record, customerId)),
    );
  }

  /**
   * Xem chi tiết 1 kết quả thử tóc (chỉ chủ sở hữu mới có quyền)
   */
  async findOneResult(
    resultId: string,
    userId: string,
  ): Promise<TryOnResultItemResponse> {
    const customerId = await this.resolveOwnedCustomerId(userId);
    const record = await this.findOwnedResultOrFail(resultId, customerId);
    return this.formatResultResponse(record, customerId);
  }

  /**
   * Xóa kết quả thử tóc và dọn dẹp các tệp ảnh vật lý liên quan trên ổ đĩa
   */
  async deleteResult(
    resultId: string,
    userId: string,
  ): Promise<{ success: boolean; deletedId: string; message: string }> {
    const customerId = await this.resolveOwnedCustomerId(userId);
    const record = await this.findOwnedResultOrFail(resultId, customerId);

    const origKey = record.originalImageUrl;
    const genKey = record.resultImageUrl;

    await this.aiTryOnResultRepository.remove(record);

    // Xóa file kết quả AI (Cloudinary hoặc thư mục cục bộ generated/)
    if (genKey && genKey.includes('res.cloudinary.com')) {
      await this.cloudinaryService?.deleteByUrl(genKey);
    } else if (genKey && genKey.startsWith('generated/')) {
      const genPath = path.join(this.generatedDir, path.basename(genKey));
      if (fs.existsSync(genPath)) {
        await fs.promises.unlink(genPath).catch(() => {});
      }
    }

    // Xóa file ảnh gốc nếu không còn bản ghi nào khác tham chiếu tới
    if (origKey && origKey.includes('res.cloudinary.com')) {
      const remainingRefs = await this.aiTryOnResultRepository.count({
        where: { originalImageUrl: origKey },
      });
      if (remainingRefs === 0) {
        await this.cloudinaryService?.deleteByUrl(origKey);
      }
    } else if (origKey && origKey.startsWith('originals/')) {
      const remainingRefs = await this.aiTryOnResultRepository.count({
        where: { originalImageUrl: origKey },
      });
      if (remainingRefs === 0) {
        const origPath = path.join(this.originalsDir, path.basename(origKey));
        if (fs.existsSync(origPath)) {
          await fs.promises.unlink(origPath).catch(() => {});
        }
      }
    }

    return {
      success: true,
      deletedId: String(resultId),
      message: 'Đã xóa kết quả thử kiểu tóc và hình ảnh liên quan.',
    };
  }

  /**
   * Tạo URL truy cập ảnh riêng tư có chữ ký HMAC-SHA256 và thời hạn (TTL)
   */
  buildSignedMediaUrl(
    relativeKey: string | null,
    customerId: string,
  ): string | null {
    if (!relativeKey) {
      return null;
    }
    if (/^https?:\/\//i.test(relativeKey)) {
      return relativeKey;
    }

    const cleanKey = relativeKey.replace(/\\/g, '/');
    const expires = Math.floor(Date.now() / 1000) + this.signedUrlTtlSeconds;
    const payload = `${cleanKey}:${customerId}:${expires}`;
    const sig = crypto
      .createHmac('sha256', this.signingSecret)
      .update(payload)
      .digest('hex');

    return `/ai-try-on-results/media/${cleanKey}?uid=${encodeURIComponent(customerId)}&expires=${expires}&sig=${sig}`;
  }

  /**
   * Xác thực quyền truy cập và giải quyết đường dẫn tệp ảnh riêng tư
   */
  async resolvePrivateMediaFile(
    folder: string,
    filename: string,
    query: SignedMediaQueryDto,
    authenticatedUserId?: string,
  ): Promise<{ filePath: string; mimeType: string }> {
    if (folder !== 'originals' && folder !== 'generated') {
      throw new BadRequestException('Thư mục lưu trữ ảnh không hợp lệ.');
    }

    const safeFilename = path.basename(filename);
    const fileMatch = safeFilename.match(
      /^(orig|gen)_(\d+)_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$/i,
    );
    if (!fileMatch) {
      throw new BadRequestException('Tên tệp hình ảnh không hợp lệ.');
    }

    const fileOwnerCustomerId = fileMatch[2];
    const ext = fileMatch[3].toLowerCase();
    const relativeKey = `${folder}/${safeFilename}`;

    let isAuthorized = false;

    // Cách 1: Xác thực qua JWT Bearer Token của chủ sở hữu
    if (authenticatedUserId) {
      const requesterCustomerId =
        await this.resolveOwnedCustomerId(authenticatedUserId);
      if (String(requesterCustomerId) === String(fileOwnerCustomerId)) {
        isAuthorized = true;
      } else {
        throw new ForbiddenException(
          'Bạn không có quyền truy cập hình ảnh cá nhân của người dùng khác.',
        );
      }
    }

    // Cách 2: Xác thực qua Signed URL có thời hạn (uid, expires, sig)
    if (!isAuthorized) {
      if (!query.uid || !query.expires || !query.sig) {
        throw new UnauthorizedException(
          'Yêu cầu truy cập ảnh riêng tư cần có chữ ký hợp lệ hoặc Bearer Token.',
        );
      }

      if (String(query.uid) !== String(fileOwnerCustomerId)) {
        throw new ForbiddenException(
          'Bạn không có quyền truy cập hình ảnh của người dùng khác.',
        );
      }

      const expiresNum = Number(query.expires);
      const nowSec = Math.floor(Date.now() / 1000);
      if (Number.isNaN(expiresNum) || expiresNum < nowSec) {
        throw new ForbiddenException('Đường dẫn truy cập ảnh đã hết hạn.');
      }

      const expectedPayload = `${relativeKey}:${fileOwnerCustomerId}:${expiresNum}`;
      const expectedSig = crypto
        .createHmac('sha256', this.signingSecret)
        .update(expectedPayload)
        .digest('hex');

      const sigBuf = Buffer.from(String(query.sig), 'utf8');
      const expectedBuf = Buffer.from(expectedSig, 'utf8');

      if (
        sigBuf.length !== expectedBuf.length ||
        !crypto.timingSafeEqual(sigBuf, expectedBuf)
      ) {
        throw new ForbiddenException('Chữ ký truy cập ảnh không hợp lệ.');
      }

      isAuthorized = true;
    }

    const baseDir =
      folder === 'originals' ? this.originalsDir : this.generatedDir;
    const filePath = path.join(baseDir, safeFilename);

    if (!fs.existsSync(filePath)) {
      throw new NotFoundException('Không tìm thấy tệp hình ảnh trên máy chủ.');
    }

    return {
      filePath,
      mimeType:
        ext === 'png'
          ? 'image/png'
          : ext === 'webp'
          ? 'image/webp'
          : 'image/jpeg',
    };
  }

  /**
   * Dọn dẹp các tệp ảnh tạm không gắn với bản ghi nào sau một khoảng thời gian
   */
  async cleanupOrphanedFiles(maxAgeMs: number = 24 * 3600 * 1000): Promise<number> {
    let removedCount = 0;
    const now = Date.now();

    try {
      const files = await fs.promises.readdir(this.originalsDir);
      for (const file of files) {
        const fullPath = path.join(this.originalsDir, file);
        const stat = await fs.promises.stat(fullPath);
        if (now - stat.mtimeMs > maxAgeMs) {
          const relativeKey = `originals/${file}`;
          const count = await this.aiTryOnResultRepository.count({
            where: { originalImageUrl: relativeKey },
          });
          if (count === 0) {
            await fs.promises.unlink(fullPath).catch(() => {});
            removedCount++;
          }
        }
      }
    } catch {
      // Ignore cleanup errors
    }

    return removedCount;
  }

  /**
   * Tìm các dịch vụ gợi ý phù hợp với kiểu tóc (dựa vào StaffSkill hoặc giới tính/tên kiểu tóc)
   */
  private async resolveSuggestedServices(
    hairStyle?: HairStyle | null,
  ): Promise<
    Array<{
      id: string;
      name: string;
      price: number;
      durationMinutes: number;
    }>
  > {
    if (!hairStyle) {
      return [];
    }

    try {
      const allServices = await this.serviceRepository.find({
        where: { isAvailable: 1 },
        order: { id: 'ASC' },
      });

      if (!allServices || allServices.length === 0) {
        return [];
      }

      const lowerName = hairStyle.name.toLowerCase();
      const isMale = hairStyle.genderCategory === 'MALE';

      const matched = allServices.filter((svc) => {
        const svcName = svc.name.toLowerCase();
        if (lowerName.includes('layer') && svcName.includes('layer')) return true;
        if (lowerName.includes('fade') && svcName.includes('fade')) return true;
        if (
          (lowerName.includes('uốn') || lowerName.includes('xoăn') || lowerName.includes('sóng')) &&
          svcName.includes('uốn')
        ) {
          return true;
        }
        if (isMale && svcName.includes('cắt tóc nam')) return true;
        if (!isMale && svcName.includes('cắt tóc nữ')) return true;
        return false;
      });

      const list = matched.length > 0 ? matched.slice(0, 3) : allServices.slice(0, 2);
      return list.map((s) => ({
        id: String(s.id),
        name: s.name,
        price: Number(s.price),
        durationMinutes: Number(s.durationMinutes),
      }));
    } catch {
      return [];
    }
  }

  /**
   * Chuẩn hóa dữ liệu trả về cho Client
   */
  private async formatResultResponse(
    record: AITryOnResult,
    customerId: string,
  ): Promise<TryOnResultItemResponse> {
    const hairStyle = record.hairStyle;
    const suggestedServices = await this.resolveSuggestedServices(hairStyle);

    return {
      id: String(record.id),
      customerId: String(record.customerId),
      hairStyleId: String(record.hairStyleId),
      hairStyleName: hairStyle?.name || `Kiểu tóc #${record.hairStyleId}`,
      hairStyleDescription: hairStyle?.description || null,
      genderCategory: hairStyle?.genderCategory || 'UNISEX',
      originalImageKey: record.originalImageUrl,
      originalImageUrl:
        this.buildSignedMediaUrl(record.originalImageUrl, customerId) ||
        record.originalImageUrl,
      resultImageKey: record.resultImageUrl,
      resultImageUrl: this.buildSignedMediaUrl(
        record.resultImageUrl,
        customerId,
      ),
      status: record.status || AITryOnStatus.COMPLETED,
      consentGiven: Boolean(record.consentGiven),
      consentAt: record.consentAt || null,
      processingTimeMs:
        record.processingTimeMs !== undefined && record.processingTimeMs !== null
          ? Number(record.processingTimeMs)
          : null,
      cost:
        record.cost !== undefined && record.cost !== null
          ? Number(record.cost)
          : null,
      errorMessage: record.errorMessage || null,
      isSaved: Boolean(record.isSaved),
      suggestedServices,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt || record.createdAt,
    };
  }
}

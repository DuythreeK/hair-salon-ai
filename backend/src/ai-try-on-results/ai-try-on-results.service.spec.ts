import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { ConfigService } from '@nestjs/config';
import {
  BadRequestException,
  ForbiddenException,
  GatewayTimeoutException,
  NotFoundException,
  PayloadTooLargeException,
  UnsupportedMediaTypeException,
} from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import {
  AITryOnResultsService,
  MAX_IMAGE_SIZE_BYTES,
} from './ai-try-on-results.service';
import { AITryOnResult } from './entities/ai-try-on-result.entity';
import { Customer } from '../customers/entities/customer.entity';
import { Service } from '../services/entities/service.entity';
import { HairStylesService } from '../hair-styles/hair-styles.service';
import { AIHairstyleProvider } from './ai-hairstyle.provider';
import { AITryOnStatus } from '../common/enums/ai-try-on-status.enum';
import { GenderCategory } from '../common/enums/gender-category.enum';

describe('AITryOnResultsService', () => {
  let service: AITryOnResultsService;
  let tempStorageRoot: string;

  // Buffer JPEG hợp lệ (bắt đầu bằng FF D8 FF và dài >= 64 bytes)
  const validJpegBuffer = Buffer.alloc(128, 0x11);
  validJpegBuffer[0] = 0xff;
  validJpegBuffer[1] = 0xd8;
  validJpegBuffer[2] = 0xff;

  // Buffer PNG hợp lệ (bắt đầu bằng 89 50 4E 47 0D 0A 1A 0A)
  const validPngBuffer = Buffer.alloc(128, 0x22);
  validPngBuffer[0] = 0x89;
  validPngBuffer[1] = 0x50;
  validPngBuffer[2] = 0x4e;
  validPngBuffer[3] = 0x47;
  validPngBuffer[4] = 0x0d;
  validPngBuffer[5] = 0x0a;
  validPngBuffer[6] = 0x1a;
  validPngBuffer[7] = 0x0a;

  let storedRecords: AITryOnResult[] = [];
  let nextId = 1;

  const mockTryOnRepo = {
    create: jest.fn((dto: Partial<AITryOnResult>) => ({
      id: String(nextId++),
      createdAt: new Date(),
      updatedAt: new Date(),
      ...dto,
    })),
    save: jest.fn(async (entity: AITryOnResult) => {
      const idx = storedRecords.findIndex((r) => r.id === entity.id);
      const saved = {
        ...entity,
        id: entity.id || String(nextId++),
        createdAt: entity.createdAt || new Date(),
        updatedAt: new Date(),
      };
      if (idx >= 0) {
        storedRecords[idx] = saved;
      } else {
        storedRecords.push(saved);
      }
      return saved;
    }),
    findOne: jest.fn(async ({ where }: { where: Partial<AITryOnResult> }) => {
      if (where.id) {
        return storedRecords.find((r) => String(r.id) === String(where.id)) || null;
      }
      if (where.customerId) {
        const list = storedRecords.filter(
          (r) => String(r.customerId) === String(where.customerId),
        );
        return list.length > 0 ? list[list.length - 1] : null;
      }
      return null;
    }),
    find: jest.fn(async ({ where }: { where: Partial<AITryOnResult> }) => {
      return storedRecords.filter((r) => {
        if (where.customerId && String(r.customerId) !== String(where.customerId)) {
          return false;
        }
        if (where.isSaved !== undefined && Boolean(r.isSaved) !== Boolean(where.isSaved)) {
          return false;
        }
        return true;
      });
    }),
    count: jest.fn(async ({ where }: { where: Partial<AITryOnResult> }) => {
      return storedRecords.filter((r) => {
        if (
          where.originalImageUrl &&
          r.originalImageUrl !== where.originalImageUrl
        ) {
          return false;
        }
        if (
          where.customerId &&
          String(r.customerId) !== String(where.customerId)
        ) {
          return false;
        }
        return true;
      }).length;
    }),
    remove: jest.fn(async (entity: AITryOnResult) => {
      storedRecords = storedRecords.filter((r) => r.id !== entity.id);
      return entity;
    }),
    query: jest.fn().mockResolvedValue([{ Field: 'status' }]),
  };

  const mockCustomerRepo = {
    findOne: jest.fn(async ({ where }: { where: { userId?: string; id?: string } }) => {
      const target = where.userId || where.id;
      if (target === '1') return { id: '1', userId: '1', membershipLevel: 'VIP' };
      if (target === '2') return { id: '2', userId: '2', membershipLevel: 'NORMAL' };
      return null;
    }),
    create: jest.fn((dto: Partial<Customer>) => dto),
    save: jest.fn(async (dto: Partial<Customer>) => ({ id: '99', ...dto })),
  };

  const mockServiceRepo = {
    find: jest.fn().mockResolvedValue([
      {
        id: '1',
        name: 'Cắt tóc nữ',
        price: 150000,
        durationMinutes: 45,
        isAvailable: 1,
      },
      {
        id: '3',
        name: 'Uốn tóc',
        price: 800000,
        durationMinutes: 120,
        isAvailable: 1,
      },
    ]),
  };

  const mockHairStylesService = {
    findOne: jest.fn(async (id: string) => {
      if (id === '999') {
        throw new NotFoundException(`Kiểu tóc với ID ${id} không tồn tại.`);
      }
      return {
        id: String(id),
        name: 'Uốn xoăn sóng',
        genderCategory: GenderCategory.FEMALE,
        description: 'Kiểu tóc uốn xoăn sóng Hàn Quốc',
        imageUrl: 'https://example.com/hairstyles/uon.jpg',
      };
    }),
  };

  const mockAIProvider = {
    detectImageMime: jest.fn((buffer: Buffer) => {
      if (!buffer || buffer.length < 8) return null;
      if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
        return 'image/jpeg';
      }
      if (
        buffer[0] === 0x89 &&
        buffer[1] === 0x50 &&
        buffer[2] === 0x4e &&
        buffer[3] === 0x47
      ) {
        return 'image/png';
      }
      return null;
    }),
    generateHairstyleTryOn: jest.fn(),
  };

  beforeEach(async () => {
    storedRecords = [];
    nextId = 1;
    jest.clearAllMocks();

    tempStorageRoot = fs.mkdtempSync(
      path.join(os.tmpdir(), 'salon-ai-hairstyle-test-'),
    );

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AITryOnResultsService,
        { provide: getRepositoryToken(AITryOnResult), useValue: mockTryOnRepo },
        { provide: getRepositoryToken(Customer), useValue: mockCustomerRepo },
        { provide: getRepositoryToken(Service), useValue: mockServiceRepo },
        { provide: HairStylesService, useValue: mockHairStylesService },
        { provide: AIHairstyleProvider, useValue: mockAIProvider },
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string, defaultVal?: unknown) => {
              if (key === 'STORAGE_ROOT') return tempStorageRoot;
              if (key === 'MEDIA_SIGNING_SECRET') return 'test-signing-secret';
              if (key === 'MEDIA_URL_TTL_SECONDS') return 3600;
              if (key === 'AI_TRY_ON_DAILY_LIMIT') return 10;
              if (key === 'AI_TRY_ON_COOLDOWN_SECONDS') return 0;
              return defaultVal;
            }),
          },
        },
      ],
    }).compile();

    service = module.get<AITryOnResultsService>(AITryOnResultsService);
  });

  afterEach(() => {
    if (tempStorageRoot && fs.existsSync(tempStorageRoot)) {
      fs.rmSync(tempStorageRoot, { recursive: true, force: true });
    }
  });

  it('1. Test upload ảnh đúng định dạng (JPG & PNG hợp lệ)', async () => {
    const jpgResult = await service.uploadPortrait('1', {
      buffer: validJpegBuffer,
      mimetype: 'image/jpeg',
      size: validJpegBuffer.length,
    });

    expect(jpgResult.imageKey).toMatch(
      /^originals\/orig_1_[0-9a-f-]{36}\.jpg$/,
    );
    expect(jpgResult.mimeType).toBe('image/jpeg');
    expect(jpgResult.signedUrl).toContain('/ai-try-on-results/media/originals/');

    const savedFilePath = path.join(tempStorageRoot, jpgResult.imageKey);
    expect(fs.existsSync(savedFilePath)).toBe(true);

    const pngResult = await service.uploadPortrait('1', {
      buffer: validPngBuffer,
      mimetype: 'image/png',
      size: validPngBuffer.length,
    });
    expect(pngResult.imageKey).toMatch(
      /^originals\/orig_1_[0-9a-f-]{36}\.png$/,
    );
    expect(pngResult.mimeType).toBe('image/png');
  });

  it('2. Test upload file sai định dạng (file giả mạo đuôi .jpg nhưng nội dung không phải JPG/PNG)', async () => {
    const fakePdfBuffer = Buffer.alloc(128, 0x25); // %PDF...
    await expect(
      service.uploadPortrait('1', {
        buffer: fakePdfBuffer,
        mimetype: 'image/jpeg',
        size: fakePdfBuffer.length,
      }),
    ).rejects.toThrow(UnsupportedMediaTypeException);

    await expect(
      service.uploadPortrait('1', {
        buffer: validJpegBuffer,
        mimetype: 'application/pdf',
        size: validJpegBuffer.length,
      }),
    ).rejects.toThrow(UnsupportedMediaTypeException);
  });

  it('3. Test file vượt dung lượng tối đa 10MB', async () => {
    const oversizedBuffer = Buffer.alloc(MAX_IMAGE_SIZE_BYTES + 1024, 0xff);
    oversizedBuffer[0] = 0xff;
    oversizedBuffer[1] = 0xd8;
    oversizedBuffer[2] = 0xff;

    await expect(
      service.uploadPortrait('1', {
        buffer: oversizedBuffer,
        mimetype: 'image/jpeg',
        size: oversizedBuffer.length,
      }),
    ).rejects.toThrow(PayloadTooLargeException);
  });

  it('4. Test truy cập ảnh của người dùng khác (chặn bằng ForbiddenException)', async () => {
    const user1Upload = await service.uploadPortrait('1', {
      buffer: validJpegBuffer,
      mimetype: 'image/jpeg',
    });

    // User 2 cố gắng dùng imageKey của User 1 để thử tóc hoặc truy cập media
    expect(() =>
      service.verifyOwnedImageKey(user1Upload.imageKey, '2'),
    ).toThrow(ForbiddenException);

    const filename = path.basename(user1Upload.imageKey);
    await expect(
      service.resolvePrivateMediaFile('originals', filename, {}, '2'),
    ).rejects.toThrow(ForbiddenException);
  });

  it('5. Test chọn kiểu tóc không tồn tại', async () => {
    const uploaded = await service.uploadPortrait('1', {
      buffer: validJpegBuffer,
      mimetype: 'image/jpeg',
    });

    await expect(
      service.executeTryOn(
        {
          hairStyleId: '999',
          imageKey: uploaded.imageKey,
          consentGiven: true,
        },
        '1',
      ),
    ).rejects.toThrow(NotFoundException);
  });

  it('6. Test AI thành công: lưu ảnh kết quả vào generated/ và cập nhật trạng thái COMPLETED', async () => {
    const uploaded = await service.uploadPortrait('1', {
      buffer: validJpegBuffer,
      mimetype: 'image/jpeg',
    });

    mockAIProvider.generateHairstyleTryOn.mockResolvedValueOnce({
      resultImageBuffer: validPngBuffer,
      resultMimeType: 'image/png',
      processingTimeMs: 4250,
      cost: 0.025,
    });

    const result = await service.executeTryOn(
      {
        hairStyleId: '4',
        imageKey: uploaded.imageKey,
        consentGiven: true,
      },
      '1',
    );

    expect(result.status).toBe(AITryOnStatus.COMPLETED);
    expect(result.processingTimeMs).toBe(4250);
    expect(result.cost).toBe(0.025);
    expect(result.resultImageKey).toMatch(
      /^generated\/gen_1_[0-9a-f-]{36}\.png$/,
    );

    const generatedFilePath = path.join(tempStorageRoot, result.resultImageKey!);
    expect(fs.existsSync(generatedFilePath)).toBe(true);
  });

  it('7. Test AI timeout hoặc trả lỗi: cập nhật bản ghi sang FAILED kèm lý do lỗi', async () => {
    const uploaded = await service.uploadPortrait('1', {
      buffer: validJpegBuffer,
      mimetype: 'image/jpeg',
    });

    mockAIProvider.generateHairstyleTryOn.mockRejectedValueOnce(
      new GatewayTimeoutException('Quá thời gian chờ phản hồi từ dịch vụ AI.'),
    );

    await expect(
      service.executeTryOn(
        {
          hairStyleId: '4',
          imageKey: uploaded.imageKey,
          consentGiven: true,
        },
        '1',
      ),
    ).rejects.toThrow(GatewayTimeoutException);

    expect(storedRecords.length).toBe(1);
    expect(storedRecords[0].status).toBe(AITryOnStatus.FAILED);
    expect(storedRecords[0].errorMessage).toContain('Quá thời gian chờ');
  });

  it('8. Test lưu kết quả và chặn người dùng khác lưu/xem kết quả', async () => {
    const uploaded = await service.uploadPortrait('1', {
      buffer: validJpegBuffer,
      mimetype: 'image/jpeg',
    });

    mockAIProvider.generateHairstyleTryOn.mockResolvedValueOnce({
      resultImageBuffer: validJpegBuffer,
      resultMimeType: 'image/jpeg',
      processingTimeMs: 3100,
      cost: 0.01,
    });

    const created = await service.executeTryOn(
      {
        hairStyleId: '4',
        imageKey: uploaded.imageKey,
        consentGiven: true,
      },
      '1',
    );
    expect(created.isSaved).toBe(false);

    // User 2 cố tình lưu hoặc xem kết quả của User 1 -> bị chặn
    await expect(service.markResultAsSaved(created.id, '2')).rejects.toThrow(
      ForbiddenException,
    );
    await expect(service.findOneResult(created.id, '2')).rejects.toThrow(
      ForbiddenException,
    );

    // User 1 lưu kết quả thành công
    const saved = await service.markResultAsSaved(created.id, '1');
    expect(saved.isSaved).toBe(true);

    const history = await service.findMyHistory('1', true);
    expect(history.length).toBe(1);
    expect(history[0].id).toBe(created.id);
  });

  it('9. Test xóa kết quả và dọn dẹp các tệp ảnh vật lý liên quan trên ổ đĩa', async () => {
    const uploaded = await service.uploadPortrait('1', {
      buffer: validJpegBuffer,
      mimetype: 'image/jpeg',
    });

    mockAIProvider.generateHairstyleTryOn.mockResolvedValueOnce({
      resultImageBuffer: validPngBuffer,
      resultMimeType: 'image/png',
      processingTimeMs: 2800,
      cost: null,
    });

    const created = await service.executeTryOn(
      {
        hairStyleId: '4',
        imageKey: uploaded.imageKey,
        consentGiven: true,
      },
      '1',
    );

    const origAbsPath = path.join(tempStorageRoot, created.originalImageKey);
    const genAbsPath = path.join(tempStorageRoot, created.resultImageKey!);
    expect(fs.existsSync(origAbsPath)).toBe(true);
    expect(fs.existsSync(genAbsPath)).toBe(true);

    // User 2 không được phép xóa kết quả của User 1
    await expect(service.deleteResult(created.id, '2')).rejects.toThrow(
      ForbiddenException,
    );

    // User 1 xóa kết quả -> cả bản ghi DB và 2 file vật lý đều được xóa sạch
    const delRes = await service.deleteResult(created.id, '1');
    expect(delRes.success).toBe(true);
    expect(storedRecords.length).toBe(0);
    expect(fs.existsSync(genAbsPath)).toBe(false);
    expect(fs.existsSync(origAbsPath)).toBe(false);
  });

  it('Chặn thử tóc khi chưa xác nhận đồng ý (consentGiven = false)', async () => {
    await expect(
      service.executeTryOn(
        {
          hairStyleId: '4',
          imageKey: 'originals/orig_1_00000000-0000-0000-0000-000000000000.jpg',
          consentGiven: false,
        },
        '1',
      ),
    ).rejects.toThrow(BadRequestException);
  });
});


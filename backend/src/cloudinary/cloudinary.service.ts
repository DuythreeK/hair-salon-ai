import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { v2 as cloudinary, UploadApiResponse } from 'cloudinary';

export interface CloudinaryUploadResult {
  secureUrl: string;
  publicId: string;
}

@Injectable()
export class CloudinaryService {
  private readonly logger = new Logger(CloudinaryService.name);
  private readonly configured: boolean;
  private readonly cloudName: string;

  constructor(private readonly configService: ConfigService) {
    this.cloudName = this.configService
      .get<string>('CLOUDINARY_CLOUD_NAME', '')
      .trim();
    const apiKey = this.configService
      .get<string>('CLOUDINARY_API_KEY', '')
      .trim();
    const apiSecret = this.configService
      .get<string>('CLOUDINARY_API_SECRET', '')
      .trim();

    this.configured = Boolean(this.cloudName && apiKey && apiSecret);

    if (this.configured) {
      cloudinary.config({
        cloud_name: this.cloudName,
        api_key: apiKey,
        api_secret: apiSecret,
        secure: true,
      });
      this.logger.log(`Cloudinary configured for cloud "${this.cloudName}"`);
    }
  }

  isConfigured(): boolean {
    return this.configured;
  }

  /**
   * Upload buffer ảnh lên Cloudinary qua upload_stream
   */
  async uploadBuffer(
    buffer: Buffer,
    options: {
      folder: string;
      publicId: string;
      overwrite?: boolean;
      format?: string;
    },
  ): Promise<CloudinaryUploadResult> {
    if (!this.configured) {
      throw new Error('Cloudinary chưa được cấu hình trong .env');
    }

    return new Promise<CloudinaryUploadResult>((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder: options.folder,
          public_id: options.publicId,
          resource_type: 'image',
          format: options.format ?? 'jpg',
          overwrite: options.overwrite ?? true,
        },
        (error, result?: UploadApiResponse) => {
          if (error || !result?.secure_url) {
            reject(
              error ||
                new Error('Cloudinary không trả về secure_url hợp lệ.'),
            );
            return;
          }
          resolve({
            secureUrl: result.secure_url,
            publicId: result.public_id,
          });
        },
      );
      stream.end(buffer);
    });
  }

  /**
   * Trích xuất public_id từ URL Cloudinary (https://res.cloudinary.com/<cloud>/image/upload/v123/folder/name.jpg)
   */
  extractPublicIdFromUrl(url: string): string | null {
    if (!url || !url.includes('res.cloudinary.com')) {
      return null;
    }
    const match = url.match(/\/image\/upload\/(?:v\d+\/)?(.+)\.[a-z0-9]+(?:\?.*)?$/i);
    return match ? match[1] : null;
  }

  /**
   * Xóa ảnh trên Cloudinary theo public_id
   */
  async deleteByPublicId(publicId: string): Promise<void> {
    if (!this.configured || !publicId) return;
    try {
      await cloudinary.uploader.destroy(publicId, { resource_type: 'image' });
    } catch (err) {
      this.logger.warn(
        `Không thể xóa ảnh trên Cloudinary (${publicId}): ${
          err instanceof Error ? err.message : String(err)
        }`,
      );
    }
  }

  /**
   * Xóa ảnh trên Cloudinary theo secure_url
   */
  async deleteByUrl(url: string): Promise<void> {
    const publicId = this.extractPublicIdFromUrl(url);
    if (publicId) {
      await this.deleteByPublicId(publicId);
    }
  }
}

import {
  Injectable,
  NotFoundException,
  BadRequestException,
  OnModuleInit,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { Service } from './entities/service.entity';
import { ServiceImage } from './entities/service-image.entity';
import { GetServicesQueryDto } from './dto/get-services-query.dto';

export interface PaginatedServicesResponse {
  data: Service[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

@Injectable()
export class ServicesService implements OnModuleInit {
  constructor(
    @InjectRepository(Service)
    private readonly serviceRepository: Repository<Service>,
    @InjectRepository(ServiceImage)
    private readonly serviceImageRepository: Repository<ServiceImage>,
  ) {}

  async onModuleInit(): Promise<void> {
    try {
      const cols: any[] = await this.serviceRepository.query(
        'SHOW COLUMNS FROM `services` LIKE "category"',
      );
      if (!cols || cols.length === 0) {
        await this.serviceRepository.query(
          'ALTER TABLE `services` ADD COLUMN `category` VARCHAR(50) NULL AFTER `name`',
        );
      }

      const ratingCols: any[] = await this.serviceRepository.query(
        'SHOW COLUMNS FROM `services` LIKE "ratingAvg"',
      );
      if (!ratingCols || ratingCols.length === 0) {
        await this.serviceRepository.query(
          'ALTER TABLE `services` ADD COLUMN `ratingAvg` DECIMAL(3,2) NOT NULL DEFAULT 5.00, ADD COLUMN `reviewCount` INT NOT NULL DEFAULT 0',
        );
      }
    } catch {
      // Ignore if running in unit test mock or non-MySQL context
    }
  }

  async findAll(query: GetServicesQueryDto): Promise<PaginatedServicesResponse> {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.max(1, Number(query.limit) || 8);
    const skip = (page - 1) * limit;

    const queryBuilder = this.serviceRepository
      .createQueryBuilder('service')
      .where('service.isAvailable = :isAvailable', { isAvailable: 1 });

    if (query.category && query.category !== 'all') {
      queryBuilder.andWhere('service.category = :category', {
        category: query.category,
      });
    }

    if (query.search && query.search.trim() !== '') {
      const searchTerm = `%${query.search.trim()}%`;
      queryBuilder.andWhere(
        '(service.name LIKE :search OR service.description LIKE :search)',
        { search: searchTerm },
      );
    }

    queryBuilder.orderBy('service.id', 'ASC').skip(skip).take(limit);

    const [data, total] = await queryBuilder.getManyAndCount();

    if (data.length > 0) {
      const serviceIds = data.map((s) => s.id);
      const images = await this.serviceImageRepository.find({
        where: { serviceId: In(serviceIds) },
        order: { isPrimary: 'DESC', sortOrder: 'ASC', id: 'ASC' },
      });

      const imagesByServiceId = new Map<string, ServiceImage[]>();
      for (const img of images) {
        const key = String(img.serviceId);
        const list = imagesByServiceId.get(key) ?? [];
        list.push(img);
        imagesByServiceId.set(key, list);
      }

      for (const service of data) {
        service.images = imagesByServiceId.get(String(service.id)) ?? [];
      }
    }

    const totalPages = Math.max(1, Math.ceil(total / limit));

    return {
      data,
      total,
      page,
      limit,
      totalPages,
    };
  }

  async findOne(id: string): Promise<Service> {
    const isValidId =
      /^\d+$/.test(id) ||
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
    if (!isValidId) {
      throw new BadRequestException(`ID "${id}" không hợp lệ.`);
    }

    const service = await this.serviceRepository.findOne({
      where: { id },
      relations: ['images'],
    });

    if (!service) {
      throw new NotFoundException(`Dịch vụ với ID ${id} không tồn tại.`);
    }

    if (Array.isArray(service.images)) {
      service.images.sort(
        (a, b) =>
          Number(b.isPrimary) - Number(a.isPrimary) ||
          Number(a.sortOrder) - Number(b.sortOrder) ||
          Number(a.id) - Number(b.id),
      );
    }

    return service;
  }

  async findImages(serviceId: string): Promise<ServiceImage[]> {
    if (!/^\d+$/.test(serviceId)) {
      throw new BadRequestException(`ID "${serviceId}" không hợp lệ.`);
    }

    return this.serviceImageRepository.find({
      where: { serviceId },
      order: { isPrimary: 'DESC', sortOrder: 'ASC', id: 'ASC' },
    });
  }
}

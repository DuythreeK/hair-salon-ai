import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Service } from './entities/service.entity';
import { GetServicesQueryDto } from './dto/get-services-query.dto';

export interface PaginatedServicesResponse {
  data: Service[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

@Injectable()
export class ServicesService {
  constructor(
    @InjectRepository(Service)
    private readonly serviceRepository: Repository<Service>,
  ) {}

  async findAll(query: GetServicesQueryDto): Promise<PaginatedServicesResponse> {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.max(1, Number(query.limit) || 8);
    const skip = (page - 1) * limit;

    const queryBuilder = this.serviceRepository
      .createQueryBuilder('service')
      .where('service.isAvailable = :isAvailable', { isAvailable: true });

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
    // Validate UUID format trước khi query DB
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!uuidRegex.test(id)) {
      throw new BadRequestException(`ID "${id}" không hợp lệ.`);
    }

    const service = await this.serviceRepository.findOne({
      where: { id },
    });

    if (!service) {
      throw new NotFoundException(`Dịch vụ với ID ${id} không tồn tại.`);
    }

    return service;
  }
}

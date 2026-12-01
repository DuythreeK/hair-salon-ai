import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as fs from 'fs';
import * as path from 'path';
import { HairStyle } from './entities/hair-style.entity';
import { Service } from '../services/entities/service.entity';

const VALID_GENDERS = ['MALE', 'FEMALE', 'UNISEX'] as const;

export interface RelatedServiceSummary {
  id: string;
  name: string;
  category: string | null;
  description: string | null;
  price: number;
  durationMinutes: number;
}

export type HairStyleWithRelatedServices = HairStyle & {
  relatedServices: RelatedServiceSummary[];
};

@Injectable()
export class HairStylesService {
  constructor(
    @InjectRepository(HairStyle)
    private readonly hairStyleRepository: Repository<HairStyle>,
    @InjectRepository(Service)
    private readonly serviceRepository: Repository<Service>,
  ) {}

  private pickRelatedServices(
    hairStyle: HairStyle,
    services: Service[],
  ): RelatedServiceSummary[] {
    if (!services.length) return [];

    const lowerName = (hairStyle.name || '').toLowerCase();
    const isMale = hairStyle.genderCategory === 'MALE';
    const isFemale = hairStyle.genderCategory === 'FEMALE';

    const scored = services.map((svc) => {
      const svcLower = (svc.name || '').toLowerCase();
      let score = 0;

      if (lowerName.includes('undercut') && svcLower.includes('undercut')) score += 100;
      if (lowerName.includes('fade') && svcLower.includes('fade')) score += 100;
      if (lowerName.includes('bob') && svcLower.includes('bob')) score += 100;
      if (lowerName.includes('mullet') && svcLower.includes('mullet')) score += 100;
      if (lowerName.includes('layer') && svcLower.includes('layer')) {
        if (isMale && svcLower.includes('nam')) score += 100;
        else if (isFemale && svcLower.includes('nữ')) score += 100;
        else score += 60;
      }
      if (
        (lowerName.includes('xoăn') || lowerName.includes('sóng')) &&
        (svcLower.includes('xoăn') || svcLower.includes('uốn'))
      ) {
        score += 85;
      }
      if (lowerName.includes('bob') && svcLower.includes('duỗi cúp')) score += 80;
      if (lowerName.includes('undercut') && svcLower.includes('fade')) score += 70;
      if (lowerName.includes('layer') && svcLower.includes('uốn phồng')) score += 65;
      if (
        lowerName.includes('mullet') &&
        (svcLower.includes('uốn phồng') || svcLower.includes('balayage'))
      ) {
        score += 65;
      }
      if (
        lowerName.includes('búi') &&
        (svcLower.includes('dự tiệc') || svcLower.includes('cô dâu'))
      ) {
        score += 90;
      }

      if (isMale) {
        if (svcLower.includes('nam')) score += 35;
        if (
          svcLower.includes('nữ') ||
          svcLower.includes('cô dâu') ||
          svcLower.includes('duỗi cúp')
        ) {
          score -= 60;
        }
      } else if (isFemale) {
        if (svcLower.includes('nữ')) score += 35;
        if (
          svcLower.includes('nam') ||
          svcLower.includes('fade') ||
          svcLower.includes('undercut')
        ) {
          score -= 60;
        }
      }

      if (svc.category === 'dye') score += 20;
      if (svc.category === 'treatment') score += 18;
      if (svc.category === 'shampoo') score += 10;

      return { svc, score };
    });

    scored.sort((a, b) => b.score - a.score || Number(a.svc.id) - Number(b.svc.id));

    return scored
      .filter((entry) => entry.score > 0)
      .slice(0, 4)
      .map(({ svc }) => ({
        id: String(svc.id),
        name: svc.name,
        category: svc.category,
        description: svc.description,
        price: Number(svc.price),
        durationMinutes: Number(svc.durationMinutes),
      }));
  }

  private appendCacheVersion(imageUrl?: string | null): string {
    if (!imageUrl || !imageUrl.trim()) return '';
    const trimmed = imageUrl.trim();
    if (!trimmed.startsWith('/static/hairstyles/')) {
      return trimmed;
    }
    const cleanPath = trimmed.split('?')[0];
    const filename = path.basename(cleanPath);
    const fullPath = path.join(process.cwd(), 'public', 'hairstyles', filename);
    try {
      const stat = fs.statSync(fullPath);
      return `${cleanPath}?v=${Math.floor(stat.mtimeMs)}`;
    } catch {
      return trimmed;
    }
  }

  async findAll(gender?: string): Promise<HairStyleWithRelatedServices[]> {
    const queryBuilder = this.hairStyleRepository.createQueryBuilder('hairStyle');

    if (gender && gender !== 'all') {
      const upperGender = gender.toUpperCase();
      if (!(VALID_GENDERS as readonly string[]).includes(upperGender)) {
        throw new BadRequestException(
          `Giá trị gender không hợp lệ. Chỉ chấp nhận: ${VALID_GENDERS.join(', ')}.`,
        );
      }
      queryBuilder.where('hairStyle.genderCategory = :gender', {
        gender: upperGender,
      });
    }

    const [hairStyles, availableServices] = await Promise.all([
      queryBuilder.orderBy('hairStyle.id', 'ASC').getMany(),
      this.serviceRepository.find({
        where: { isAvailable: 1 },
        order: { id: 'ASC' },
      }),
    ]);

    return hairStyles.map((hs) => ({
      ...hs,
      imageUrl: this.appendCacheVersion(hs.imageUrl),
      relatedServices: this.pickRelatedServices(hs, availableServices),
    }));
  }

  async findOne(id: string): Promise<HairStyleWithRelatedServices> {
    const isValidId =
      /^\d+$/.test(id) ||
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
    if (!isValidId) {
      throw new BadRequestException(`ID "${id}" không hợp lệ.`);
    }

    const [hairStyle, availableServices] = await Promise.all([
      this.hairStyleRepository.findOne({
        where: { id },
        relations: ['staffSkills', 'staffSkills.staff', 'staffSkills.staff.user'],
      }),
      this.serviceRepository.find({
        where: { isAvailable: 1 },
        order: { id: 'ASC' },
      }),
    ]);

    if (!hairStyle) {
      throw new NotFoundException(`Kiểu tóc với ID ${id} không tồn tại.`);
    }

    return {
      ...hairStyle,
      imageUrl: this.appendCacheVersion(hairStyle.imageUrl),
      relatedServices: this.pickRelatedServices(hairStyle, availableServices),
    };
  }
}

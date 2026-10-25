import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { HairStyle } from './entities/hair-style.entity';

const VALID_GENDERS = ['MALE', 'FEMALE', 'UNISEX'] as const;

@Injectable()
export class HairStylesService {
  constructor(
    @InjectRepository(HairStyle)
    private readonly hairStyleRepository: Repository<HairStyle>,
  ) {}

  async findAll(gender?: string): Promise<HairStyle[]> {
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

    return queryBuilder.orderBy('hairStyle.id', 'ASC').getMany();
  }

  async findOne(id: string): Promise<HairStyle> {
    // Validate UUID format trước khi query DB
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!uuidRegex.test(id)) {
      throw new BadRequestException(`ID "${id}" không hợp lệ.`);
    }

    const hairStyle = await this.hairStyleRepository.findOne({
      where: { id },
      relations: ['staffSkills', 'staffSkills.staff', 'staffSkills.staff.user'],
    });

    if (!hairStyle) {
      throw new NotFoundException(`Kiểu tóc với ID ${id} không tồn tại.`);
    }

    return hairStyle;
  }
}

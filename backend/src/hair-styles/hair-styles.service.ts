import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { HairStyle } from './entities/hair-style.entity';

@Injectable()
export class HairStylesService {
  constructor(
    @InjectRepository(HairStyle)
    private readonly hairStyleRepository: Repository<HairStyle>,
  ) {}

  async findAll(gender?: string): Promise<HairStyle[]> {
    const queryBuilder = this.hairStyleRepository.createQueryBuilder('hairStyle');

    if (gender && gender !== 'all') {
      queryBuilder.where('hairStyle.genderCategory = :gender', {
        gender: gender.toUpperCase(),
      });
    }

    return queryBuilder.orderBy('hairStyle.id', 'ASC').getMany();
  }

  async findOne(id: string): Promise<HairStyle> {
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

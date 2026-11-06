import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { StaffSkillsController } from './staff-skills.controller';
import { StaffSkillsService } from './staff-skills.service';
import { StaffSkill } from './entities/staff-skill.entity';

@Module({
  imports: [TypeOrmModule.forFeature([StaffSkill])],
  controllers: [StaffSkillsController],
  providers: [StaffSkillsService],
  exports: [StaffSkillsService, TypeOrmModule],
})
export class StaffSkillsModule {}

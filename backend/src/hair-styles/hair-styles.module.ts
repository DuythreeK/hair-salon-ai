import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { HairStylesController } from './hair-styles.controller';
import { HairStylesService } from './hair-styles.service';
import { HairStyle } from './entities/hair-style.entity';

@Module({
  imports: [TypeOrmModule.forFeature([HairStyle])],
  controllers: [HairStylesController],
  providers: [HairStylesService],
  exports: [HairStylesService, TypeOrmModule],
})
export class HairStylesModule {}

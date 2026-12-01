import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AITryOnResultsController } from './ai-try-on-results.controller';
import { AITryOnResultsService } from './ai-try-on-results.service';
import { AIHairstyleProvider } from './ai-hairstyle.provider';
import { AITryOnResult } from './entities/ai-try-on-result.entity';
import { Customer } from '../customers/entities/customer.entity';
import { Service } from '../services/entities/service.entity';
import { HairStylesModule } from '../hair-styles/hair-styles.module';
import { AuthModule } from '../auth/auth.module';
import { CloudinaryModule } from '../cloudinary/cloudinary.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([AITryOnResult, Customer, Service]),
    HairStylesModule,
    AuthModule,
    CloudinaryModule,
  ],
  controllers: [AITryOnResultsController],
  providers: [AITryOnResultsService, AIHairstyleProvider],
  exports: [AITryOnResultsService, AIHairstyleProvider, TypeOrmModule],
})
export class AITryOnResultsModule {}

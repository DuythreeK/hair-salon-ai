import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AITryOnResultsController } from './ai-try-on-results.controller';
import { AITryOnResultsService } from './ai-try-on-results.service';
import { AITryOnResult } from './entities/ai-try-on-result.entity';
import { GeminiModule } from '../gemini/gemini.module';
import { HairStylesModule } from '../hair-styles/hair-styles.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([AITryOnResult]),
    GeminiModule,
    HairStylesModule,
  ],
  controllers: [AITryOnResultsController],
  providers: [AITryOnResultsService],
  exports: [AITryOnResultsService, TypeOrmModule],
})
export class AITryOnResultsModule {}

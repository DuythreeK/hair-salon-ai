import { Module } from '@nestjs/common';
import { AiHairstyleTryOnController } from './ai-hairstyle-try-on.controller';
import { AiHairstyleTryOnService } from './ai-hairstyle-try-on.service';

@Module({
  controllers: [AiHairstyleTryOnController],
  providers: [AiHairstyleTryOnService],
  exports: [AiHairstyleTryOnService],
})
export class AiHairstyleTryOnModule {}

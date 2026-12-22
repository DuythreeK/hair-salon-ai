import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ChatMessagesController } from './chat-messages.controller';
import { ChatMessagesService } from './chat-messages.service';
import { ChatMessage } from './entities/chat-message.entity';
import { HairStyle } from '../hair-styles/entities/hair-style.entity';
import { Service } from '../services/entities/service.entity';
import { Customer } from '../customers/entities/customer.entity';
import { GeminiModule } from '../gemini/gemini.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([ChatMessage, HairStyle, Service, Customer]),
    GeminiModule,
  ],
  controllers: [ChatMessagesController],
  providers: [ChatMessagesService],
  exports: [ChatMessagesService, TypeOrmModule],
})
export class ChatMessagesModule {}

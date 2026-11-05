import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import * as path from 'path';
import { AppController } from './app.controller';
import { AppService } from './app.service';

import { UsersModule } from './users/users.module';
import { CustomersModule } from './customers/customers.module';
import { StaffsModule } from './staffs/staffs.module';
import { ServicesModule } from './services/services.module';
import { HairStylesModule } from './hair-styles/hair-styles.module';
import { StaffSkillsModule } from './staff-skills/staff-skills.module';
import { WorkSchedulesModule } from './work-schedules/work-schedules.module';
import { AppointmentsModule } from './appointments/appointments.module';
import { AppointmentDetailsModule } from './appointment-details/appointment-details.module';
import { AITryOnResultsModule } from './ai-try-on-results/ai-try-on-results.module';
import { InvoicesModule } from './invoices/invoices.module';
import { PaymentsModule } from './payments/payments.module';
import { ReviewsModule } from './reviews/reviews.module';
import { ChatMessagesModule } from './chat-messages/chat-messages.module';
import { AdminModule } from './admin/admin.module';
import { CommonModule } from './common/common.module';
import { GeminiModule } from './gemini/gemini.module';
import { AuthModule } from './auth/auth.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: [
        '.env',
        'backend/.env',
        path.resolve(__dirname, '../.env'),
        path.resolve(__dirname, '../../.env'),
      ],
    }),
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        type: 'mysql',
        host: configService.get<string>('DB_HOST', 'localhost'),
        port: configService.get<number>('DB_PORT', 3306),
        username: configService.get<string>('DB_USER', 'root'),
        password: configService.get<string>('DB_PASSWORD', ''),
        database: configService.get<string>('DB_NAME', 'salon_db'),
        charset: 'utf8mb4',
        timezone: '+07:00',
        autoLoadEntities: true,
        synchronize: false,
        migrationsRun: false,
      }),
    }),
    UsersModule,
    CustomersModule,
    StaffsModule,
    ServicesModule,
    HairStylesModule,
    StaffSkillsModule,
    WorkSchedulesModule,
    AppointmentsModule,
    AppointmentDetailsModule,
    AITryOnResultsModule,
    InvoicesModule,
    PaymentsModule,
    ReviewsModule,
    ChatMessagesModule,
    AdminModule,
    CommonModule,
    GeminiModule,
    AuthModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}

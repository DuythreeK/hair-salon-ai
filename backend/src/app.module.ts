import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { ServicesModule } from './services/services.module';
import { HairstylesModule } from './hairstyles/hairstyles.module';
import { EmployeesModule } from './employees/employees.module';
import { SkillsModule } from './skills/skills.module';
import { SchedulesModule } from './schedules/schedules.module';
import { AppointmentsModule } from './appointments/appointments.module';
import { ReviewsModule } from './reviews/reviews.module';
import { InvoicesModule } from './invoices/invoices.module';
import { PaymentsModule } from './payments/payments.module';
import { AiHairstyleTryOnModule } from './ai-hairstyle-try-on/ai-hairstyle-try-on.module';
import { AiChatbotModule } from './ai-chatbot/ai-chatbot.module';
import { RecommendationsModule } from './recommendations/recommendations.module';
import { AdminModule } from './admin/admin.module';
import { CommonModule } from './common/common.module';

@Module({
  imports: [
    AuthModule,
    UsersModule,
    ServicesModule,
    HairstylesModule,
    EmployeesModule,
    SkillsModule,
    SchedulesModule,
    AppointmentsModule,
    ReviewsModule,
    InvoicesModule,
    PaymentsModule,
    AiHairstyleTryOnModule,
    AiChatbotModule,
    RecommendationsModule,
    AdminModule,
    CommonModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}

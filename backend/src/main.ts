process.env.TZ = 'Asia/Ho_Chi_Minh';

import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ValidationPipe } from '@nestjs/common';
import { json, urlencoded, static as serveStatic } from 'express';
import { join } from 'path';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.use(json({ limit: '15mb' }));
  app.use(urlencoded({ extended: true, limit: '15mb' }));
  app.use('/static/hairstyles', serveStatic(join(process.cwd(), 'public', 'hairstyles')));
  app.enableCors();
  // Bật global validation pipe: tự động validate tất cả DTO, loại bỏ field lạ (whitelist)
  // và tự động chuyển đổi kiểu dữ liệu (transform: true giúp string → number trong query params)
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,       // Tự động loại bỏ các field không có trong DTO
      forbidNonWhitelisted: false, // Không báo lỗi khi có field lạ, chỉ bỏ qua
      transform: true,       // Tự động convert kiểu (ví dụ: query string → number)
    }),
  );
  await app.listen(process.env.PORT ?? 3000, '0.0.0.0');
}
bootstrap();

import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ValidationPipe } from '@nestjs/common';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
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

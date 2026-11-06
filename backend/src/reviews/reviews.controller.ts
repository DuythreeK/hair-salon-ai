<<<<<<< HEAD
import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  HttpCode,
  HttpStatus,
  Req,
} from '@nestjs/common';
import { ReviewsService } from './reviews.service';
import { CreateReviewDto } from './dto/create-review.dto';

@Controller(['reviews', 'api/v1/reviews'])
export class ReviewsController {
  constructor(private readonly reviewsService: ReviewsService) {}

  /**
   * POST /reviews
   * Gửi đánh giá cho dịch vụ và nhân viên
   * Ràng buộc:
   * - Chỉ cho đánh giá lịch hẹn đã hoàn thành
   * - Mỗi lịch hẹn chỉ được đánh giá 1 lần
   * - Không đánh giá được lịch hẹn của người khác
   */
  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(@Body() dto: CreateReviewDto, @Req() req: any) {
    const requestingUserId = req?.user?.id || req?.user?.customerId;
    return this.reviewsService.createReview(dto, requestingUserId);
  }

  /**
   * GET /reviews/my-reviews?customerId=1
   * Lấy lịch sử đánh giá của khách hàng ("Đánh giá của bạn trước đây")
   */
  @Get('my-reviews')
  async getMyReviews(@Query('customerId') customerId?: string, @Req() req?: any) {
    const targetCustomerId = customerId || req?.user?.customerId || req?.user?.id;
    return this.reviewsService.findMyReviews(targetCustomerId);
  }

  /**
   * GET /reviews?customerId=1
   * Hỗ trợ route mặc định
   */
  @Get()
  async findAll(@Query('customerId') customerId?: string) {
    return this.reviewsService.findMyReviews(customerId);
  }

  /**
   * GET /reviews/appointment/:appointmentId
   * Kiểm tra xem lịch hẹn đã được đánh giá chưa
   */
  @Get('appointment/:appointmentId')
  async findOneByAppointment(@Param('appointmentId') appointmentId: string) {
    return this.reviewsService.findOneByAppointment(appointmentId);
  }

  /**
   * GET /reviews/staff/:staffId
   * Lấy danh sách đánh giá & điểm trung bình của nhân viên
   */
  @Get('staff/:staffId')
  async getStaffReviews(@Param('staffId') staffId: string) {
    return this.reviewsService.getStaffReviews(staffId);
  }

  /**
   * GET /reviews/service/:serviceId
   * Lấy danh sách đánh giá & điểm trung bình của dịch vụ
   */
  @Get('service/:serviceId')
  async getServiceReviews(@Param('serviceId') serviceId: string) {
    return this.reviewsService.getServiceReviews(serviceId);
  }
=======
import { Controller } from '@nestjs/common';
import { ReviewsService } from './reviews.service';

@Controller('reviews')
export class ReviewsController {
  constructor(private readonly reviewsService: ReviewsService) {}
>>>>>>> origin/dev
}

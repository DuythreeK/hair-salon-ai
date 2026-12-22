import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Body,
  Query,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { AppointmentsService } from './appointments.service';
import { CreateAppointmentDto } from './dto/create-appointment.dto';
import { GetAvailableSlotsQueryDto } from './dto/get-available-slots.dto';
import { UpdateAppointmentStatusDto } from './dto/update-appointment-status.dto';

@Controller(['appointments', 'api/v1/appointments'])
export class AppointmentsController {
  constructor(private readonly appointmentsService: AppointmentsService) {}

  /**
   * GET /appointments/available-slots?staffId=1&date=2026-11-06&durationMinutes=95
   * Lấy danh sách khung giờ trống theo nhân viên (hoặc 'any') + ngày + tổng thời lượng dịch vụ
   */
  @Get('available-slots')
  async getAvailableSlots(@Query() query: GetAvailableSlotsQueryDto) {
    return this.appointmentsService.getAvailableSlots(query);
  }

  /**
   * POST /appointments
   * Tạo lịch hẹn mới (chặn trùng lịch, chặn giờ quá khứ)
   */
  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(@Body() dto: CreateAppointmentDto) {
    return this.appointmentsService.createAppointment(dto);
  }

  /**
   * GET /appointments/staff-history?staffId=1&status=PENDING&date=2026-12-22&page=1&limit=10
   * Lấy danh sách lịch hẹn của nhân viên để duyệt và theo dõi (hỗ trợ lọc & phân trang phía Server)
   */
  @Get('staff-history')
  async getStaffHistory(
    @Query('staffId') staffId?: string,
    @Query('status') status?: string,
    @Query('date') date?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    if (page !== undefined || limit !== undefined) {
      return this.appointmentsService.findAppointmentsPaged({
        staffId,
        status,
        date,
        page: page ? Number(page) : 1,
        limit: limit ? Number(limit) : 10,
      });
    }
    return this.appointmentsService.findAppointments({ staffId, status, date });
  }

  /**
   * GET /appointments/my-history?customerId=1
   * Lấy lịch sử và trạng thái các lịch hẹn của khách hàng hoặc nhân viên
   */
  @Get('my-history')
  async getMyHistory(
    @Query('customerId') customerId?: string,
    @Query('staffId') staffId?: string,
    @Query('status') status?: string,
  ) {
    return this.appointmentsService.findAppointments({ customerId, staffId, status });
  }

  /**
   * GET /appointments?customerId=1&staffId=1&status=PENDING
   * Lấy danh sách lịch hẹn linh hoạt theo khách hàng hoặc nhân viên
   */
  @Get()
  async findAll(
    @Query('customerId') customerId?: string,
    @Query('staffId') staffId?: string,
    @Query('status') status?: string,
  ) {
    return this.appointmentsService.findAppointments({ customerId, staffId, status });
  }

  /**
   * GET /appointments/:id
   * Xem chi tiết một lịch hẹn
   */
  @Get(':id')
  async findOne(@Param('id') id: string) {
    return this.appointmentsService.findOne(id);
  }

  /**
   * PATCH /appointments/notifications/read-all?customerId=1
   * Đánh dấu tất cả thông báo lịch hẹn của khách hàng là đã đọc trong DB
   */
  @Patch('notifications/read-all')
  @HttpCode(HttpStatus.OK)
  async markAllNotificationsRead(
    @Query('customerId') queryCustomerId?: string,
    @Body('customerId') bodyCustomerId?: string,
  ) {
    return this.appointmentsService.markAllNotificationsRead(
      queryCustomerId || bodyCustomerId,
    );
  }

  /**
   * PATCH /appointments/:id/notification-read
   * Đánh dấu thông báo của 1 lịch hẹn là đã đọc trong DB
   */
  @Patch(':id/notification-read')
  @HttpCode(HttpStatus.OK)
  async markNotificationRead(@Param('id') id: string) {
    return this.appointmentsService.markNotificationRead(id);
  }

  /**
   * PATCH /appointments/:id/cancel
   * Khách hàng hủy lịch hẹn
   */
  @Patch(':id/cancel')
  @HttpCode(HttpStatus.OK)
  async cancelPatch(@Param('id') id: string) {
    return this.appointmentsService.cancelAppointment(id);
  }

  /**
   * POST /appointments/:id/cancel
   * Hỗ trợ cả phương thức POST để hủy lịch hẹn
   */
  @Post(':id/cancel')
  @HttpCode(HttpStatus.OK)
  async cancelPost(@Param('id') id: string) {
    return this.appointmentsService.cancelAppointment(id);
  }

  /**
   * PATCH /appointments/:id/status
   * Nhân viên/Admin cập nhật trạng thái lịch hẹn
   */
  @Patch(':id/status')
  @HttpCode(HttpStatus.OK)
  async updateStatus(
    @Param('id') id: string,
    @Body() dto: UpdateAppointmentStatusDto,
  ) {
    return this.appointmentsService.updateStatus(id, dto.status);
  }

  /**
   * PATCH /appointments/:id/consult
   * Nhân viên / Admin tư vấn tại quán & chốt dịch vụ thực tế, kiểu tóc, ghi chú
   */
  @Patch(':id/consult')
  @HttpCode(HttpStatus.OK)
  async updateConsultation(
    @Param('id') id: string,
    @Body()
    body: {
      hairStyleId?: string | null;
      serviceIds?: string[];
      consultationNote?: string;
      aiTryOnResultId?: string | null;
    },
  ) {
    return this.appointmentsService.updateConsultationServices(id, body);
  }

  /**
   * POST /appointments/:id/invoice
   * Tự động tạo (hoặc lấy lại nếu đã có) hóa đơn UNPAID khi khách hàng bấm Thanh toán
   */
  @Post(':id/invoice')
  @HttpCode(HttpStatus.OK)
  async ensureInvoice(@Param('id') id: string) {
    return this.appointmentsService.ensureInvoiceForAppointment(id);
  }
}

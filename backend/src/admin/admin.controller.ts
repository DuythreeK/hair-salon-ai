import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { AdminService } from './admin.service';
import { AppointmentStatus } from '../common/enums/appointment-status.enum';
import { WorkScheduleStatus } from '../common/enums/work-schedule-status.enum';
import { GenderCategory } from '../common/enums/gender-category.enum';

@Controller(['admin', 'api/v1/admin'])
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  // ================= #26: QUẢN LÝ KHÁCH HÀNG =================
  @Get('customers')
  getCustomers(
    @Query('search') search?: string,
    @Query('membershipLevel') membershipLevel?: string,
    @Query('isActive') isActive?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.adminService.getCustomers({
      search,
      membershipLevel,
      isActive,
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
    });
  }

  @Get('customers/:id')
  getCustomerDetail(@Param('id') id: string) {
    return this.adminService.getCustomerDetail(id);
  }

  @Patch('customers/:id')
  updateCustomer(
    @Param('id') id: string,
    @Body()
    body: {
      fullName?: string;
      phoneNumber?: string;
      membershipLevel?: string;
    },
  ) {
    return this.adminService.updateCustomer(id, body);
  }

  @Patch('customers/:id/lock')
  toggleCustomerLock(
    @Param('id') id: string,
    @Body() body: { isActive: boolean },
  ) {
    return this.adminService.toggleCustomerLock(id, Boolean(body?.isActive));
  }

  // ================= #32: QUẢN LÝ LỊCH LÀM VIỆC =================
  @Get('work-schedules')
  getWorkSchedules(
    @Query('staffId') staffId?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return this.adminService.getWorkSchedules({ staffId, from, to });
  }

  @Post('work-schedules')
  createWorkSchedule(
    @Body()
    body: {
      staffId: string;
      workDate: string;
      startTime: string;
      endTime: string;
      status: WorkScheduleStatus;
    },
  ) {
    return this.adminService.createWorkSchedule(body);
  }

  @Patch('work-schedules/:id')
  updateWorkSchedule(
    @Param('id') id: string,
    @Body()
    body: {
      workDate?: string;
      startTime?: string;
      endTime?: string;
      status?: WorkScheduleStatus;
    },
  ) {
    return this.adminService.updateWorkSchedule(id, body);
  }

  @Delete('work-schedules/:id')
  deleteWorkSchedule(@Param('id') id: string) {
    return this.adminService.deleteWorkSchedule(id);
  }

  // ================= #33: QUẢN LÝ LỊCH HẸN =================
  @Get('appointments')
  getAppointments(
    @Query('date') date?: string,
    @Query('staffId') staffId?: string,
    @Query('status') status?: string,
    @Query('search') search?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.adminService.getAppointments({
      date,
      staffId,
      status,
      search,
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
    });
  }

  @Patch('appointments/:id/status')
  updateAppointmentStatus(
    @Param('id') id: string,
    @Body() body: { status: AppointmentStatus },
  ) {
    return this.adminService.updateAppointmentStatus(id, body.status);
  }

  @Get('appointments/:id/reassign-candidates')
  getReassignCandidates(
    @Param('id') id: string,
    @Query('date') date?: string,
    @Query('startTime') startTime?: string,
  ) {
    return this.adminService.getReassignCandidates(id, { date, startTime });
  }

  @Patch('appointments/:id/reassign')
  reassignAppointment(
    @Param('id') id: string,
    @Body()
    body: {
      staffId?: string;
      appointmentDate?: string;
      startTime?: string;
    },
  ) {
    return this.adminService.reassignAppointment(id, body);
  }

  // ================= #34: QUẢN LÝ HÓA ĐƠN & THANH TOÁN =================
  @Get('invoices')
  getInvoices(
    @Query('status') status?: string,
    @Query('search') search?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.adminService.getInvoices({
      status,
      search,
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
    });
  }

  @Get('invoices/:id')
  getInvoiceDetail(@Param('id') id: string) {
    return this.adminService.getInvoiceDetail(id);
  }

  @Post('invoices')
  createInvoice(
    @Body() body: { appointmentId: string; discount?: number },
  ) {
    return this.adminService.createInvoice(body);
  }

  @Patch('invoices/:id')
  updateUnpaidInvoice(
    @Param('id') id: string,
    @Body() body: { discount?: number },
  ) {
    return this.adminService.updateUnpaidInvoice(id, body);
  }

  @Post('invoices/:id/payments')
  recordPayment(
    @Param('id') id: string,
    @Body() body: { paymentMethod: string; transactionCode?: string },
  ) {
    return this.adminService.recordPayment(id, body);
  }

  @Patch('invoices/:id/refund')
  refundInvoice(@Param('id') id: string) {
    return this.adminService.refundInvoice(id);
  }

  // ================= #35: THỐNG KÊ DOANH THU & HOẠT ĐỘNG =================
  @Get('stats/dashboard')
  getDashboardStats(
    @Query('range') range?: 'today' | 'week' | 'month' | 'all',
  ) {
    return this.adminService.getDashboardStats(range || 'month');
  }

  // ================= #36: QUẢN LÝ NHÂN VIÊN & CHUYÊN MÔN =================
  @Get('staffs')
  getStaffs(
    @Query('search') search?: string,
    @Query('isActive') isActive?: string,
  ) {
    return this.adminService.getStaffs({ search, isActive });
  }

  @Post('staffs')
  createStaff(
    @Body()
    body: {
      fullName: string;
      email: string;
      phoneNumber: string;
      password?: string;
      avatarUrl?: string;
      title?: string;
      experienceYears?: number;
      bio?: string;
      specialty?: string;
      certificates?: string;
    },
  ) {
    return this.adminService.createStaff(body);
  }

  @Patch('staffs/:id')
  updateStaff(
    @Param('id') id: string,
    @Body()
    body: {
      fullName?: string;
      phoneNumber?: string;
      avatarUrl?: string;
      title?: string;
      experienceYears?: number;
      bio?: string;
      specialty?: string;
      certificates?: string;
    },
  ) {
    return this.adminService.updateStaff(id, body);
  }

  @Patch('staffs/:id/status')
  toggleStaffStatus(
    @Param('id') id: string,
    @Body() body: { isActive: boolean },
  ) {
    return this.adminService.toggleStaffStatus(id, Boolean(body?.isActive));
  }

  // ================= #37: QUẢN LÝ KIỂU TÓC =================
  @Get('hair-styles')
  getHairStyles(
    @Query('search') search?: string,
    @Query('genderCategory') genderCategory?: string,
    @Query('lengthCategory') lengthCategory?: string,
    @Query('isActive') isActive?: string,
  ) {
    return this.adminService.getHairStyles({
      search,
      genderCategory,
      lengthCategory,
      isActive,
    });
  }

  @Post('hair-styles')
  createHairStyle(
    @Body()
    body: {
      name: string;
      genderCategory?: GenderCategory;
      styleType?: string;
      lengthCategory?: string;
      description?: string;
      imageUrl?: string;
      relatedServiceIds?: string[];
    },
  ) {
    return this.adminService.createHairStyle(body);
  }

  @Patch('hair-styles/:id')
  updateHairStyle(
    @Param('id') id: string,
    @Body()
    body: {
      name?: string;
      genderCategory?: GenderCategory;
      styleType?: string;
      lengthCategory?: string;
      description?: string;
      imageUrl?: string;
      relatedServiceIds?: string[];
    },
  ) {
    return this.adminService.updateHairStyle(id, body);
  }

  @Patch('hair-styles/:id/status')
  toggleHairStyleStatus(
    @Param('id') id: string,
    @Body() body: { isActive: boolean },
  ) {
    return this.adminService.toggleHairStyleStatus(id, Boolean(body?.isActive));
  }

  // ================= #38: QUẢN LÝ DỊCH VỤ & BẢNG GIÁ =================
  @Get('services')
  getServices(
    @Query('search') search?: string,
    @Query('category') category?: string,
    @Query('isAvailable') isAvailable?: string,
  ) {
    return this.adminService.getServices({ search, category, isAvailable });
  }

  @Post('services')
  createService(
    @Body()
    body: {
      name: string;
      category?: string;
      description?: string;
      price: number;
      durationMinutes: number;
      imageUrl?: string;
    },
  ) {
    return this.adminService.createService(body);
  }

  @Patch('services/:id')
  updateService(
    @Param('id') id: string,
    @Body()
    body: {
      name?: string;
      category?: string;
      description?: string;
      price?: number;
      durationMinutes?: number;
      imageUrl?: string;
      priceNote?: string;
    },
  ) {
    return this.adminService.updateService(id, body);
  }

  @Patch('services/:id/status')
  toggleServiceStatus(
    @Param('id') id: string,
    @Body() body: { isAvailable: boolean },
  ) {
    return this.adminService.toggleServiceStatus(id, Boolean(body?.isAvailable));
  }

  @Get('services/:id/price-history')
  getServicePriceHistory(@Param('id') id: string) {
    return this.adminService.getServicePriceHistory(id);
  }

  // ================= #39: QUẢN LÝ KỸ NĂNG NHÂN VIÊN =================
  @Get('staff-skills')
  getStaffSkills(
    @Query('staffId') staffId?: string,
    @Query('hairStyleId') hairStyleId?: string,
    @Query('serviceId') serviceId?: string,
  ) {
    return this.adminService.getStaffSkills({ staffId, hairStyleId, serviceId });
  }

  @Post('staff-skills/bulk')
  assignStaffSkillsBulk(
    @Body()
    body: {
      mode: 'by_staff' | 'by_target';
      staffId?: string;
      hairStyleIds?: string[];
      serviceIds?: string[];
      targetType?: 'hairstyle' | 'service';
      targetId?: string;
      staffIds?: string[];
      proficiencyLevel?: string;
    },
  ) {
    return this.adminService.assignStaffSkillsBulk(body);
  }

  @Patch('staff-skills/:id')
  updateStaffSkill(
    @Param('id') id: string,
    @Body() body: { proficiencyLevel: string },
  ) {
    return this.adminService.updateStaffSkill(id, body.proficiencyLevel);
  }

  @Delete('staff-skills/:id')
  deleteStaffSkill(@Param('id') id: string) {
    return this.adminService.deleteStaffSkill(id);
  }

  // ================= #40: QUẢN LÝ ĐÁNH GIÁ KHÁCH HÀNG =================
  @Get('reviews')
  getReviews(
    @Query('serviceId') serviceId?: string,
    @Query('staffId') staffId?: string,
    @Query('rating') rating?: string,
    @Query('isHidden') isHidden?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.adminService.getReviews({
      serviceId,
      staffId,
      rating,
      isHidden,
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
    });
  }

  @Patch('reviews/:id/visibility')
  toggleReviewVisibility(
    @Param('id') id: string,
    @Body() body: { isHidden: boolean },
  ) {
    return this.adminService.toggleReviewVisibility(id, Boolean(body?.isHidden));
  }

  @Delete('reviews/:id')
  deleteReview(@Param('id') id: string) {
    return this.adminService.deleteReview(id);
  }
}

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
  ) {
    return this.adminService.getAppointments({ date, staffId, status, search });
  }

  @Patch('appointments/:id/status')
  updateAppointmentStatus(
    @Param('id') id: string,
    @Body() body: { status: AppointmentStatus },
  ) {
    return this.adminService.updateAppointmentStatus(id, body.status);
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
  ) {
    return this.adminService.getInvoices({ status, search });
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
}

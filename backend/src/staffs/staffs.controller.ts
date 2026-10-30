import { Controller, Get, Param, Query } from '@nestjs/common';
import { StaffsService } from './staffs.service';
import { GetStaffsQueryDto } from './dto/get-staffs-query.dto';
import { FilterStaffSkillDto } from './dto/filter-staff-skill.dto';

@Controller('staffs')
export class StaffsController {
  constructor(private readonly staffsService: StaffsService) {}

  /**
   * GET /staffs
   * Lấy danh sách nhân viên salon (ảnh, chức danh, kinh nghiệm, sao đánh giá, kiểu tóc chuyên môn)
   * Hỗ trợ tìm kiếm, phân trang và lọc theo kiểu tóc / dịch vụ
   */
  @Get()
  async findAll(@Query() query: GetStaffsQueryDto) {
    return this.staffsService.findAll(query);
  }

  /**
   * GET /staffs/filter
   * API lọc nhanh danh sách nhân viên theo kiểu tóc hoặc dịch vụ cho bước chọn nhân viên khi đặt lịch
   */
  @Get('filter')
  async filterForBooking(@Query() query: FilterStaffSkillDto) {
    return this.staffsService.filterForBooking(query.hairStyleId, query.serviceId);
  }

  /**
   * GET /staffs/:id
   * Xem chi tiết nhân viên kèm danh sách kiểu tóc có chuyên môn và các đánh giá gần đây
   */
  @Get(':id')
  async findOne(@Param('id') id: string) {
    return this.staffsService.findOne(id);
  }
}

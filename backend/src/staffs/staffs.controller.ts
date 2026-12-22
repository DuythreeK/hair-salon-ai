import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { StaffsService } from './staffs.service';

@Controller(['staffs', 'api/v1/staffs', 'api/v1/recommendations'])
export class StaffsController {
  constructor(private readonly staffsService: StaffsService) {}

  @Get()
  async findAll(
    @Query('serviceIds') serviceIdsQuery?: string,
    @Query('services') servicesQuery?: string,
    @Query('hairStyleId') hairStyleId?: string,
    @Query('date') date?: string,
  ) {
    const serviceIds = serviceIdsQuery
      ? serviceIdsQuery
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      : undefined;

    const serviceNames = servicesQuery
      ? servicesQuery
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      : undefined;

    return this.staffsService.findAll({
      serviceIds,
      serviceNames,
      hairStyleId,
      date,
    });
  }

  @Post(['recommend', 'employees'])
  async recommendStaffs(
    @Body()
    body: {
      serviceIds?: string[];
      serviceNames?: string[];
      hairStyleId?: string;
      date?: string;
    },
  ) {
    return this.staffsService.findAll({
      serviceIds: body?.serviceIds,
      serviceNames: body?.serviceNames,
      hairStyleId: body?.hairStyleId,
      date: body?.date,
    });
  }

  @Get('options')
  async getSimpleOptions() {
    return this.staffsService.getSimpleOptions();
  }

  @Get(':id/dashboard')
  async getDashboard(@Param('id') id: string) {
    return this.staffsService.getDashboard(id);
  }

  @Patch(':id/status')
  async updateWorkStatus(
    @Param('id') id: string,
    @Body() body: { isActive: boolean | number },
  ) {
    return this.staffsService.updateWorkStatus(id, Boolean(body?.isActive));
  }

  @Get(':id')
  async findOne(@Param('id') id: string) {
    return this.staffsService.findOne(id);
  }
}

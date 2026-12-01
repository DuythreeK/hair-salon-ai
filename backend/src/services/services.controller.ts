import { Controller, Get, Param, Query } from '@nestjs/common';
import { ServicesService } from './services.service';
import { GetServicesQueryDto } from './dto/get-services-query.dto';

@Controller(['services', 'api/v1/services'])
export class ServicesController {
  constructor(private readonly servicesService: ServicesService) {}

  @Get()
  async findAll(@Query() query: GetServicesQueryDto) {
    return this.servicesService.findAll(query);
  }

  @Get(':id/images')
  async findImages(@Param('id') id: string) {
    return this.servicesService.findImages(id);
  }

  @Get(':id')
  async findOne(@Param('id') id: string) {
    return this.servicesService.findOne(id);
  }
}

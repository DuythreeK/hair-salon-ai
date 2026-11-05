import { Controller, Get, Param, Query } from '@nestjs/common';
import { HairStylesService } from './hair-styles.service';

@Controller(['hair-styles', 'hairstyles', 'api/v1/hair-styles', 'api/v1/hairstyles'])
export class HairStylesController {
  constructor(private readonly hairStylesService: HairStylesService) {}

  @Get()
  async findAll(@Query('gender') gender?: string) {
    return this.hairStylesService.findAll(gender);
  }

  @Get(':id')
  async findOne(@Param('id') id: string) {
    return this.hairStylesService.findOne(id);
  }
}

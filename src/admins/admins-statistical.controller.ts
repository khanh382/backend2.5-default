import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  UseGuards,
} from '@nestjs/common';
import { AdminsService } from './admins.service';
import { AdminJwtAuthGuard } from './guards/admin-jwt-auth.guard';

@Controller('admins/statistical')
export class AdminsStatisticalController {
  constructor(private readonly adminsService: AdminsService) {}

  @Get('platform')
  @UseGuards(AdminJwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  async getPlatformStatistics() {
    const result = await this.adminsService.getPlatformStatistics();
    return result;
  }

  @Get('running')
  @UseGuards(AdminJwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  async getRunningStatistics() {
    const result = await this.adminsService.getRunningStatistics();
    return result;
  }
}


import {
  Controller,
  Post,
  Get,
  Body,
  HttpCode,
  HttpStatus,
  Request,
  UseGuards,
} from '@nestjs/common';
import { AdminsService } from './admins.service';
import { VideoSettingsDto } from './dto/video-settings.dto';
import { WithdrawSettingsDto } from './dto/withdraw-settings.dto';
import { AdminJwtAuthGuard } from './guards/admin-jwt-auth.guard';
import { AdminPermissionGuard } from './guards/admin-permission.guard';
import { AdminPermissionReadSettingsGuard } from './guards/admin-permission-read-settings.guard';

@Controller('admins/settings')
export class AdminsSettingsController {
  constructor(private readonly adminsService: AdminsService) {}

  @Post('video')
  @UseGuards(AdminJwtAuthGuard, AdminPermissionGuard)
  @HttpCode(HttpStatus.OK)
  async updateVideoSettings(
    @Body() videoSettingsDto: VideoSettingsDto,
    @Request() req: any,
  ) {
    const admin = req.user; // Admin from JWT token
    const result = await this.adminsService.updateVideoSettings(
      videoSettingsDto,
      admin.admin_id,
    );

    return result;
  }

  @Post('withdraw')
  @UseGuards(AdminJwtAuthGuard, AdminPermissionGuard)
  @HttpCode(HttpStatus.OK)
  async updateWithdrawSettings(
    @Body() withdrawSettingsDto: WithdrawSettingsDto,
    @Request() req: any,
  ) {
    const admin = req.user; // Admin from JWT token
    const result = await this.adminsService.updateWithdrawSettings(
      withdrawSettingsDto,
      admin.admin_id,
    );

    return result;
  }

  @Get()
  @UseGuards(AdminJwtAuthGuard, AdminPermissionReadSettingsGuard)
  @HttpCode(HttpStatus.OK)
  async getAdminSettings() {
    const result = await this.adminsService.getAdminSettingsSummary();
    return result;
  }
}


import {
  Controller,
  Get,
  Post,
  Query,
  Param,
  Body,
  HttpCode,
  HttpStatus,
  UseGuards,
  Request,
} from '@nestjs/common';
import { AdminsService } from './admins.service';
import { AdminJwtAuthGuard } from './guards/admin-jwt-auth.guard';
import { AdminPermissionReadUsersGuard } from './guards/admin-permission-read-users.guard';
import { UpdateKycStatusDto } from './dto/update-kyc-status.dto';

@Controller('admins/kyc')
export class AdminsKycController {
  constructor(private readonly adminsService: AdminsService) {}

  @Get('list')
  @UseGuards(AdminJwtAuthGuard, AdminPermissionReadUsersGuard)
  @HttpCode(HttpStatus.OK)
  async getKycList(@Query('status') status?: string) {
    const result = await this.adminsService.getKycList(status);
    return result;
  }

  @Get(':user_id')
  @UseGuards(AdminJwtAuthGuard, AdminPermissionReadUsersGuard)
  @HttpCode(HttpStatus.OK)
  async getUserKycHistory(@Param('user_id') userId: string) {
    const uid = parseInt(userId, 10);
    const result = await this.adminsService.getUserKycHistory(uid);
    return result;
  }

  @Post('check/:user_id')
  @UseGuards(AdminJwtAuthGuard, AdminPermissionReadUsersGuard)
  @HttpCode(HttpStatus.OK)
  async checkUserKycStatus(@Param('user_id') userId: string) {
    const uid = parseInt(userId, 10);
    const result = await this.adminsService.checkUserKycStatus(uid);
    return result;
  }

  @Post(':user_id/update')
  @UseGuards(AdminJwtAuthGuard, AdminPermissionReadUsersGuard)
  @HttpCode(HttpStatus.OK)
  async updateKycStatus(
    @Param('user_id') userId: string,
    @Body() updateKycStatusDto: UpdateKycStatusDto,
    @Request() req: any,
  ) {
    const uid = parseInt(userId, 10);
    const admin = req.user;
    const result = await this.adminsService.updateKycStatus(
      uid,
      updateKycStatusDto,
      admin.admin_id,
    );
    return result;
  }
}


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
import { AdminPermissionAdvancedUsersGuard } from './guards/admin-permission-advanced-users.guard';
import { UpdateUserStatusDto } from './dto/update-user-status.dto';
import { UpdateKolDto } from './dto/update-kol.dto';
import { UpdateKolArticleStatusDto } from './dto/update-kol-article-status.dto';

@Controller('admins/users')
export class AdminUsersController {
  constructor(private readonly adminsService: AdminsService) {}

  @Get()
  @UseGuards(AdminJwtAuthGuard, AdminPermissionReadUsersGuard)
  @HttpCode(HttpStatus.OK)
  async getUsers(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    const result = await this.adminsService.getUsersPaginated(
      page ? parseInt(page, 10) || 1 : 1,
      limit ? parseInt(limit, 10) || 30 : 30,
    );
    return result;
  }

  @Get('kols-register')
  @UseGuards(AdminJwtAuthGuard, AdminPermissionReadUsersGuard)
  @HttpCode(HttpStatus.OK)
  async getKolRegisters(@Query('status') status?: string) {
    const result = await this.adminsService.getKolRegisters(status);
    return result;
  }

  @Get('kol-articles')
  @UseGuards(AdminJwtAuthGuard, AdminPermissionReadUsersGuard)
  @HttpCode(HttpStatus.OK)
  async getKolArticles(
    @Query('status') status?: string,
    @Query('user_id') userId?: string,
  ) {
    const userIdNumber = userId ? parseInt(userId, 10) : undefined;
    const result = await this.adminsService.getKolArticles(status, userIdNumber);
    return result;
  }

  @Get(':id')
  @UseGuards(AdminJwtAuthGuard, AdminPermissionReadUsersGuard)
  @HttpCode(HttpStatus.OK)
  async getUserById(@Param('id') id: string) {
    const uid = parseInt(id, 10);
    const result = await this.adminsService.getUserById(uid);
    return result;
  }

  @Post(':id/update-kol')
  @UseGuards(AdminJwtAuthGuard, AdminPermissionAdvancedUsersGuard)
  @HttpCode(HttpStatus.OK)
  async toggleUserKol(
    @Param('id') id: string,
    @Body() updateKolDto: UpdateKolDto,
  ) {
    const uid = parseInt(id, 10);
    const result = await this.adminsService.toggleUserKol(uid, updateKolDto.status);
    return result;
  }

  @Post(':id/update-status')
  @UseGuards(AdminJwtAuthGuard, AdminPermissionAdvancedUsersGuard)
  @HttpCode(HttpStatus.OK)
  async updateUserStatus(
    @Param('id') id: string,
    @Body() updateUserStatusDto: UpdateUserStatusDto,
    @Request() req: any,
  ) {
    const uid = parseInt(id, 10);
    const admin = req.user;
    const result = await this.adminsService.updateUserStatus(
      uid,
      updateUserStatusDto.status,
      admin.admin_id,
    );
    return result;
  }

  @Post('kol-articles/:id/update-status')
  @UseGuards(AdminJwtAuthGuard, AdminPermissionAdvancedUsersGuard)
  @HttpCode(HttpStatus.OK)
  async updateKolArticleStatus(
    @Param('id') id: string,
    @Body() updateKolArticleStatusDto: UpdateKolArticleStatusDto,
    @Request() req: any,
  ) {
    const articleId = parseInt(id, 10);
    const admin = req.user;
    const result = await this.adminsService.updateKolArticleStatus(
      articleId,
      updateKolArticleStatusDto.status,
      admin.admin_id,
    );
    return result;
  }
}


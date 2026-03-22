import {
  Controller,
  Post,
  Get,
  Body,
  HttpCode,
  HttpStatus,
  Res,
  Request,
  Query,
  Param,
  UseGuards,
} from '@nestjs/common';
import { Response } from 'express';
import { AdminsService } from './admins.service';
import { LoginAdminDto } from './dto/login-admin.dto';
import { CreateAdminDto } from './dto/create-admin.dto';
import { AdminJwtAuthGuard } from './guards/admin-jwt-auth.guard';
import { AdminSuperAdminGuard } from './guards/admin-super-admin.guard';
import { AdminPermissionReadUsersGuard } from './guards/admin-permission-read-users.guard';
import { AdminPermissionAdvancedUsersGuard } from './guards/admin-permission-advanced-users.guard';

@Controller('admins')
export class AdminsController {
  constructor(private readonly adminsService: AdminsService) {}

  @Post('login')
  @HttpCode(HttpStatus.OK)
  async loginAdmin(
    @Body() loginAdminDto: LoginAdminDto,
    @Request() req: any,
    @Res({ passthrough: true }) res: Response,
  ) {
    const ipAddress = req.ip || req.connection?.remoteAddress || null;
    const userAgent = req.get('user-agent') || null;

    const result = await this.adminsService.login(
      loginAdminDto,
      ipAddress,
      userAgent,
    );

    // Set httpOnly cookies
    res.cookie('admin_access_token', result.cookieOptions.admin_access_token.value, {
      httpOnly: result.cookieOptions.admin_access_token.httpOnly,
      secure: result.cookieOptions.admin_access_token.secure,
      sameSite: result.cookieOptions.admin_access_token.sameSite,
      expires: result.cookieOptions.admin_access_token.expires,
      path: result.cookieOptions.admin_access_token.path,
    });

    res.cookie('admin_refresh_token', result.cookieOptions.admin_refresh_token.value, {
      httpOnly: result.cookieOptions.admin_refresh_token.httpOnly,
      secure: result.cookieOptions.admin_refresh_token.secure,
      sameSite: result.cookieOptions.admin_refresh_token.sameSite,
      expires: result.cookieOptions.admin_refresh_token.expires,
      path: result.cookieOptions.admin_refresh_token.path,
    });

    return result.response;
  }

  @Post('refresh-token')
  @HttpCode(HttpStatus.OK)
  async refreshToken(
    @Request() req: any,
    @Res({ passthrough: true }) res: Response,
  ) {
    const refreshToken = req.cookies?.admin_refresh_token;
    const ipAddress = req.ip || req.connection?.remoteAddress || null;
    const userAgent = req.get('user-agent') || null;

    const result = await this.adminsService.refreshToken(
      refreshToken,
      ipAddress,
      userAgent,
    );

    // Set httpOnly cookies
    res.cookie('admin_access_token', result.cookieOptions.admin_access_token.value, {
      httpOnly: result.cookieOptions.admin_access_token.httpOnly,
      secure: result.cookieOptions.admin_access_token.secure,
      sameSite: result.cookieOptions.admin_access_token.sameSite,
      expires: result.cookieOptions.admin_access_token.expires,
      path: result.cookieOptions.admin_access_token.path,
    });

    res.cookie('admin_refresh_token', result.cookieOptions.admin_refresh_token.value, {
      httpOnly: result.cookieOptions.admin_refresh_token.httpOnly,
      secure: result.cookieOptions.admin_refresh_token.secure,
      sameSite: result.cookieOptions.admin_refresh_token.sameSite,
      expires: result.cookieOptions.admin_refresh_token.expires,
      path: result.cookieOptions.admin_refresh_token.path,
    });

    return result.response;
  }

  @Post('create-admin')
  @UseGuards(AdminJwtAuthGuard, AdminSuperAdminGuard)
  @HttpCode(HttpStatus.CREATED)
  async createAdmin(@Body() createAdminDto: CreateAdminDto, @Request() req: any) {
    const admin = req.user;
    return await this.adminsService.createAdmin(createAdminDto, admin.admin_id);
  }

  @Get('me')
  @UseGuards(AdminJwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  async getCurrentAdmin(@Request() req: any) {
    const admin = req.user; // Admin from JWT token
    const adminInfo = await this.adminsService.getCurrentAdmin(admin.admin_id);

    return {
      statusCode: HttpStatus.OK,
      admin: adminInfo,
    };
  }

  @Get('my-permissions')
  @UseGuards(AdminJwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  async getMyPermissions(@Request() req: any) {
    return await this.adminsService.getMyPermissions(req.user.admin_id);
  }

  @Post('logout')
  @UseGuards(AdminJwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  async logoutAdmin(
    @Request() req: any,
    @Res({ passthrough: true }) res: Response,
  ) {
    const admin = req.user; // Admin from JWT token
    const ipAddress = req.ip || req.connection?.remoteAddress || null;
    const userAgent = req.get('user-agent') || null;

    // Log logout action
    await this.adminsService.logout(admin.admin_id, ipAddress, userAgent);

    // Clear httpOnly cookies
    res.clearCookie('admin_access_token', {
      httpOnly: true,
      secure: true,
      sameSite: 'none',
      path: '/',
    });

    res.clearCookie('admin_refresh_token', {
      httpOnly: true,
      secure: true,
      sameSite: 'none',
      path: '/',
    });

    return {
      statusCode: HttpStatus.OK,
      message: 'Logout successful',
    };
  }

}


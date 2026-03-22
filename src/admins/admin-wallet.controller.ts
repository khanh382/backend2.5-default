import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Query,
  HttpCode,
  HttpStatus,
  UseGuards,
  Request,
} from '@nestjs/common';
import { AdminsService } from './admins.service';
import { AdminJwtAuthGuard } from './guards/admin-jwt-auth.guard';
import { AdminPermissionReadCoinsGuard } from './guards/admin-permission-read-coins.guard';
import { AdminPermissionCreateCoinsGuard } from './guards/admin-permission-create-coins.guard';
import { AdminPermissionUpdateCoinsGuard } from './guards/admin-permission-update-coins.guard';
import { AdminPermissionReadNetworksGuard } from './guards/admin-permission-read-networks.guard';
import { AdminPermissionCreateNetworksGuard } from './guards/admin-permission-create-networks.guard';
import { AdminPermissionUpdateNetworksGuard } from './guards/admin-permission-update-networks.guard';
import { AdminPermissionReadUsersGuard } from './guards/admin-permission-read-users.guard';
import { AdminSuperAdminGuard } from './guards/admin-super-admin.guard';
import { AddCoinDto } from './dto/add-coin.dto';
import { UpdateCoinDto } from './dto/update-coin.dto';
import { AddNetworkDto } from './dto/add-network.dto';
import { UpdateNetworkDto } from './dto/update-network.dto';
import { SearchWalletDto } from './dto/search-wallet.dto';

@Controller('admins/wallets')
export class AdminWalletController {
  constructor(private readonly adminsService: AdminsService) {}

  @Get('main')
  @UseGuards(AdminJwtAuthGuard, AdminSuperAdminGuard)
  @HttpCode(HttpStatus.OK)
  async getMainWallets() {
    const result = await this.adminsService.getMainWallets();
    return result;
  }

  @Get('fee-subsidy')
  @UseGuards(AdminJwtAuthGuard, AdminSuperAdminGuard)
  @HttpCode(HttpStatus.OK)
  async getFeeSubsidyWallets() {
    const result = await this.adminsService.getFeeSubsidyWallets();
    return result;
  }

  @Get('list-coins')
  @UseGuards(AdminJwtAuthGuard, AdminPermissionReadCoinsGuard)
  @HttpCode(HttpStatus.OK)
  async getListCoins() {
    const result = await this.adminsService.getListCoins();
    return result;
  }

  @Post('add-coin')
  @UseGuards(AdminJwtAuthGuard, AdminPermissionCreateCoinsGuard)
  @HttpCode(HttpStatus.CREATED)
  async addCoin(@Body() addCoinDto: AddCoinDto, @Request() req: any) {
    const admin = req.user;
    const result = await this.adminsService.addCoin(addCoinDto, admin.admin_id);
    return result;
  }

  @Patch('update-coin/:id')
  @UseGuards(AdminJwtAuthGuard, AdminPermissionUpdateCoinsGuard)
  @HttpCode(HttpStatus.OK)
  async updateCoin(
    @Param('id') id: string,
    @Body() updateCoinDto: UpdateCoinDto,
    @Request() req: any,
  ) {
    const coinId = parseInt(id, 10);
    const admin = req.user;
    const result = await this.adminsService.updateCoin(
      coinId,
      updateCoinDto,
      admin.admin_id,
    );
    return result;
  }

  @Get('list-networks')
  @UseGuards(AdminJwtAuthGuard, AdminPermissionReadNetworksGuard)
  @HttpCode(HttpStatus.OK)
  async getListNetworks() {
    const result = await this.adminsService.getListNetworks();
    return result;
  }

  @Post('add-network')
  @UseGuards(AdminJwtAuthGuard, AdminPermissionCreateNetworksGuard)
  @HttpCode(HttpStatus.CREATED)
  async addNetwork(@Body() addNetworkDto: AddNetworkDto, @Request() req: any) {
    const admin = req.user;
    const result = await this.adminsService.addNetwork(
      addNetworkDto,
      admin.admin_id,
    );
    return result;
  }

  @Patch('update-network/:id')
  @UseGuards(AdminJwtAuthGuard, AdminPermissionUpdateNetworksGuard)
  @HttpCode(HttpStatus.OK)
  async updateNetwork(
    @Param('id') id: string,
    @Body() updateNetworkDto: UpdateNetworkDto,
    @Request() req: any,
  ) {
    const networkId = parseInt(id, 10);
    const admin = req.user;
    const result = await this.adminsService.updateNetwork(
      networkId,
      updateNetworkDto,
      admin.admin_id,
    );
    return result;
  }

  @Get('users/:uid')
  @UseGuards(AdminJwtAuthGuard, AdminPermissionReadUsersGuard)
  @HttpCode(HttpStatus.OK)
  async getUserWallets(@Param('uid') uid: string) {
    const userId = parseInt(uid, 10);
    const result = await this.adminsService.getUserWallets(userId);
    return result;
  }

  @Post('search')
  @UseGuards(AdminJwtAuthGuard, AdminPermissionReadUsersGuard)
  @HttpCode(HttpStatus.OK)
  async searchWallet(@Body() searchWalletDto: SearchWalletDto) {
    const result = await this.adminsService.searchWallet(searchWalletDto.q);
    return result;
  }

  @Post('main-withdraw')
  @UseGuards(AdminJwtAuthGuard, AdminSuperAdminGuard)
  @HttpCode(HttpStatus.OK)
  async processMainWithdraw(@Request() req: any) {
    const admin = req.user;
    const result = await this.adminsService.processMainWithdraw(
      admin.admin_id,
      { fromApi: true },
    );
    return result;
  }

  @Get(':id/histories')
  @UseGuards(AdminJwtAuthGuard, AdminPermissionReadUsersGuard)
  @HttpCode(HttpStatus.OK)
  async getUserWalletHistories(
    @Param('id') id: string,
    @Query('option') option?: string,
  ) {
    const userId = parseInt(id, 10);
    const result = await this.adminsService.getUserWalletHistories(
      userId,
      option,
    );
    return result;
  }
}


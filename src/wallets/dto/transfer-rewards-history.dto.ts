import { IsOptional, IsString, IsIn } from 'class-validator';
import { WalletTransferStatus } from '../entities/wallet-transfer.entity';

export class TransferRewardsHistoryDto {
  @IsOptional()
  @IsString()
  @IsIn(['pending', 'success', 'error'])
  status?: WalletTransferStatus; // Filter theo wt_status (pending, success, error)
}


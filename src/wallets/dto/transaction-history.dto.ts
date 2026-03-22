import { IsOptional, IsString, IsIn } from 'class-validator';

export class TransactionHistoryDto {
  @IsOptional()
  @IsString()
  coin?: string; // coin_id hoặc coin_symbol

  @IsOptional()
  @IsString()
  network?: string; // network_id hoặc network_symbol

  @IsOptional()
  @IsString()
  @IsIn(['withdraw', 'deposit'])
  type?: 'withdraw' | 'deposit'; // withdraw hoặc deposit, nếu trống thì lấy cả hai
}


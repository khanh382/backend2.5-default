import { IsNotEmpty, IsString, IsNumber, Min } from 'class-validator';
import { Transform } from 'class-transformer';

export class WithdrawDto {
  @IsNotEmpty()
  @IsString()
  network: string; // net_id hoặc net_symbol

  @IsNotEmpty()
  @IsString()
  coin: string; // coin_id hoặc coin_symbol

  @IsNotEmpty()
  @IsString()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  address: string; // Địa chỉ ví nhận (đã được trim để loại bỏ khoảng trắng)

  @IsNotEmpty()
  @IsNumber()
  @Min(0.00000001)
  amount: number; // Số lượng coin cần chuyển
}


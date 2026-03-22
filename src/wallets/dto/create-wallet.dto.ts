import { IsNotEmpty, IsNumber } from 'class-validator';

export class CreateWalletDto {
  @IsNotEmpty()
  @IsNumber()
  network_id: number;
}


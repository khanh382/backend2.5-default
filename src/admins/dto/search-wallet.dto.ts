import { IsString, IsNotEmpty } from 'class-validator';

export class SearchWalletDto {
  @IsString()
  @IsNotEmpty()
  q: string;
}


import { IsString, IsNotEmpty, IsOptional, MaxLength } from 'class-validator';

export class AddCoinDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  symbol: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  logo: string;

  @IsString()
  @IsOptional()
  @MaxLength(255)
  website?: string;
}


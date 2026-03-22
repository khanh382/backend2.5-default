import { IsString, IsOptional, MaxLength } from 'class-validator';

export class UpdateCoinDto {
  @IsString()
  @IsOptional()
  @MaxLength(255)
  name?: string;

  @IsString()
  @IsOptional()
  @MaxLength(255)
  logo?: string;

  @IsString()
  @IsOptional()
  @MaxLength(255)
  website?: string;
}


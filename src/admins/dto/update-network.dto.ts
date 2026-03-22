import { IsString, IsOptional, MaxLength } from 'class-validator';

export class UpdateNetworkDto {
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
  scan?: string;
}


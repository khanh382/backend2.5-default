import { IsEnum, IsNotEmpty, IsOptional, IsString, ValidateIf } from 'class-validator';

export enum UpdateKycStatus {
  VERIFY = 'verify',
  RETRY = 'retry',
}

export class UpdateKycStatusDto {
  @IsNotEmpty()
  @IsEnum(UpdateKycStatus)
  status: UpdateKycStatus;

  @ValidateIf((o) => o.status === UpdateKycStatus.RETRY)
  @IsNotEmpty()
  @IsString()
  message?: string;
}


import { IsOptional, IsEnum } from 'class-validator';

export enum UpdateKolStatus {
  SUCCESS = 'success',
  FAIL = 'fail',
}

export class UpdateKolDto {
  @IsOptional()
  @IsEnum(UpdateKolStatus, {
    message: 'Status must be either "success" or "fail"',
  })
  status?: UpdateKolStatus;
}


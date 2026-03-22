import { IsEnum } from 'class-validator';
import { UserStatus } from '../../users/entities/user.entity';

export class UpdateUserStatusDto {
  @IsEnum(UserStatus, {
    message: 'Status must be one of: active, block_withdraw, block',
  })
  status: UserStatus;
}


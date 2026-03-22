import { IsEmail, IsNotEmpty, IsOptional, IsString, IsIn, MaxLength, MinLength } from 'class-validator';

export class CreateAdminDto {
  @IsNotEmpty({ message: 'username is required' })
  @IsString()
  @MinLength(1)
  @MaxLength(50)
  username: string;

  @IsNotEmpty({ message: 'email is required' })
  @IsEmail()
  @MaxLength(100)
  email: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  fullname?: string;

  @IsNotEmpty({ message: 'password is required' })
  @IsString()
  @MinLength(6, { message: 'password must be at least 6 characters' })
  @MaxLength(100)
  password: string;

  @IsNotEmpty({ message: 'level is required' })
  @IsString()
  @IsIn(['moderator', 'admin', 'support'], {
    message: 'level must be one of: moderator, admin, support (super_admin cannot be created via this API)',
  })
  level: string;
}

import { IsString, IsNotEmpty, MinLength, MaxLength, IsOptional, IsMongoId } from 'class-validator';

export class SendMessageDto {
  @IsString()
  @IsNotEmpty()
  @MinLength(1)
  @MaxLength(5000)
  content: string;

  @IsOptional()
  @IsMongoId()
  reply_to?: string;
}

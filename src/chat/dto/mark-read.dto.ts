import { IsMongoId, IsNotEmpty } from 'class-validator';

export class MarkReadDto {
  @IsMongoId()
  @IsNotEmpty()
  message_id: string;
}

import { IsEnum } from 'class-validator';
import { KolArticleStatus } from '../../users/entities/kol-article.entity';

export class UpdateKolArticleStatusDto {
  @IsEnum(KolArticleStatus, {
    message: 'Status must be one of: pending, approved, rejected',
  })
  status: KolArticleStatus;
}


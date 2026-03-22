import { IsString, IsNotEmpty, IsUrl } from 'class-validator';

export class SubmitKolArticleDto {
  @IsString()
  @IsNotEmpty({ message: 'Article URL is required' })
  @IsUrl({}, { message: 'Article URL must be a valid URL' })
  article_url: string;
}


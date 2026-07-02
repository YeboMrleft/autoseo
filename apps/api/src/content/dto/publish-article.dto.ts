import { ApiProperty } from "@nestjs/swagger";
import { IsUrl } from "class-validator";

export class PublishArticleDto {
  @ApiProperty({ example: "https://example.com/article-title" })
  @IsUrl()
  publishedUrl: string;
}

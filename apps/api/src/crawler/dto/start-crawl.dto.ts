import { ApiProperty } from "@nestjs/swagger";
import { IsUrl } from "class-validator";

export class StartCrawlDto {
  @ApiProperty({ example: "https://example.com" })
  @IsUrl()
  domain: string;
}

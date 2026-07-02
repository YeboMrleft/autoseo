import { ApiProperty } from "@nestjs/swagger";
import { IsUrl } from "class-validator";

export class AddCompetitorDto {
  @ApiProperty({ example: "https://competitor.com" })
  @IsUrl()
  domain: string;
}

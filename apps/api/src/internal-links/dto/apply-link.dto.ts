import { ApiProperty } from "@nestjs/swagger";
import { IsString } from "class-validator";

export class ApplyLinkDto {
  @ApiProperty()
  @IsString()
  fromPageId: string;

  @ApiProperty()
  @IsString()
  toPageId: string;

  @ApiProperty({ example: "related article" })
  @IsString()
  anchorText: string;
}

import { ApiProperty } from "@nestjs/swagger";
import { IsUrl, IsString, MaxLength, IsOptional, IsObject } from "class-validator";

export class CreateProjectDto {
  @ApiProperty({ example: "Acme Marketing" })
  @IsString()
  @MaxLength(100)
  name: string;

  @ApiProperty({ example: "https://acme.com" })
  @IsUrl()
  domain: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsObject()
  settings?: Record<string, unknown>;
}

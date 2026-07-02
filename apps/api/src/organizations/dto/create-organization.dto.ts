import { ApiProperty } from "@nestjs/swagger";
import { IsString, MaxLength, MinLength } from "class-validator";

export class CreateOrganizationDto {
  @ApiProperty({ example: "Acme Inc" })
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  name: string;
}

import { ApiProperty } from "@nestjs/swagger";
import { IsUrl, IsString } from "class-validator";

export class ConnectWordPressDto {
  @ApiProperty({ example: "https://mysite.com" })
  @IsUrl()
  url: string;

  @ApiProperty({ example: "admin" })
  @IsString()
  username: string;

  @ApiProperty()
  @IsString()
  appPassword: string;
}

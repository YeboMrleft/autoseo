import { ApiProperty } from "@nestjs/swagger";
import { IsUrl } from "class-validator";

export class ConnectSlackDto {
  @ApiProperty()
  @IsUrl()
  webhookUrl: string;
}

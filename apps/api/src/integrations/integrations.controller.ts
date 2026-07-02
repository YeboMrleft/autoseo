import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { OrgRole } from "@autoseo/database";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { OrgRolesGuard, RequireOrgRole } from "../auth/guards/org-roles.guard";
import { WordPressService } from "./wordpress.service";
import { NotificationsService } from "./notifications.service";
import { ConnectWordPressDto } from "./dto/connect-wordpress.dto";
import { ConnectSlackDto } from "./dto/connect-slack.dto";

@ApiTags("integrations")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, OrgRolesGuard)
@Controller("projects/:projectId/integrations")
export class IntegrationsController {
  constructor(
    private readonly wordpress: WordPressService,
    private readonly notifications: NotificationsService,
  ) {}

  @Post("wordpress")
  @RequireOrgRole(OrgRole.OWNER, OrgRole.ADMIN)
  @ApiOperation({ summary: "Connect WordPress site for auto-publishing" })
  async connectWordPress(
    @Param("projectId") projectId: string,
    @Body() dto: ConnectWordPressDto,
  ) {
    return this.wordpress.connectWordPress(projectId, dto);
  }

  @Get("wordpress/status")
  @RequireOrgRole(OrgRole.OWNER, OrgRole.ADMIN, OrgRole.MEMBER, OrgRole.VIEWER)
  @ApiOperation({ summary: "Check WordPress connection status" })
  async wordPressStatus(@Param("projectId") projectId: string) {
    return this.wordpress.getStatus(projectId);
  }

  @Post("slack")
  @RequireOrgRole(OrgRole.OWNER, OrgRole.ADMIN)
  @ApiOperation({ summary: "Connect Slack for notifications" })
  async connectSlack(
    @Param("projectId") projectId: string,
    @Body() dto: ConnectSlackDto,
  ) {
    return this.notifications.connectSlack(projectId, dto.webhookUrl);
  }

  @Post("discord")
  @RequireOrgRole(OrgRole.OWNER, OrgRole.ADMIN)
  @ApiOperation({ summary: "Connect Discord for notifications" })
  async connectDiscord(
    @Param("projectId") projectId: string,
    @Body() dto: ConnectSlackDto,
  ) {
    return this.notifications.connectDiscord(projectId, dto.webhookUrl);
  }
}

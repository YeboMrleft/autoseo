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
import { CurrentUser } from "../auth/current-user.decorator";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { OrgRolesGuard, RequireOrgRole } from "../auth/guards/org-roles.guard";
import type { RequestUser } from "../auth/strategies/jwt.strategy";
import { CreateOrganizationDto } from "./dto/create-organization.dto";
import { OrganizationsService } from "./organizations.service";

@ApiTags("organizations")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, OrgRolesGuard)
@Controller("organizations")
export class OrganizationsController {
  constructor(private readonly orgs: OrganizationsService) {}

  @Post()
  @ApiOperation({ summary: "Create an organization (caller becomes OWNER)" })
  create(@CurrentUser() user: RequestUser, @Body() dto: CreateOrganizationDto) {
    return this.orgs.create(user.id, dto);
  }

  @Get()
  @ApiOperation({ summary: "List organizations the caller belongs to" })
  list(@CurrentUser() user: RequestUser) {
    return this.orgs.listForUser(user.id);
  }

  @Get(":orgId")
  @RequireOrgRole(OrgRole.OWNER, OrgRole.ADMIN, OrgRole.MEMBER, OrgRole.VIEWER)
  @ApiOperation({ summary: "Get an organization with members" })
  get(@Param("orgId") orgId: string) {
    return this.orgs.getById(orgId);
  }
}

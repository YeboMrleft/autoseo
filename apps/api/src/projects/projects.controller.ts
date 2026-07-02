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
import { CreateProjectDto } from "./dto/create-project.dto";
import { ProjectsService } from "./projects.service";

@ApiTags("projects")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, OrgRolesGuard)
@Controller("organizations/:orgId/projects")
export class ProjectsController {
  constructor(private readonly projects: ProjectsService) {}

  @Post()
  @RequireOrgRole(OrgRole.OWNER, OrgRole.ADMIN)
  @ApiOperation({ summary: "Create a new SEO project (website)" })
  create(
    @Param("orgId") organizationId: string,
    @Body() dto: CreateProjectDto,
  ) {
    return this.projects.create(organizationId, dto);
  }

  @Get()
  @RequireOrgRole(OrgRole.OWNER, OrgRole.ADMIN, OrgRole.MEMBER, OrgRole.VIEWER)
  @ApiOperation({ summary: "List all projects in an organization" })
  list(@Param("orgId") organizationId: string) {
    return this.projects.listForOrganization(organizationId);
  }

  @Get(":projectId")
  @RequireOrgRole(OrgRole.OWNER, OrgRole.ADMIN, OrgRole.MEMBER, OrgRole.VIEWER)
  @ApiOperation({ summary: "Get project details with stats" })
  get(
    @Param("orgId") organizationId: string,
    @Param("projectId") projectId: string,
  ) {
    return this.projects.getById(projectId, organizationId);
  }

  @Get(":projectId/dashboard")
  @RequireOrgRole(OrgRole.OWNER, OrgRole.ADMIN, OrgRole.MEMBER, OrgRole.VIEWER)
  @ApiOperation({ summary: "Get dashboard KPIs for a project" })
  dashboard(
    @Param("orgId") organizationId: string,
    @Param("projectId") projectId: string,
  ) {
    return this.projects.getProjectDashboard(projectId, organizationId);
  }
}

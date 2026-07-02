import { Controller, Get, Param, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { OrgRole } from "@autoseo/database";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { OrgRolesGuard, RequireOrgRole } from "../auth/guards/org-roles.guard";
import { SeoAuditService } from "./seo-audit.service";

@ApiTags("seo-audit")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, OrgRolesGuard)
@Controller("projects/:projectId/audit")
export class SeoAuditController {
  constructor(private readonly audit: SeoAuditService) {}

  @Get()
  @RequireOrgRole(OrgRole.OWNER, OrgRole.ADMIN, OrgRole.MEMBER, OrgRole.VIEWER)
  @ApiOperation({ summary: "Get overall SEO audit score and recommendations" })
  analyze(@Param("projectId") projectId: string) {
    return this.audit.analyzeProject(projectId);
  }

  @Get("issues")
  @RequireOrgRole(OrgRole.OWNER, OrgRole.ADMIN, OrgRole.MEMBER, OrgRole.VIEWER)
  @ApiOperation({ summary: "List all unresolved SEO issues" })
  issues(@Param("projectId") projectId: string) {
    return this.audit.listIssues(projectId);
  }
}

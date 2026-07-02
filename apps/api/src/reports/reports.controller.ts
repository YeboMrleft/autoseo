import { Controller, Get, Param, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { OrgRole } from "@autoseo/database";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { OrgRolesGuard, RequireOrgRole } from "../auth/guards/org-roles.guard";
import { ReportsService } from "./reports.service";

@ApiTags("reports")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, OrgRolesGuard)
@Controller("projects/:projectId/reports")
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Get()
  @RequireOrgRole(OrgRole.OWNER, OrgRole.ADMIN, OrgRole.MEMBER, OrgRole.VIEWER)
  @ApiOperation({ summary: "Generate SEO report" })
  async generate(@Param("projectId") projectId: string) {
    return this.reports.generateReport(projectId);
  }

  @Get("export/csv")
  @RequireOrgRole(OrgRole.OWNER, OrgRole.ADMIN, OrgRole.MEMBER, OrgRole.VIEWER)
  @ApiOperation({ summary: "Export keywords as CSV" })
  async exportCSV(@Param("projectId") projectId: string) {
    const csv = await this.reports.exportCSV(projectId);
    return {
      content: csv,
      filename: `keywords-${new Date().toISOString().split("T")[0]}.csv`,
    };
  }
}

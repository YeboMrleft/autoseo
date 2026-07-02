import {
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
import { RankTrackerService } from "./rank-tracker.service";

@ApiTags("rankings")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, OrgRolesGuard)
@Controller("projects/:projectId/rankings")
export class RankingsController {
  constructor(private readonly tracker: RankTrackerService) {}

  @Post("check")
  @RequireOrgRole(OrgRole.OWNER, OrgRole.ADMIN, OrgRole.MEMBER)
  @ApiOperation({ summary: "Run rank check for all tracked keywords" })
  async checkRankings(@Param("projectId") projectId: string) {
    const checks = await this.tracker.checkRankings(projectId);
    return {
      checked: checks.length,
      results: checks,
    };
  }

  @Get("metrics")
  @RequireOrgRole(OrgRole.OWNER, OrgRole.ADMIN, OrgRole.MEMBER, OrgRole.VIEWER)
  @ApiOperation({ summary: "Get SEO visibility metrics" })
  async getMetrics(@Param("projectId") projectId: string) {
    return this.tracker.getProjectMetrics(projectId);
  }

  @Get("keywords/:keywordId/history")
  @RequireOrgRole(OrgRole.OWNER, OrgRole.ADMIN, OrgRole.MEMBER, OrgRole.VIEWER)
  @ApiOperation({ summary: "Get 30-day ranking history for a keyword" })
  async getHistory(
    @Param("projectId") projectId: string,
    @Param("keywordId") keywordId: string,
  ) {
    return this.tracker.getKeywordHistory(keywordId, projectId);
  }
}

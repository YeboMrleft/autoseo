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
import { CompetitorIntelligenceService } from "./competitor-intelligence.service";
import { AddCompetitorDto } from "./dto/add-competitor.dto";

@ApiTags("competitors")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, OrgRolesGuard)
@Controller("projects/:projectId/competitors")
export class CompetitorsController {
  constructor(private readonly intelligence: CompetitorIntelligenceService) {}

  @Post()
  @RequireOrgRole(OrgRole.OWNER, OrgRole.ADMIN, OrgRole.MEMBER)
  @ApiOperation({ summary: "Add a competitor domain to track" })
  async add(
    @Param("projectId") projectId: string,
    @Body() dto: AddCompetitorDto,
  ) {
    return this.intelligence.addCompetitor(projectId, dto.domain);
  }

  @Get()
  @RequireOrgRole(OrgRole.OWNER, OrgRole.ADMIN, OrgRole.MEMBER, OrgRole.VIEWER)
  @ApiOperation({ summary: "List all tracked competitors" })
  async list(@Param("projectId") projectId: string) {
    return this.intelligence.listCompetitors(projectId);
  }

  @Get(":competitorId")
  @RequireOrgRole(OrgRole.OWNER, OrgRole.ADMIN, OrgRole.MEMBER, OrgRole.VIEWER)
  @ApiOperation({ summary: "Get competitor analysis" })
  async get(
    @Param("projectId") projectId: string,
    @Param("competitorId") competitorId: string,
  ) {
    return this.intelligence.getCompetitorAnalysis(competitorId, projectId);
  }

  @Get("gaps/content")
  @RequireOrgRole(OrgRole.OWNER, OrgRole.ADMIN, OrgRole.MEMBER, OrgRole.VIEWER)
  @ApiOperation({ summary: "Identify content gaps vs competitors" })
  async getContentGaps(@Param("projectId") projectId: string) {
    const gaps = await this.intelligence.getContentGaps(projectId);
    return { gaps };
  }
}

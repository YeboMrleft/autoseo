import {
  Controller,
  Get,
  Param,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { OrgRole } from "@autoseo/database";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { OrgRolesGuard, RequireOrgRole } from "../auth/guards/org-roles.guard";
import { KeywordsService } from "./keywords.service";

@ApiTags("keywords")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, OrgRolesGuard)
@Controller("projects/:projectId/keywords")
export class KeywordsController {
  constructor(private readonly keywords: KeywordsService) {}

  @Post("discover")
  @RequireOrgRole(OrgRole.OWNER, OrgRole.ADMIN, OrgRole.MEMBER)
  @ApiOperation({ summary: "Discover keywords from site content" })
  discover(@Param("projectId") projectId: string) {
    return this.keywords.discoverKeywords(projectId);
  }

  @Get()
  @RequireOrgRole(OrgRole.OWNER, OrgRole.ADMIN, OrgRole.MEMBER, OrgRole.VIEWER)
  @ApiOperation({ summary: "List keywords with optional cluster filter" })
  list(
    @Param("projectId") projectId: string,
    @Query("clusterId") clusterId?: string,
  ) {
    return this.keywords.listKeywords(projectId, clusterId);
  }

  @Post(":keywordId/track")
  @RequireOrgRole(OrgRole.OWNER, OrgRole.ADMIN, OrgRole.MEMBER)
  @ApiOperation({ summary: "Enable rank tracking for a keyword" })
  track(
    @Param("projectId") projectId: string,
    @Param("keywordId") keywordId: string,
  ) {
    return this.keywords.trackKeyword(keywordId, projectId);
  }
}

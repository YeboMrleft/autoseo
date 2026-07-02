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
import { CrawlerService } from "./crawler.service";
import { StartCrawlDto } from "./dto/start-crawl.dto";

@ApiTags("crawler")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, OrgRolesGuard)
@Controller("projects/:projectId/crawl")
export class CrawlerController {
  constructor(private readonly crawler: CrawlerService) {}

  @Post()
  @RequireOrgRole(OrgRole.OWNER, OrgRole.ADMIN, OrgRole.MEMBER)
  @ApiOperation({ summary: "Start a website crawl" })
  start(@Param("projectId") projectId: string, @Body() dto: StartCrawlDto) {
    return this.crawler.startCrawl(projectId, dto.domain);
  }

  @Get(":crawlId")
  @RequireOrgRole(OrgRole.OWNER, OrgRole.ADMIN, OrgRole.MEMBER, OrgRole.VIEWER)
  @ApiOperation({ summary: "Get crawl status and issues" })
  get(
    @Param("projectId") projectId: string,
    @Param("crawlId") crawlId: string,
  ) {
    return this.crawler.getCrawl(crawlId, projectId);
  }

  @Get()
  @RequireOrgRole(OrgRole.OWNER, OrgRole.ADMIN, OrgRole.MEMBER, OrgRole.VIEWER)
  @ApiOperation({ summary: "List recent crawls for a project" })
  list(@Param("projectId") projectId: string) {
    return this.crawler.listCrawls(projectId);
  }
}

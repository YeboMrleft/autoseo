import {
  Body,
  Controller,
  Get,
  InternalServerErrorException,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { ArticleStatus, OrgRole } from "@autoseo/database";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { OrgRolesGuard, RequireOrgRole } from "../auth/guards/org-roles.guard";
import { AiWriterService } from "./ai-writer.service";
import { ContentStrategistService } from "./content-strategist.service";
import { PublishArticleDto } from "./dto/publish-article.dto";
import { PrismaService } from "../prisma/prisma.service";

@ApiTags("content")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, OrgRolesGuard)
@Controller("projects/:projectId/content")
export class ContentController {
  constructor(
    private readonly strategist: ContentStrategistService,
    private readonly writer: AiWriterService,
    private readonly prisma: PrismaService,
  ) {}

  @Post("strategy")
  @RequireOrgRole(OrgRole.OWNER, OrgRole.ADMIN, OrgRole.MEMBER)
  @ApiOperation({
    summary:
      "Generate content strategy from keyword clusters and create article briefs",
  })
  async generateStrategy(@Param("projectId") projectId: string) {
    const strategy = await this.strategist.generateStrategy(projectId);
    const articleIds = await this.strategist.createArticleBriefs(
      projectId,
      strategy,
    );
    return { strategy, articleIds, message: `Created ${articleIds.length} article briefs` };
  }

  @Get("articles")
  @RequireOrgRole(OrgRole.OWNER, OrgRole.ADMIN, OrgRole.MEMBER, OrgRole.VIEWER)
  @ApiOperation({ summary: "List articles with optional status filter" })
  async listArticles(
    @Param("projectId") projectId: string,
    @Query("status") status?: string,
  ) {
    return this.prisma.article.findMany({
      where: {
        projectId,
        ...(status && status in ArticleStatus
          ? { status: status as ArticleStatus }
          : {}),
      },
      include: { keyword: { select: { phrase: true, searchVolume: true } } },
      orderBy: { createdAt: "desc" },
    });
  }

  @Get("articles/:articleId")
  @RequireOrgRole(OrgRole.OWNER, OrgRole.ADMIN, OrgRole.MEMBER, OrgRole.VIEWER)
  @ApiOperation({ summary: "Get article details" })
  async getArticle(
    @Param("projectId") projectId: string,
    @Param("articleId") articleId: string,
  ) {
    return this.prisma.article.findFirstOrThrow({
      where: { id: articleId, projectId },
      include: { keyword: true },
    });
  }

  @Post("articles/:articleId/generate")
  @RequireOrgRole(OrgRole.OWNER, OrgRole.ADMIN, OrgRole.MEMBER)
  @ApiOperation({ summary: "Generate article content using AI" })
  async generateArticleContent(
    @Param("projectId") projectId: string,
    @Param("articleId") articleId: string,
  ) {
    await this.prisma.article.findFirstOrThrow({
      where: { id: articleId, projectId },
    });

    const generated = await this.writer.generateArticle(articleId);
    if (!generated) {
      throw new InternalServerErrorException(
        "Failed to generate article content",
      );
    }

    return {
      status: "generated",
      article: generated,
      message: "Article content generated successfully",
    };
  }

  @Patch("articles/:articleId/publish")
  @RequireOrgRole(OrgRole.OWNER, OrgRole.ADMIN)
  @ApiOperation({ summary: "Publish article to website" })
  async publishArticle(
    @Param("projectId") projectId: string,
    @Param("articleId") articleId: string,
    @Body() dto: PublishArticleDto,
  ) {
    // Scope to the project so an article ID from another tenant can't be
    // published through this route
    await this.prisma.article.findFirstOrThrow({
      where: { id: articleId, projectId },
    });

    return this.prisma.article.update({
      where: { id: articleId },
      data: {
        status: "PUBLISHED",
        publishedUrl: dto.publishedUrl,
        publishedAt: new Date(),
      },
    });
  }
}

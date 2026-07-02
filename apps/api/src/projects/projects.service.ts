import { Injectable, NotFoundException } from "@nestjs/common";
import { Prisma } from "@autoseo/database";
import { PrismaService } from "../prisma/prisma.service";
import { CreateProjectDto } from "./dto/create-project.dto";

@Injectable()
export class ProjectsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(organizationId: string, dto: CreateProjectDto) {
    return this.prisma.project.create({
      data: {
        organizationId,
        name: dto.name,
        domain: dto.domain,
        settings: (dto.settings ?? {}) as Prisma.InputJsonValue,
      },
    });
  }

  async getById(projectId: string, organizationId: string) {
    const project = await this.prisma.project.findUnique({
      where: { id: projectId },
      include: {
        _count: {
          select: { pages: true, keywords: true, articles: true },
        },
      },
    });
    if (!project || project.organizationId !== organizationId) {
      throw new NotFoundException("Project not found");
    }
    return project;
  }

  async listForOrganization(organizationId: string) {
    return this.prisma.project.findMany({
      where: { organizationId },
      include: {
        _count: { select: { pages: true, keywords: true, articles: true } },
      },
      orderBy: { createdAt: "desc" },
    });
  }

  async getProjectDashboard(projectId: string, organizationId: string) {
    const project = await this.getById(projectId, organizationId);
    const [pages, keywords, issues, crawls, articles] = await Promise.all([
      this.prisma.page.count({ where: { projectId } }),
      this.prisma.keyword.count({ where: { projectId, isTracked: true } }),
      this.prisma.seoIssue.count({
        where: { projectId, resolvedAt: null },
      }),
      this.prisma.crawl.findFirst({
        where: { projectId },
        orderBy: { createdAt: "desc" },
      }),
      this.prisma.article.count({
        where: { projectId },
      }),
    ]);

    return {
      project,
      stats: {
        pages,
        trackedKeywords: keywords,
        openIssues: issues,
        articles,
        lastCrawl: crawls,
      },
    };
  }
}

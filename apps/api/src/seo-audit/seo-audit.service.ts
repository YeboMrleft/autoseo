import { Injectable } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";

export interface AuditIssue {
  type: string;
  severity: "CRITICAL" | "WARNING" | "INFO";
  message: string;
  affectedPages: number;
}

export interface AuditScore {
  overall: number;
  technical: number;
  content: number;
  performance: number;
  recommendations: string[];
}

@Injectable()
export class SeoAuditService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Analyze SEO health of a project based on latest crawl data.
   * Returns aggregate issues, score, and actionable recommendations.
   */
  async analyzeProject(projectId: string): Promise<AuditScore> {
    const pages = await this.prisma.page.findMany({
      where: { projectId },
    });

    if (pages.length === 0) {
      return {
        overall: 0,
        technical: 0,
        content: 0,
        performance: 0,
        recommendations: ["Start with a website crawl to analyze SEO"],
      };
    }

    const issues = await this.prisma.seoIssue.findMany({
      where: { projectId, resolvedAt: null },
    });

    // Calculate scores
    const technical = this.calculateTechnicalScore(pages, issues);
    const content = this.calculateContentScore(pages, issues);
    const performance = this.calculatePerformanceScore(pages, issues);
    const overall = Math.round((technical + content + performance) / 3);

    // Generate recommendations
    const recommendations = this.generateRecommendations(
      pages,
      issues,
      technical,
      content,
    );

    return {
      overall,
      technical,
      content,
      performance,
      recommendations,
    };
  }

  async listIssues(projectId: string, limit = 50) {
    return this.prisma.seoIssue.findMany({
      where: { projectId, resolvedAt: null },
      orderBy: [{ severity: "asc" }, { createdAt: "desc" }],
      take: limit,
    });
  }

  private calculateTechnicalScore(
    pages: any[],
    issues: any[],
  ): number {
    let score = 100;

    const missingTitle = issues.filter((i) => i.type === "missing_title").length;
    score -= (missingTitle / pages.length) * 15;

    const broken = issues.filter((i) => i.type === "broken_link").length;
    score -= (broken / pages.length) * 25;

    const noMeta = pages.filter(
      (p) => !p.metaDescription,
    ).length;
    score -= (noMeta / pages.length) * 10;

    return Math.max(0, Math.round(score));
  }

  private calculateContentScore(pages: any[], issues: any[]): number {
    let score = 100;

    const thinContent = issues.filter(
      (i) => i.type === "thin_content",
    ).length;
    score -= (thinContent / pages.length) * 20;

    const lowWordCount = pages.filter((p) => (p.wordCount ?? 0) < 300).length;
    score -= (lowWordCount / pages.length) * 15;

    const noH1 = pages.filter((p) => !p.h1).length;
    score -= (noH1 / pages.length) * 10;

    return Math.max(0, Math.round(score));
  }

  private calculatePerformanceScore(
    pages: any[],
    issues: any[],
  ): number {
    // Placeholder: in production, integrate with Google PageSpeed Insights API
    return 75;
  }

  private generateRecommendations(
    pages: any[],
    issues: any[],
    technical: number,
    content: number,
  ): string[] {
    const rec: string[] = [];

    if (technical < 75) rec.push("Fix broken links and missing title tags");
    if (content < 75) rec.push("Expand thin content pages to 300+ words");
    if (pages.filter((p) => !p.metaDescription).length > 0)
      rec.push("Add meta descriptions to all pages");
    if (pages.filter((p) => !p.h1).length > 0)
      rec.push("Ensure every page has exactly one H1 tag");

    const orphans = pages.filter((p) => p.isOrphan);
    if (orphans.length > 0)
      rec.push(`Link ${orphans.length} orphan pages from your main navigation`);

    return rec.slice(0, 5);
  }
}

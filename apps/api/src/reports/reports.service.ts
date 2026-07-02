import { Injectable } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { SeoAuditService } from "../seo-audit/seo-audit.service";

export interface ReportData {
  title: string;
  projectName: string;
  domain: string;
  generatedAt: string;
  sections: {
    seoScore: {
      overall: number;
      technical: number;
      content: number;
      performance: number;
    };
    topIssues: Array<{
      type: string;
      severity: string;
      count: number;
    }>;
    keywords: {
      tracked: number;
      top10: number;
      estimatedTraffic: number;
    };
    content: {
      articles: number;
      published: number;
      drafts: number;
    };
    recommendations: string[];
  };
}

@Injectable()
export class ReportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly seoAudit: SeoAuditService,
  ) {}

  /**
   * Generate a comprehensive SEO report (JSON format).
   * Scores come from the audit engine so the report matches the audit page.
   */
  async generateReport(projectId: string): Promise<ReportData> {
    const project = await this.prisma.project.findUniqueOrThrow({
      where: { id: projectId },
    });

    const [audit, issues, trackedKeywords, articles, publishedArticles, latestRankings] =
      await Promise.all([
        this.seoAudit.analyzeProject(projectId),
        this.prisma.seoIssue.findMany({
          where: { projectId, resolvedAt: null },
          select: { type: true, severity: true },
        }),
        this.prisma.keyword.count({ where: { projectId, isTracked: true } }),
        this.prisma.article.count({ where: { projectId } }),
        this.prisma.article.count({
          where: { projectId, status: "PUBLISHED" },
        }),
        // Latest ranking per keyword (orderBy + distinct picks the newest row)
        this.prisma.ranking.findMany({
          where: { keyword: { projectId } },
          include: { keyword: { select: { searchVolume: true } } },
          orderBy: { checkedAt: "desc" },
          distinct: ["keywordId"],
        }),
      ]);

    const top10 = latestRankings.filter(
      (r) => r.position !== null && r.position <= 10,
    );

    const estimatedTraffic = Math.round(
      top10.reduce((sum, r) => {
        const volume = r.keyword?.searchVolume || 0;
        const ctr = this.estimateCtr(r.position || 0);
        return sum + (volume * ctr) / 100;
      }, 0),
    );

    // Count issues by type and severity
    const issuesByType = new Map<
      string,
      { type: string; severity: string; count: number }
    >();
    for (const issue of issues) {
      const key = `${issue.type}-${issue.severity}`;
      if (!issuesByType.has(key)) {
        issuesByType.set(key, {
          type: issue.type,
          severity: issue.severity,
          count: 0,
        });
      }
      issuesByType.get(key)!.count++;
    }
    const severityRank: Record<string, number> = {
      CRITICAL: 0,
      WARNING: 1,
      INFO: 2,
    };
    const topIssues = Array.from(issuesByType.values())
      .sort(
        (a, b) =>
          (severityRank[a.severity] ?? 3) - (severityRank[b.severity] ?? 3) ||
          b.count - a.count,
      )
      .slice(0, 5);

    return {
      title: `SEO Report - ${project.name}`,
      projectName: project.name,
      domain: project.domain,
      generatedAt: new Date().toISOString(),
      sections: {
        seoScore: {
          overall: audit.overall,
          technical: audit.technical,
          content: audit.content,
          performance: audit.performance,
        },
        topIssues,
        keywords: {
          tracked: trackedKeywords,
          top10: top10.length,
          estimatedTraffic,
        },
        content: {
          articles,
          published: publishedArticles,
          drafts: articles - publishedArticles,
        },
        recommendations:
          audit.recommendations.length > 0
            ? audit.recommendations
            : ["Run a crawl and audit to generate tailored recommendations"],
      },
    };
  }

  /**
   * Export report as CSV.
   */
  async exportCSV(projectId: string): Promise<string> {
    const keywords = await this.prisma.keyword.findMany({
      where: { projectId, isTracked: true },
      include: {
        rankings: {
          orderBy: { checkedAt: "desc" },
          take: 1,
        },
      },
      orderBy: { searchVolume: "desc" },
      take: 1000,
    });

    const headers = [
      "Keyword",
      "Search Volume",
      "Difficulty",
      "CPC",
      "Current Position",
    ];
    const rows = keywords.map((kw) => [
      kw.phrase,
      kw.searchVolume ?? "",
      kw.difficulty ?? "",
      kw.cpc ?? "",
      kw.rankings[0]?.position ?? "N/A",
    ]);

    return [
      headers.map((h) => this.csvCell(h)).join(","),
      ...rows.map((row) => row.map((cell) => this.csvCell(cell)).join(",")),
    ].join("\n");
  }

  /** RFC 4180: quote cells and double any embedded quotes. */
  private csvCell(value: unknown): string {
    return `"${String(value).replace(/"/g, '""')}"`;
  }

  private estimateCtr(position: number): number {
    const ctrMap: Record<number, number> = {
      1: 31.7,
      2: 24.7,
      3: 18.5,
      4: 13.5,
      5: 10.3,
      6: 8.2,
      7: 6.8,
      8: 5.7,
      9: 4.9,
      10: 4.2,
    };
    return ctrMap[position] || Math.max(0, 5 - position * 0.3);
  }
}

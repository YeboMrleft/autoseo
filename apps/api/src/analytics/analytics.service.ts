import { Injectable } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";

export interface AnalyticsData {
  project: {
    name: string;
    domain: string;
  };
  overview: {
    totalPages: number;
    trackedKeywords: number;
    publishedArticles: number;
    estimatedMonthlyTraffic: number;
  };
  trends: {
    trafficGrowth: number;
    keywordGrowth: number;
    contentGrowth: number;
  };
  comparison: {
    competitorCount: number;
    trafficVsCompetitors: string;
    keywordGapOpportunities: number;
  };
  performance: {
    topPages: Array<{
      url: string;
      estimatedTraffic: number;
      keywords: number;
    }>;
    topKeywords: Array<{
      phrase: string;
      volume: number;
      position: number;
      traffic: number;
    }>;
  };
}

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

@Injectable()
export class AnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Generate comprehensive analytics dashboard data.
   * All trend numbers are derived from stored history — never randomized —
   * so the dashboard is stable across refreshes.
   */
  async getAnalytics(projectId: string): Promise<AnalyticsData> {
    const project = await this.prisma.project.findUniqueOrThrow({
      where: { id: projectId },
    });

    const thirtyDaysAgo = new Date(Date.now() - THIRTY_DAYS_MS);

    const [
      pages,
      trackedKeywords,
      publishedArticles,
      competitors,
      latestRankings,
      keywordsBefore,
      articlesBefore,
      historicRankings,
    ] = await Promise.all([
      this.prisma.page.count({ where: { projectId } }),
      this.prisma.keyword.count({ where: { projectId, isTracked: true } }),
      this.prisma.article.count({
        where: { projectId, status: "PUBLISHED" },
      }),
      this.prisma.competitor.count({ where: { projectId } }),
      // Latest ranking per keyword
      this.prisma.ranking.findMany({
        where: { keyword: { projectId } },
        include: { keyword: { select: { searchVolume: true } } },
        orderBy: { checkedAt: "desc" },
        distinct: ["keywordId"],
      }),
      this.prisma.keyword.count({
        where: { projectId, createdAt: { lt: thirtyDaysAgo } },
      }),
      this.prisma.article.count({
        where: {
          projectId,
          status: "PUBLISHED",
          publishedAt: { lt: thirtyDaysAgo },
        },
      }),
      // Oldest ranking per keyword within the last 30 days (baseline)
      this.prisma.ranking.findMany({
        where: {
          keyword: { projectId },
          checkedAt: { gte: thirtyDaysAgo },
        },
        include: { keyword: { select: { searchVolume: true } } },
        orderBy: { checkedAt: "asc" },
        distinct: ["keywordId"],
      }),
    ]);

    const estimatedTraffic = this.sumTraffic(latestRankings);
    const baselineTraffic = this.sumTraffic(historicRankings);

    const totalKeywords = await this.prisma.keyword.count({
      where: { projectId },
    });

    // Top performing pages: match latest ranking URLs to crawled pages
    const rankedByUrl = new Map<
      string,
      { traffic: number; keywords: number }
    >();
    for (const r of latestRankings) {
      if (!r.url || !r.position) continue;
      const entry = rankedByUrl.get(r.url) ?? { traffic: 0, keywords: 0 };
      entry.keywords += 1;
      entry.traffic +=
        ((r.keyword?.searchVolume || 0) * this.estimateCtr(r.position)) / 100;
      rankedByUrl.set(r.url, entry);
    }

    const projectPages = await this.prisma.page.findMany({
      where: { projectId },
      select: { url: true },
      orderBy: { depth: "asc" },
      take: 50,
    });

    const topPages = projectPages
      .map((p) => {
        const stats = rankedByUrl.get(p.url);
        return {
          url: p.url,
          estimatedTraffic: Math.round(stats?.traffic ?? 0),
          keywords: stats?.keywords ?? 0,
        };
      })
      .sort((a, b) => b.estimatedTraffic - a.estimatedTraffic)
      .slice(0, 5);

    // Top keywords
    const topKeywords = await this.prisma.keyword.findMany({
      where: { projectId, isTracked: true },
      include: {
        rankings: {
          orderBy: { checkedAt: "desc" },
          take: 1,
        },
      },
      orderBy: { searchVolume: "desc" },
      take: 5,
    });

    const gaps = await this.getContentGaps(projectId);

    return {
      project: {
        name: project.name,
        domain: project.domain,
      },
      overview: {
        totalPages: pages,
        trackedKeywords,
        publishedArticles,
        estimatedMonthlyTraffic: estimatedTraffic,
      },
      trends: {
        trafficGrowth: this.growthPercent(baselineTraffic, estimatedTraffic),
        keywordGrowth: this.growthPercent(keywordsBefore, totalKeywords),
        contentGrowth: this.growthPercent(articlesBefore, publishedArticles),
      },
      comparison: {
        competitorCount: competitors,
        trafficVsCompetitors: await this.compareTraffic(
          projectId,
          competitors,
          estimatedTraffic,
        ),
        keywordGapOpportunities: gaps,
      },
      performance: {
        topPages,
        topKeywords: topKeywords.map((kw) => ({
          phrase: kw.phrase,
          volume: kw.searchVolume || 0,
          position: kw.rankings[0]?.position || 0,
          traffic: Math.round(
            ((kw.searchVolume || 0) *
              this.estimateCtr(kw.rankings[0]?.position || 0)) /
              100,
          ),
        })),
      },
    };
  }

  private sumTraffic(
    rankings: Array<{
      position: number | null;
      keyword: { searchVolume: number | null } | null;
    }>,
  ): number {
    return Math.round(
      rankings.reduce((sum, r) => {
        if (!r.position) return sum;
        const volume = r.keyword?.searchVolume || 0;
        return sum + (volume * this.estimateCtr(r.position)) / 100;
      }, 0),
    );
  }

  /** Percent change from `before` to `now`, capped at ±500 to avoid absurd spikes. */
  private growthPercent(before: number, now: number): number {
    if (before <= 0) return now > 0 ? 100 : 0;
    const pct = Math.round(((now - before) / before) * 100);
    return Math.max(-500, Math.min(500, pct));
  }

  /** Compare our estimated traffic against the tracked competitors' average. */
  private async compareTraffic(
    projectId: string,
    competitorCount: number,
    ourTraffic: number,
  ): Promise<string> {
    if (competitorCount === 0) return "No competitors tracked";

    const competitors = await this.prisma.competitor.findMany({
      where: { projectId },
      select: { metrics: true },
    });

    const trafficValues = competitors
      .map((c) => Number((c.metrics as any)?.estimatedTraffic) || 0)
      .filter((t) => t > 0);

    if (trafficValues.length === 0) return "Competitor data pending";

    const avg =
      trafficValues.reduce((sum, t) => sum + t, 0) / trafficValues.length;
    return ourTraffic >= avg ? "Above average" : "Below average";
  }

  /**
   * Calculate content gap opportunities.
   */
  private async getContentGaps(projectId: string): Promise<number> {
    const competitors = await this.prisma.competitor.findMany({
      where: { projectId },
      select: { metrics: true },
    });

    let gaps = 0;
    for (const comp of competitors) {
      if (comp.metrics) {
        const opportunities = (comp.metrics as any).keywordOpportunities || [];
        gaps += opportunities.filter((o: any) => o.theyRank && !o.weRank).length;
      }
    }

    return Math.min(gaps, 100);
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

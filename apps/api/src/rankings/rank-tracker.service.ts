import { Injectable } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";

export interface RankingCheck {
  keywordId: string;
  phrase: string;
  position?: number;
  url?: string;
  change?: number;
  features: string[];
}

@Injectable()
export class RankTrackerService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Check keyword rankings for a project.
   * In production, integrates with SerpAPI, Ahrefs, or similar.
   * For now, returns simulated data.
   */
  async checkRankings(projectId: string): Promise<RankingCheck[]> {
    const keywords = await this.prisma.keyword.findMany({
      where: { projectId, isTracked: true },
      take: 50,
    });

    const checks: RankingCheck[] = [];

    for (const keyword of keywords) {
      // Simulate rank check (in production, call SerpAPI).
      // ~10% of checks come back unranked; ranked positions are 1-100.
      const position =
        Math.random() < 0.1 ? undefined : Math.floor(Math.random() * 100) + 1;
      const change = Math.floor(Math.random() * 20) - 10;
      const features = this.generateFeatures();

      // Store ranking
      const ranking = await this.prisma.ranking.create({
        data: {
          keywordId: keyword.id,
          position,
          url: position
            ? `https://example.com/page-${Math.floor(Math.random() * 10)}`
            : undefined,
          serpFeatures: { features, updated: new Date().toISOString() },
        },
      });

      checks.push({
        keywordId: keyword.id,
        phrase: keyword.phrase,
        position,
        url: ranking.url || undefined,
        change,
        features,
      });
    }

    return checks;
  }

  /**
   * Get ranking history for a keyword (last 30 days).
   */
  async getKeywordHistory(keywordId: string, projectId: string) {
    const keyword = await this.prisma.keyword.findFirstOrThrow({
      where: { id: keywordId, projectId },
    });

    const rankings = await this.prisma.ranking.findMany({
      where: {
        keywordId,
        checkedAt: {
          gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
        },
      },
      orderBy: { checkedAt: "asc" },
    });

    const ranked = rankings.filter((r) => r.position !== null);

    return {
      keyword: keyword.phrase,
      history: rankings.map((r) => ({
        date: r.checkedAt,
        position: r.position,
        features: (r.serpFeatures as any)?.features || [],
      })),
      currentPosition: rankings[rankings.length - 1]?.position ?? null,
      avgPosition:
        ranked.length > 0
          ? Math.round(
              ranked.reduce((sum, r) => sum + (r.position || 0), 0) /
                ranked.length,
            )
          : null,
    };
  }

  /**
   * Get top-level metrics: visibility, estimated traffic, etc.
   */
  async getProjectMetrics(projectId: string) {
    const rankings = await this.prisma.ranking.findMany({
      where: { keyword: { projectId } },
      include: { keyword: true },
      orderBy: { checkedAt: "desc" },
      distinct: ["keywordId"],
    });

    const topTenRankings = rankings.filter((r) => r.position && r.position <= 10);
    const avgPosition =
      rankings.filter((r) => r.position).length > 0
        ? Math.round(
            rankings
              .filter((r) => r.position)
              .reduce((sum, r) => sum + (r.position || 0), 0) /
              rankings.filter((r) => r.position).length,
          )
        : null;

    // Estimate traffic from rankings (CTR model)
    const estimatedTraffic = Math.round(
      topTenRankings.reduce((sum, r) => {
        const ctr = this.estimateCtr(r.position || 0);
        return sum + ((r.keyword?.searchVolume || 0) * ctr) / 100;
      }, 0),
    );

    return {
      trackedKeywords: rankings.length,
      top10Rankings: topTenRankings.length,
      top3Rankings: rankings.filter((r) => r.position && r.position <= 3).length,
      averagePosition: avgPosition,
      estimatedMonthlyTraffic: estimatedTraffic,
    };
  }

  private generateFeatures(): string[] {
    const possible = [
      "featured_snippet",
      "ai_overview",
      "local_pack",
      "knowledge_panel",
    ];
    const selected = [];
    for (const feature of possible) {
      if (Math.random() < 0.3) selected.push(feature);
    }
    return selected;
  }

  private estimateCtr(position: number): number {
    // Approximate CTR by position (Google average)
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

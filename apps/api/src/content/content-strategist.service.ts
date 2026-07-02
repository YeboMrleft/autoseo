import { Injectable } from "@nestjs/common";
import { ArticleStatus, KeywordIntent } from "@autoseo/database";
import { PrismaService } from "../prisma/prisma.service";

export interface ContentStrategy {
  clusters: Array<{
    name: string;
    keywords: string[];
    priority: number;
    suggestedArticles: Array<{
      title: string;
      keywords: string[];
      type: "pillar" | "supporting" | "landing";
      estimatedTraffic: number;
    }>;
  }>;
}

@Injectable()
export class ContentStrategistService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Analyze keyword clusters and generate a content roadmap
   * prioritized by search volume and business impact.
   */
  async generateStrategy(projectId: string): Promise<ContentStrategy> {
    const clusters = await this.prisma.keywordCluster.findMany({
      where: { projectId },
      include: {
        keywords: {
          orderBy: { searchVolume: "desc" },
          take: 5,
        },
      },
    });

    // Clusters can end up empty (keyword deletion sets clusterId to null)
    const populated = clusters.filter((c) => c.keywords.length > 0);

    if (populated.length === 0) {
      return { clusters: [] };
    }

    const strategy: ContentStrategy = {
      clusters: populated.map((cluster, idx) => {
        const topKeyword = cluster.keywords[0];
        const avgVolume = Math.round(
          cluster.keywords.reduce((sum, k) => sum + (k.searchVolume ?? 0), 0) /
            cluster.keywords.length,
        );

        // Prioritize by search volume + uniqueness
        const priority = Math.min(
          100,
          Math.floor((avgVolume / 1000) * 50 + (idx === 0 ? 30 : 0)),
        );

        return {
          name: cluster.name,
          keywords: cluster.keywords.map((k) => k.phrase),
          priority,
          suggestedArticles: this.generateArticleIdeas(
            cluster.name,
            cluster.keywords,
          ),
        };
      }),
    };

    // Sort by priority descending
    strategy.clusters.sort((a, b) => b.priority - a.priority);
    return strategy;
  }

  /**
   * Create article briefs from a content strategy.
   * Briefs are stored in draft status, ready for AI writer.
   */
  async createArticleBriefs(
    projectId: string,
    strategy: ContentStrategy,
  ): Promise<string[]> {
    const articleIds: string[] = [];

    for (const cluster of strategy.clusters) {
      for (const article of cluster.suggestedArticles.slice(0, 3)) {
        // Create article record
        const keyword = await this.prisma.keyword.findFirst({
          where: { projectId, phrase: article.keywords[0] },
        });

        const created = await this.prisma.article.create({
          data: {
            projectId,
            keywordId: keyword?.id,
            title: article.title,
            slug: this.slugify(article.title),
            status: ArticleStatus.BRIEF,
            brief: {
              outline: this.generateOutline(article.title),
              targetKeywords: article.keywords,
              type: article.type,
              tone: "professional_friendly",
              minWords: article.type === "pillar" ? 2000 : 1200,
            },
          },
        });

        articleIds.push(created.id);
      }
    }

    return articleIds;
  }

  private generateArticleIdeas(
    clusterName: string,
    keywords: any[],
  ): Array<{
    title: string;
    keywords: string[];
    type: "pillar" | "supporting" | "landing";
    estimatedTraffic: number;
  }> {
    const topKw = keywords[0].phrase;
    const topVol = keywords[0].searchVolume ?? 0;

    return [
      {
        title: `The Ultimate Guide to ${clusterName}`,
        keywords: keywords.slice(0, 3).map((k) => k.phrase),
        type: "pillar",
        estimatedTraffic: Math.round(topVol * 0.3),
      },
      {
        title: `${topKw} in ${new Date().getFullYear()}: Best Practices & Examples`,
        keywords: [topKw, ...keywords.slice(1, 2).map((k) => k.phrase)],
        type: "supporting",
        estimatedTraffic: Math.round(topVol * 0.2),
      },
      {
        title: `How to Get Started with ${clusterName}`,
        keywords: keywords.slice(0, 2).map((k) => k.phrase),
        type: "supporting",
        estimatedTraffic: Math.round(topVol * 0.15),
      },
    ];
  }

  private generateOutline(title: string): string {
    return `
1. Introduction
   - Hook: Why this matters
   - Overview of key concepts

2. Main Concepts
   - Definition and fundamentals
   - Common misconceptions
   - Industry context

3. Best Practices
   - Strategy and planning
   - Implementation steps
   - Tools and resources

4. Case Studies
   - Real-world examples
   - Measurable results
   - Lessons learned

5. FAQ
   - Common questions
   - Expert answers

6. Conclusion
   - Key takeaways
   - Call to action
    `.trim();
  }

  private slugify(title: string): string {
    return title
      .toLowerCase()
      .replace(/[^\w\s-]/g, "")
      .replace(/\s+/g, "-")
      .replace(/-+/g, "-")
      .replace(/(^-|-$)/g, "");
  }
}

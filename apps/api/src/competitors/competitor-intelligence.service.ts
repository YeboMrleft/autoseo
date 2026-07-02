import { Injectable, BadRequestException } from "@nestjs/common";
import { Prisma } from "@autoseo/database";
import { PrismaService } from "../prisma/prisma.service";

export interface CompetitorAnalysis {
  domain: string;
  estimatedTraffic: number;
  topPages: Array<{
    url: string;
    title: string;
    estimatedTraffic: number;
    keywords: string[];
  }>;
  keywordOpportunities: Array<{
    keyword: string;
    volume: number;
    difficulty: number;
    theyRank: boolean;
    weRank: boolean;
  }>;
  contentGaps: string[];
  backlinks: number;
  domainAuthority: number;
}

@Injectable()
export class CompetitorIntelligenceService {
  constructor(private readonly prisma: PrismaService) {}

  async addCompetitor(
    projectId: string,
    domain: string,
  ): Promise<{ id: string }> {
    try {
      new URL(domain);
    } catch {
      throw new BadRequestException("Invalid domain URL");
    }

    const existing = await this.prisma.competitor.findUnique({
      where: { projectId_domain: { projectId, domain } },
    });

    if (existing) {
      return { id: existing.id };
    }

    const competitor = await this.prisma.competitor.create({
      data: { projectId, domain },
    });

    // Async analysis (in production, enqueue to BullMQ)
    this.analyzeCompetitor(competitor.id, domain).catch(console.error);

    return { id: competitor.id };
  }

  async getCompetitorAnalysis(
    competitorId: string,
    projectId: string,
  ): Promise<CompetitorAnalysis> {
    const competitor = await this.prisma.competitor.findFirstOrThrow({
      where: { id: competitorId, projectId },
    });

    if (competitor.metrics) {
      return competitor.metrics as unknown as CompetitorAnalysis;
    }

    // Return placeholder until analysis completes
    return {
      domain: competitor.domain,
      estimatedTraffic: 0,
      topPages: [],
      keywordOpportunities: [],
      contentGaps: [],
      backlinks: 0,
      domainAuthority: 0,
    };
  }

  async listCompetitors(projectId: string) {
    return this.prisma.competitor.findMany({
      where: { projectId },
      orderBy: { createdAt: "desc" },
    });
  }

  async getContentGaps(projectId: string): Promise<string[]> {
    // Fetch our keywords
    const ourKeywords = await this.prisma.keyword.findMany({
      where: { projectId },
      select: { phrase: true },
    });
    const ourPhrases = new Set(ourKeywords.map((k) => k.phrase));

    // Fetch competitors' keywords
    const competitors = await this.prisma.competitor.findMany({
      where: { projectId },
    });

    const gaps: string[] = [];
    for (const comp of competitors) {
      if (comp.metrics) {
        const metrics = comp.metrics as any;
        for (const opp of metrics.keywordOpportunities || []) {
          if (!opp.weRank && opp.theyRank && !ourPhrases.has(opp.keyword)) {
            gaps.push(opp.keyword);
          }
        }
      }
    }

    return [...new Set(gaps)].slice(0, 20);
  }

  private async analyzeCompetitor(
    competitorId: string,
    domain: string,
  ): Promise<void> {
    // Placeholder: in production, call SerpAPI, Ahrefs, SEMrush, etc.
    const analysis: CompetitorAnalysis = {
      domain,
      estimatedTraffic: Math.floor(Math.random() * 100000) + 1000,
      topPages: [
        {
          url: `${domain}/page-1`,
          title: "Top Performing Page 1",
          estimatedTraffic: Math.floor(Math.random() * 10000),
          keywords: ["keyword 1", "keyword 2"],
        },
        {
          url: `${domain}/page-2`,
          title: "Top Performing Page 2",
          estimatedTraffic: Math.floor(Math.random() * 10000),
          keywords: ["keyword 3", "keyword 4"],
        },
      ],
      keywordOpportunities: [
        {
          keyword: "seo keyword 1",
          volume: 5000,
          difficulty: 45,
          theyRank: true,
          weRank: Math.random() > 0.5,
        },
        {
          keyword: "seo keyword 2",
          volume: 3000,
          difficulty: 32,
          theyRank: true,
          weRank: Math.random() > 0.5,
        },
      ],
      contentGaps: [
        "topic we should cover",
        "another content opportunity",
      ],
      backlinks: Math.floor(Math.random() * 50000) + 1000,
      domainAuthority: Math.floor(Math.random() * 100),
    };

    await this.prisma.competitor.update({
      where: { id: competitorId },
      data: {
        metrics: analysis as unknown as Prisma.InputJsonValue,
        lastAnalyzedAt: new Date(),
      },
    });
  }
}

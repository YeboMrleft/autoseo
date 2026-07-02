import { Injectable } from "@nestjs/common";
import { KeywordIntent } from "@autoseo/database";
import { PrismaService } from "../prisma/prisma.service";

export interface KeywordDiscovery {
  phrase: string;
  intent: KeywordIntent;
  searchVolume: number;
  difficulty: number;
  cpc: number;
  clusterId?: string;
}

@Injectable()
export class KeywordsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Discover keywords by analyzing crawled pages and generating related terms.
   * In production, integrate with a keyword API (Ahrefs, SEMrush, Moz, etc.)
   * or use LLM to generate semantic variations.
   */
  async discoverKeywords(projectId: string): Promise<KeywordDiscovery[]> {
    const pages = await this.prisma.page.findMany({
      where: { projectId, statusCode: 200 },
      select: { title: true, h1: true, metaDescription: true },
      take: 20,
    });

    const keywords: KeywordDiscovery[] = [];

    // Extract seed keywords from page titles and headings
    for (const page of pages) {
      const terms = [
        ...(page.title?.split(/\s+/) ?? []),
        ...(page.h1?.split(/\s+/) ?? []),
      ]
        .filter((t) => t.length > 4)
        .slice(0, 3);

      for (const term of terms) {
        keywords.push({
          phrase: term,
          intent: "INFORMATIONAL",
          searchVolume: Math.floor(Math.random() * 5000) + 100,
          difficulty: Math.floor(Math.random() * 100),
          cpc: Math.random() * 50,
        });
      }
    }

    // Cluster by semantic similarity
    const clusters = await this.clusterKeywords(keywords);

    // Save to database
    for (const cluster of clusters) {
      const clusterDb = await this.prisma.keywordCluster.create({
        data: { projectId, name: cluster[0]?.phrase ?? "Untitled" },
      });

      for (const kw of cluster) {
        await this.prisma.keyword.upsert({
          where: { projectId_phrase: { projectId, phrase: kw.phrase } },
          create: {
            projectId,
            clusterId: clusterDb.id,
            phrase: kw.phrase,
            intent: kw.intent,
            searchVolume: kw.searchVolume,
            difficulty: kw.difficulty,
            cpc: kw.cpc,
            isTracked: false,
          },
          update: {
            searchVolume: kw.searchVolume,
            difficulty: kw.difficulty,
            cpc: kw.cpc,
          },
        });
      }
    }

    return keywords;
  }

  async listKeywords(projectId: string, clusterId?: string) {
    return this.prisma.keyword.findMany({
      where: { projectId, ...(clusterId ? { clusterId } : {}) },
      orderBy: { searchVolume: "desc" },
    });
  }

  async trackKeyword(keywordId: string, projectId: string) {
    return this.prisma.keyword.update({
      where: { id: keywordId },
      data: { isTracked: true },
    });
  }

  private async clusterKeywords(
    keywords: KeywordDiscovery[],
  ): Promise<KeywordDiscovery[][]> {
    // Placeholder: simple grouping by first word
    // In production: use semantic similarity (embeddings) or edit distance
    const clusters = new Map<string, KeywordDiscovery[]>();

    for (const kw of keywords) {
      const firstWord = kw.phrase.split(" ")[0];
      if (!clusters.has(firstWord)) clusters.set(firstWord, []);
      clusters.get(firstWord)!.push(kw);
    }

    return Array.from(clusters.values());
  }
}

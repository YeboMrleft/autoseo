import { Injectable, NotFoundException } from "@nestjs/common";
import { KeywordIntent } from "@autoseo/database";
import { createHash } from "crypto";
import { PrismaService } from "../prisma/prisma.service";

export interface KeywordDiscovery {
  phrase: string;
  intent: KeywordIntent;
  searchVolume: number;
  difficulty: number;
  cpc: number;
  clusterId?: string;
}

const STOP_WORDS = new Set([
  "the", "and", "for", "with", "your", "from", "that", "this", "are",
  "was", "were", "will", "have", "has", "had", "not", "but", "our",
  "you", "all", "can", "her", "his", "its", "one", "out", "about",
  "into", "over", "after", "more", "most", "other", "some", "such",
  "than", "then", "them", "these", "they", "what", "when", "where",
  "which", "while", "who", "why", "how", "a", "an", "of", "to", "in",
  "on", "at", "by", "is", "it", "as", "be", "or", "we",
]);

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
      take: 50,
    });

    // Extract candidate phrases (2-4 word n-grams) from titles and headings,
    // deduplicated across all pages.
    const phrases = new Set<string>();
    for (const page of pages) {
      for (const source of [page.title, page.h1]) {
        if (!source) continue;
        for (const phrase of this.extractPhrases(source)) {
          phrases.add(phrase);
        }
      }
    }

    // Metrics are deterministic per phrase (hash-seeded) so repeated
    // discovery runs don't shuffle volumes/difficulty under the user.
    const keywords: KeywordDiscovery[] = Array.from(phrases)
      .slice(0, 200)
      .map((phrase) => {
        const seed = this.hashSeed(phrase);
        // Unsigned shifts: readUInt32BE can exceed 2^31, and a signed >>
        // would produce negative difficulty/cpc values
        return {
          phrase,
          intent: this.classifyIntent(phrase),
          searchVolume: 100 + (seed % 4900),
          difficulty: (seed >>> 8) % 100,
          cpc: Math.round((((seed >>> 16) % 5000) / 100) * 100) / 100,
        };
      });

    const clusters = this.clusterKeywords(keywords);

    for (const cluster of clusters) {
      const clusterName = cluster[0]?.phrase ?? "Untitled";

      // Reuse an existing cluster with the same name so re-runs don't
      // create duplicates.
      const existing = await this.prisma.keywordCluster.findFirst({
        where: { projectId, name: clusterName },
      });
      const clusterDb =
        existing ??
        (await this.prisma.keywordCluster.create({
          data: { projectId, name: clusterName },
        }));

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
    // Scoped update: a keyword id from another project must not match
    const result = await this.prisma.keyword.updateMany({
      where: { id: keywordId, projectId },
      data: { isTracked: true },
    });
    if (result.count === 0) {
      throw new NotFoundException("Keyword not found in this project");
    }
    return this.prisma.keyword.findUnique({ where: { id: keywordId } });
  }

  /** Extract 2-4 word phrases from a title-like string. */
  private extractPhrases(text: string): string[] {
    const words = this.decodeEntities(text)
      .toLowerCase()
      .replace(/[|–—\-:•·]+/g, " ")
      .replace(/[^a-z0-9\s]/g, "")
      .split(/\s+/)
      .filter((w) => w.length > 1);

    const phrases: string[] = [];
    for (let size = 2; size <= 4; size++) {
      for (let i = 0; i + size <= words.length; i++) {
        const gram = words.slice(i, i + size);
        // Skip phrases that start or end with a stop word
        if (STOP_WORDS.has(gram[0]) || STOP_WORDS.has(gram[gram.length - 1]))
          continue;
        phrases.push(gram.join(" "));
      }
    }
    return phrases.slice(0, 10);
  }

  /** Decode the HTML entities that survive title extraction. */
  private decodeEntities(text: string): string {
    return text
      .replace(/&amp;/gi, "&")
      .replace(/&(#x27;|#39;|apos;|rsquo;)/gi, "'")
      .replace(/&(quot;|#34;|ldquo;|rdquo;)/gi, '"')
      .replace(/&(nbsp;|#160;)/gi, " ")
      .replace(/&(mdash;|ndash;|#8211;|#8212;)/gi, "-")
      .replace(/&#x?[0-9a-f]+;/gi, " ")
      .replace(/&[a-z]+;/gi, " ");
  }

  private classifyIntent(phrase: string): KeywordIntent {
    if (/^(how|what|why|when|where|guide|tutorial|tips)\b/.test(phrase))
      return "INFORMATIONAL";
    if (/\b(buy|price|pricing|cost|cheap|deal|discount|order)\b/.test(phrase))
      return "TRANSACTIONAL";
    if (/\b(best|top|review|vs|versus|compare|comparison)\b/.test(phrase))
      return "COMMERCIAL";
    return "INFORMATIONAL";
  }

  private hashSeed(phrase: string): number {
    return createHash("md5").update(phrase).digest().readUInt32BE(0);
  }

  private clusterKeywords(
    keywords: KeywordDiscovery[],
  ): KeywordDiscovery[][] {
    // Group by leading non-stop word; in production use embeddings.
    const clusters = new Map<string, KeywordDiscovery[]>();

    for (const kw of keywords) {
      const head =
        kw.phrase.split(" ").find((w) => !STOP_WORDS.has(w)) ??
        kw.phrase.split(" ")[0];
      if (!clusters.has(head)) clusters.set(head, []);
      clusters.get(head)!.push(kw);
    }

    return Array.from(clusters.values());
  }
}

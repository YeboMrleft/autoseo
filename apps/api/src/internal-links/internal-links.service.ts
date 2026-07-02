import { BadRequestException, Injectable } from "@nestjs/common";
import { SuggestionStatus } from "@autoseo/database";
import { PrismaService } from "../prisma/prisma.service";

export interface LinkSuggestion {
  fromPageId: string;
  fromPageUrl: string;
  toPageId: string;
  toPageUrl: string;
  anchorText: string;
  reason: string;
  topicalRelevance: number;
}

@Injectable()
export class InternalLinksService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Analyze pages and suggest internal links to improve topical authority
   * and eliminate orphan pages.
   */
  async suggestLinks(projectId: string): Promise<LinkSuggestion[]> {
    const pages = await this.prisma.page.findMany({
      where: { projectId, statusCode: 200 },
      select: { id: true, url: true, title: true, h1: true },
    });

    if (pages.length < 2) return [];

    const suggestions: LinkSuggestion[] = [];

    // For each page, suggest links to semantically similar pages
    for (const page of pages) {
      const candidates = pages.filter((p) => p.id !== page.id);

      for (const candidate of candidates) {
        const relevance = this.calculateRelevance(
          page.title || page.h1 || "",
          candidate.title || candidate.h1 || "",
        );

        if (relevance > 0.4) {
          // Extract anchor text from titles
          const anchor = this.extractAnchorText(candidate.title || candidate.h1 || "");

          suggestions.push({
            fromPageId: page.id,
            fromPageUrl: page.url,
            toPageId: candidate.id,
            toPageUrl: candidate.url,
            anchorText: anchor,
            reason: "Topically related content",
            topicalRelevance: relevance,
          });
        }
      }
    }

    // Find orphan pages and suggest links
    const orphans = await this.prisma.page.findMany({
      where: { projectId, isOrphan: true },
      select: { id: true, url: true, title: true },
    });

    for (const orphan of orphans) {
      const bestMatch = pages
        .filter((p) => p.id !== orphan.id)
        .map((p) => ({
          ...p,
          relevance: this.calculateRelevance(
            orphan.title || "",
            p.title || p.h1 || "",
          ),
        }))
        .sort((a, b) => b.relevance - a.relevance)
        .at(0);

      if (bestMatch) {
        suggestions.push({
          fromPageId: bestMatch.id,
          fromPageUrl: bestMatch.url,
          toPageId: orphan.id,
          toPageUrl: orphan.url,
          anchorText: this.extractAnchorText(orphan.title || ""),
          reason: "Link orphan page into main navigation",
          topicalRelevance: bestMatch.relevance,
        });
      }
    }

    // Remove duplicates and sort by relevance
    const unique = new Map<string, LinkSuggestion>();
    for (const sug of suggestions) {
      const key = `${sug.fromPageId}→${sug.toPageId}`;
      if (!unique.has(key) || (unique.get(key)?.topicalRelevance || 0) < sug.topicalRelevance) {
        unique.set(key, sug);
      }
    }

    return Array.from(unique.values())
      .sort((a, b) => b.topicalRelevance - a.topicalRelevance)
      .slice(0, 50);
  }

  /**
   * Apply a suggested link by creating a database record.
   */
  async applyLink(
    projectId: string,
    fromPageId: string,
    toPageId: string,
    anchorText: string,
  ) {
    // Both pages must belong to this project — page IDs are user-supplied
    const pageCount = await this.prisma.page.count({
      where: { projectId, id: { in: [fromPageId, toPageId] } },
    });
    if (pageCount !== 2 || fromPageId === toPageId) {
      throw new BadRequestException(
        "Both pages must exist in this project and be different",
      );
    }

    return this.prisma.internalLinkSuggestion.create({
      data: {
        projectId,
        fromPageId,
        toPageId,
        anchorText,
        status: "APPLIED",
      },
    });
  }

  /**
   * Get all internal link suggestions for a project.
   */
  async getSuggestions(projectId: string, status?: string) {
    return this.prisma.internalLinkSuggestion.findMany({
      where: {
        projectId,
        ...(status && status in SuggestionStatus
          ? { status: status as SuggestionStatus }
          : {}),
      },
      include: {
        fromPage: { select: { url: true } },
        toPage: { select: { url: true } },
      },
      orderBy: { createdAt: "desc" },
    });
  }

  private calculateRelevance(title1: string, title2: string): number {
    const tokenize = (t: string) =>
      new Set(t.toLowerCase().split(/\s+/).filter(Boolean));
    const words1 = tokenize(title1);
    const words2 = tokenize(title2);

    // Pages without usable titles can't be scored — don't let two empty
    // titles register as a perfect match.
    if (words1.size === 0 || words2.size === 0) return 0;

    const intersection = new Set([...words1].filter((w) => words2.has(w)));
    const union = new Set([...words1, ...words2]);

    return intersection.size / union.size;
  }

  private extractAnchorText(title: string): string {
    return title
      .split(/[,.|]/)[0]
      .trim()
      .slice(0, 60);
  }
}

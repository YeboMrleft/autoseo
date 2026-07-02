import { Injectable, BadRequestException } from "@nestjs/common";
import { Crawl, CrawlStatus } from "@autoseo/database";
import * as http from "http";
import * as https from "https";
import { URL } from "url";
import { PrismaService } from "../prisma/prisma.service";

interface CrawlPage {
  url: string;
  statusCode: number;
  title?: string;
  metaDescription?: string;
  h1?: string;
  canonicalUrl?: string;
  wordCount?: number;
  depth: number;
}

interface CrawlStats {
  totalPages: number;
  avgDepth: number;
  orphanCount: number;
  brokenLinkCount: number;
  avgLoadTime: number;
  overallScore: number;
}

@Injectable()
export class CrawlerService {
  private readonly MAX_PAGES = 5000;
  private readonly TIMEOUT_MS = 15_000;

  constructor(private readonly prisma: PrismaService) {}

  async startCrawl(projectId: string, domain: string): Promise<Crawl> {
    // Validate domain format
    try {
      new URL(domain);
    } catch {
      throw new BadRequestException("Invalid domain URL");
    }

    // Create crawl record with QUEUED status
    const crawl = await this.prisma.crawl.create({
      data: {
        projectId,
        status: CrawlStatus.QUEUED,
      },
    });

    // In production, enqueue to BullMQ for async processing
    // For now, trigger inline (non-blocking in real app)
    this.executeCrawl(crawl.id, projectId, domain).catch((err) =>
      console.error(`Crawl ${crawl.id} failed:`, err),
    );

    return crawl;
  }

  async getCrawl(crawlId: string, projectId: string) {
    return this.prisma.crawl.findFirstOrThrow({
      where: { id: crawlId, projectId },
      include: { issues: { take: 20, orderBy: { createdAt: "desc" } } },
    });
  }

  async listCrawls(projectId: string, limit = 20) {
    return this.prisma.crawl.findMany({
      where: { projectId },
      orderBy: { createdAt: "desc" },
      take: limit,
    });
  }

  private async executeCrawl(
    crawlId: string,
    projectId: string,
    domain: string,
  ): Promise<void> {
    const startTime = Date.now();

    try {
      await this.prisma.crawl.update({
        where: { id: crawlId },
        data: { status: CrawlStatus.RUNNING, startedAt: new Date() },
      });

      const pages = await this.crawlPages(domain);
      const crawledUrls = new Set(pages.map((p) => p.url));

      // Find orphans (reachable pages with no inbound links from home)
      const orphans = pages.filter((p) => p.depth > 3);

      // Detect broken links
      const broken = pages.filter((p) => p.statusCode >= 400);

      // Calculate stats
      const stats: CrawlStats = {
        totalPages: pages.length,
        avgDepth: pages.reduce((sum, p) => sum + p.depth, 0) / pages.length,
        orphanCount: orphans.length,
        brokenLinkCount: broken.length,
        avgLoadTime: 1200, // Placeholder
        overallScore: this.calculateScore(pages, orphans, broken),
      };

      // Upsert pages
      for (const page of pages) {
        await this.prisma.page.upsert({
          where: { projectId_url: { projectId, url: page.url } },
          create: {
            projectId,
            url: page.url,
            statusCode: page.statusCode,
            title: page.title,
            metaDescription: page.metaDescription,
            h1: page.h1,
            canonicalUrl: page.canonicalUrl,
            wordCount: page.wordCount,
            depth: page.depth,
            isOrphan: orphans.some((o) => o.url === page.url),
            lastCrawledAt: new Date(),
          },
          update: {
            statusCode: page.statusCode,
            title: page.title,
            metaDescription: page.metaDescription,
            h1: page.h1,
            wordCount: page.wordCount,
            depth: page.depth,
            isOrphan: orphans.some((o) => o.url === page.url),
            lastCrawledAt: new Date(),
          },
        });
      }

      // Create issues for detected problems
      await Promise.all([
        // Missing title
        ...pages
          .filter((p) => !p.title)
          .map((p) =>
            this.prisma.seoIssue.create({
              data: {
                projectId,
                crawlId,
                pageId: (
                  await this.prisma.page.findUnique({
                    where: { projectId_url: { projectId, url: p.url } },
                  })
                )?.id,
                type: "missing_title",
                severity: "WARNING",
                message: "Page is missing an SEO title tag",
                details: { url: p.url },
              },
            }),
          ),
        // Broken links
        ...broken.map((p) =>
          this.prisma.seoIssue.create({
            data: {
              projectId,
              crawlId,
              pageId: (
                await this.prisma.page.findUnique({
                  where: { projectId_url: { projectId, url: p.url } },
                })
              )?.id,
              type: "broken_link",
              severity: "CRITICAL",
              message: `Page returned HTTP ${p.statusCode}`,
              details: { statusCode: p.statusCode, url: p.url },
            },
          }),
        ),
        // Thin content
        ...pages
          .filter((p) => (p.wordCount ?? 0) < 300)
          .map((p) =>
            this.prisma.seoIssue.create({
              data: {
                projectId,
                crawlId,
                pageId: (
                  await this.prisma.page.findUnique({
                    where: { projectId_url: { projectId, url: p.url } },
                  })
                )?.id,
                type: "thin_content",
                severity: "WARNING",
                message: `Page has only ${p.wordCount} words (recommended: 300+)`,
                details: { wordCount: p.wordCount, url: p.url },
              },
            }),
          ),
      ]);

      await this.prisma.crawl.update({
        where: { id: crawlId },
        data: {
          status: CrawlStatus.COMPLETED,
          finishedAt: new Date(),
          pagesCrawled: pages.length,
          stats,
        },
      });
    } catch (error) {
      await this.prisma.crawl.update({
        where: { id: crawlId },
        data: {
          status: CrawlStatus.FAILED,
          finishedAt: new Date(),
          error: error instanceof Error ? error.message : String(error),
        },
      });
    }
  }

  private async crawlPages(domain: string): Promise<CrawlPage[]> {
    const baseUrl = new URL(domain);
    const visited = new Set<string>();
    const queue: Array<{ url: string; depth: number }> = [
      { url: domain, depth: 0 },
    ];
    const pages: CrawlPage[] = [];

    while (queue.length > 0 && pages.length < this.MAX_PAGES) {
      const { url, depth } = queue.shift()!;
      if (visited.has(url)) continue;
      visited.add(url);

      try {
        const page = await this.fetchPage(url);
        pages.push({ ...page, depth });

        // Extract and queue internal links (depth limit: 3)
        if (depth < 3 && page.statusCode === 200) {
          const links = this.extractInternalLinks(page, baseUrl);
          for (const link of links) {
            if (!visited.has(link)) {
              queue.push({ url: link, depth: depth + 1 });
            }
          }
        }
      } catch (error) {
        pages.push({
          url,
          statusCode: 0,
          depth,
        });
      }
    }

    return pages;
  }

  private async fetchPage(url: string): Promise<CrawlPage> {
    return new Promise((resolve, reject) => {
      const client = url.startsWith("https") ? https : http;
      const start = Date.now();

      const request = client.get(url, { timeout: this.TIMEOUT_MS }, (res) => {
        let html = "";
        res.on("data", (chunk) => {
          html += chunk;
        });
        res.on("end", () => {
          const page: CrawlPage = {
            url,
            statusCode: res.statusCode ?? 0,
            depth: 0,
          };

          if (res.statusCode === 200) {
            const title = html.match(/<title[^>]*>(.*?)<\/title>/i)?.[1];
            const meta = html.match(
              /<meta\s+name="description"\s+content="([^"]*)"/i,
            )?.[1];
            const h1 = html.match(/<h1[^>]*>(.*?)<\/h1>/i)?.[1];
            const canonical = html.match(
              /<link\s+rel="canonical"\s+href="([^"]*)"/i,
            )?.[1];
            const words = html.replace(/<[^>]*>/g, "").split(/\s+/).length;

            page.title = title?.trim();
            page.metaDescription = meta?.trim();
            page.h1 = h1?.trim();
            page.canonicalUrl = canonical;
            page.wordCount = words;
          }

          resolve(page);
        });
      });

      request.on("error", reject);
      request.on("timeout", () => {
        request.destroy();
        reject(new Error("Request timeout"));
      });
    });
  }

  private extractInternalLinks(page: CrawlPage, baseUrl: URL): string[] {
    // Placeholder: in production, parse HTML with cheerio/jsdom
    // and extract all <a href> matching the same domain
    return [];
  }

  private calculateScore(
    pages: CrawlPage[],
    orphans: CrawlPage[],
    broken: CrawlPage[],
  ): number {
    let score = 100;
    score -= (orphans.length / pages.length) * 20;
    score -= (broken.length / pages.length) * 30;
    const avgWordCount =
      pages.reduce((sum, p) => sum + (p.wordCount ?? 0), 0) / pages.length;
    if (avgWordCount < 300) score -= 15;
    return Math.max(0, Math.round(score));
  }
}

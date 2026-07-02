import { Injectable, BadRequestException } from "@nestjs/common";
import { Crawl, CrawlStatus, IssueSeverity, Prisma } from "@autoseo/database";
import * as http from "http";
import * as https from "https";
import { createHash } from "crypto";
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
  contentHash?: string;
  depth: number;
  links: string[];
  loadTimeMs: number;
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
  private readonly MAX_DEPTH = 3;
  private readonly MAX_REDIRECTS = 5;
  private readonly TIMEOUT_MS = 15_000;

  constructor(private readonly prisma: PrismaService) {}

  async startCrawl(projectId: string, domain: string): Promise<Crawl> {
    let parsed: URL;
    try {
      parsed = new URL(domain);
    } catch {
      throw new BadRequestException("Invalid domain URL");
    }
    if (!["http:", "https:"].includes(parsed.protocol)) {
      throw new BadRequestException("Domain must use http or https");
    }

    const crawl = await this.prisma.crawl.create({
      data: {
        projectId,
        status: CrawlStatus.QUEUED,
      },
    });

    // In production, enqueue to BullMQ for async processing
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
    try {
      await this.prisma.crawl.update({
        where: { id: crawlId },
        data: { status: CrawlStatus.RUNNING, startedAt: new Date() },
      });

      const pages = await this.crawlPages(domain);
      if (pages.length === 0) {
        throw new Error("No pages could be crawled");
      }

      // Orphans: pages that no other crawled page links to (root excluded)
      const rootUrl = this.normalizeUrl(domain);
      const linkedTo = new Set<string>();
      for (const page of pages) {
        for (const link of page.links) {
          linkedTo.add(link);
        }
      }
      const orphanUrls = new Set(
        pages
          .filter((p) => p.url !== rootUrl && !linkedTo.has(p.url))
          .map((p) => p.url),
      );

      const broken = pages.filter((p) => p.statusCode >= 400 || p.statusCode === 0);

      const stats: CrawlStats = {
        totalPages: pages.length,
        avgDepth:
          Math.round(
            (pages.reduce((sum, p) => sum + p.depth, 0) / pages.length) * 100,
          ) / 100,
        orphanCount: orphanUrls.size,
        brokenLinkCount: broken.length,
        avgLoadTime: Math.round(
          pages.reduce((sum, p) => sum + p.loadTimeMs, 0) / pages.length,
        ),
        overallScore: this.calculateScore(pages, orphanUrls.size, broken.length),
      };

      // Upsert pages and build url → pageId map for issue records
      const pageIdByUrl = new Map<string, string>();
      for (const page of pages) {
        const saved = await this.prisma.page.upsert({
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
            contentHash: page.contentHash,
            depth: page.depth,
            isOrphan: orphanUrls.has(page.url),
            lastCrawledAt: new Date(),
          },
          update: {
            statusCode: page.statusCode,
            title: page.title,
            metaDescription: page.metaDescription,
            h1: page.h1,
            canonicalUrl: page.canonicalUrl,
            wordCount: page.wordCount,
            contentHash: page.contentHash,
            depth: page.depth,
            isOrphan: orphanUrls.has(page.url),
            lastCrawledAt: new Date(),
          },
        });
        pageIdByUrl.set(page.url, saved.id);
      }

      // Resolve issues from previous crawls so re-crawls don't duplicate them
      await this.prisma.seoIssue.updateMany({
        where: {
          projectId,
          resolvedAt: null,
          type: {
            in: [
              "missing_title",
              "missing_meta_description",
              "missing_h1",
              "broken_link",
              "thin_content",
              "duplicate_content",
            ],
          },
        },
        data: { resolvedAt: new Date() },
      });

      const issues: Prisma.SeoIssueCreateManyInput[] = [];

      const okPages = pages.filter((p) => p.statusCode === 200);

      for (const p of okPages.filter((p) => !p.title)) {
        issues.push({
          projectId,
          crawlId,
          pageId: pageIdByUrl.get(p.url),
          type: "missing_title",
          severity: "WARNING",
          message: "Page is missing an SEO title tag",
          details: { url: p.url },
        });
      }

      for (const p of okPages.filter((p) => !p.metaDescription)) {
        issues.push({
          projectId,
          crawlId,
          pageId: pageIdByUrl.get(p.url),
          type: "missing_meta_description",
          severity: "INFO",
          message: "Page is missing a meta description",
          details: { url: p.url },
        });
      }

      for (const p of okPages.filter((p) => !p.h1)) {
        issues.push({
          projectId,
          crawlId,
          pageId: pageIdByUrl.get(p.url),
          type: "missing_h1",
          severity: "WARNING",
          message: "Page is missing an H1 heading",
          details: { url: p.url },
        });
      }

      for (const p of broken) {
        issues.push({
          projectId,
          crawlId,
          pageId: pageIdByUrl.get(p.url),
          type: "broken_link",
          severity: "CRITICAL",
          message:
            p.statusCode === 0
              ? "Page could not be fetched"
              : `Page returned HTTP ${p.statusCode}`,
          details: { statusCode: p.statusCode, url: p.url },
        });
      }

      for (const p of okPages.filter((p) => (p.wordCount ?? 0) < 300)) {
        issues.push({
          projectId,
          crawlId,
          pageId: pageIdByUrl.get(p.url),
          type: "thin_content",
          severity: "WARNING",
          message: `Page has only ${p.wordCount ?? 0} words (recommended: 300+)`,
          details: { wordCount: p.wordCount ?? 0, url: p.url },
        });
      }

      // Duplicate content: same contentHash on more than one page
      const byHash = new Map<string, CrawlPage[]>();
      for (const p of okPages) {
        if (!p.contentHash) continue;
        const group = byHash.get(p.contentHash) ?? [];
        group.push(p);
        byHash.set(p.contentHash, group);
      }
      for (const group of byHash.values()) {
        if (group.length < 2) continue;
        for (const p of group) {
          issues.push({
            projectId,
            crawlId,
            pageId: pageIdByUrl.get(p.url),
            type: "duplicate_content",
            severity: "WARNING",
            message: `Page content duplicates ${group.length - 1} other page(s)`,
            details: {
              url: p.url,
              duplicates: group.filter((g) => g.url !== p.url).map((g) => g.url),
            },
          });
        }
      }

      if (issues.length > 0) {
        await this.prisma.seoIssue.createMany({ data: issues });
      }

      await this.prisma.crawl.update({
        where: { id: crawlId },
        data: {
          status: CrawlStatus.COMPLETED,
          finishedAt: new Date(),
          pagesCrawled: pages.length,
          stats: stats as unknown as Record<string, number>,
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
    const startUrl = this.normalizeUrl(domain);
    const visited = new Set<string>();
    const queue: Array<{ url: string; depth: number }> = [
      { url: startUrl, depth: 0 },
    ];
    const pages: CrawlPage[] = [];

    while (queue.length > 0 && pages.length < this.MAX_PAGES) {
      const { url, depth } = queue.shift()!;
      if (visited.has(url)) continue;
      visited.add(url);

      try {
        const page = await this.fetchPage(url, baseUrl);
        pages.push({ ...page, depth });

        if (depth < this.MAX_DEPTH && page.statusCode === 200) {
          for (const link of page.links) {
            if (!visited.has(link)) {
              queue.push({ url: link, depth: depth + 1 });
            }
          }
        }
      } catch {
        pages.push({
          url,
          statusCode: 0,
          depth,
          links: [],
          loadTimeMs: 0,
        });
      }
    }

    return pages;
  }

  private fetchPage(
    url: string,
    baseUrl: URL,
    redirectsLeft = this.MAX_REDIRECTS,
  ): Promise<Omit<CrawlPage, "depth">> {
    return new Promise((resolve, reject) => {
      const client = url.startsWith("https") ? https : http;
      const start = Date.now();

      const request = client.get(
        url,
        {
          timeout: this.TIMEOUT_MS,
          headers: { "User-Agent": "AutoSEO-Crawler/1.0" },
        },
        (res) => {
          const status = res.statusCode ?? 0;

          // Follow same-site redirects
          if (
            status >= 301 &&
            status <= 308 &&
            res.headers.location &&
            redirectsLeft > 0
          ) {
            res.resume();
            let target: string;
            try {
              target = new URL(res.headers.location, url).toString();
            } catch {
              resolve({ url, statusCode: status, links: [], loadTimeMs: Date.now() - start });
              return;
            }
            this.fetchPage(target, baseUrl, redirectsLeft - 1)
              .then((page) => resolve({ ...page, url }))
              .catch(reject);
            return;
          }

          let html = "";
          res.on("data", (chunk) => {
            // Cap body at 2MB to avoid runaway memory on huge pages
            if (html.length < 2 * 1024 * 1024) html += chunk;
          });
          res.on("end", () => {
            const page: Omit<CrawlPage, "depth"> = {
              url,
              statusCode: status,
              links: [],
              loadTimeMs: Date.now() - start,
            };

            if (status === 200 && html) {
              const title = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1];
              const meta =
                html.match(
                  /<meta[^>]+name=["']description["'][^>]*content=["']([^"']*)["']/i,
                )?.[1] ??
                html.match(
                  /<meta[^>]+content=["']([^"']*)["'][^>]*name=["']description["']/i,
                )?.[1];
              const h1 = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1];
              const canonical =
                html.match(
                  /<link[^>]+rel=["']canonical["'][^>]*href=["']([^"']*)["']/i,
                )?.[1] ??
                html.match(
                  /<link[^>]+href=["']([^"']*)["'][^>]*rel=["']canonical["']/i,
                )?.[1];

              const visibleText = html
                .replace(/<script[\s\S]*?<\/script>/gi, " ")
                .replace(/<style[\s\S]*?<\/style>/gi, " ")
                .replace(/<[^>]*>/g, " ");
              const words = visibleText.split(/\s+/).filter(Boolean);

              page.title = this.stripTags(title);
              page.metaDescription = meta?.trim() || undefined;
              page.h1 = this.stripTags(h1);
              page.canonicalUrl = canonical?.trim() || undefined;
              page.wordCount = words.length;
              page.contentHash = createHash("sha256")
                .update(words.join(" "))
                .digest("hex")
                .slice(0, 32);
              page.links = this.extractInternalLinks(html, url, baseUrl);
            }

            resolve(page);
          });
        },
      );

      request.on("error", reject);
      request.on("timeout", () => {
        request.destroy();
        reject(new Error("Request timeout"));
      });
    });
  }

  /**
   * Extract same-origin <a href> links, resolved against the page URL and
   * normalized (no hash, no trailing slash). Skips mailto/tel/javascript
   * and non-HTML assets.
   */
  private extractInternalLinks(
    html: string,
    pageUrl: string,
    baseUrl: URL,
  ): string[] {
    const links = new Set<string>();
    const hrefRegex = /<a\s[^>]*href=["']([^"'#]+)["']/gi;
    const skipExtensions =
      /\.(jpg|jpeg|png|gif|svg|webp|ico|css|js|json|xml|pdf|zip|gz|mp4|mp3|woff2?|ttf|eot)(\?|$)/i;

    let match: RegExpExecArray | null;
    while ((match = hrefRegex.exec(html)) !== null) {
      const href = match[1].trim();
      if (/^(mailto:|tel:|javascript:|data:)/i.test(href)) continue;

      let resolved: URL;
      try {
        resolved = new URL(href, pageUrl);
      } catch {
        continue;
      }

      if (resolved.origin !== baseUrl.origin) continue;
      if (skipExtensions.test(resolved.pathname)) continue;

      links.add(this.normalizeUrl(resolved.toString()));
    }

    return Array.from(links);
  }

  private normalizeUrl(url: string): string {
    const u = new URL(url);
    u.hash = "";
    let normalized = u.toString();
    if (normalized.endsWith("/") && u.pathname !== "/") {
      normalized = normalized.slice(0, -1);
    }
    return normalized;
  }

  private stripTags(value?: string): string | undefined {
    const cleaned = value?.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
    return cleaned || undefined;
  }

  private calculateScore(
    pages: CrawlPage[],
    orphanCount: number,
    brokenCount: number,
  ): number {
    let score = 100;
    score -= (orphanCount / pages.length) * 20;
    score -= (brokenCount / pages.length) * 30;
    const avgWordCount =
      pages.reduce((sum, p) => sum + (p.wordCount ?? 0), 0) / pages.length;
    if (avgWordCount < 300) score -= 15;
    const missingTitles = pages.filter(
      (p) => p.statusCode === 200 && !p.title,
    ).length;
    score -= (missingTitles / pages.length) * 15;
    return Math.max(0, Math.round(score));
  }
}

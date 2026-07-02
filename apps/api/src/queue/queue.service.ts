import { Injectable } from "@nestjs/common";
import { InjectQueue } from "@nestjs/bull";
import { Cron, CronExpression } from "@nestjs/schedule";
import { Queue } from "bull";
import { PrismaService } from "../prisma/prisma.service";

@Injectable()
export class QueueService {
  constructor(
    @InjectQueue("crawl") private readonly crawlQueue: Queue,
    @InjectQueue("audit") private readonly auditQueue: Queue,
    @InjectQueue("ai-writer") private readonly writerQueue: Queue,
    @InjectQueue("rank-check") private readonly rankQueue: Queue,
    private readonly prisma: PrismaService,
  ) {}

  // Enqueue jobs programmatically
  async enqueueCrawl(projectId: string, domain: string, crawlId: string) {
    await this.crawlQueue.add(
      { projectId, domain, crawlId },
      { attempts: 3, backoff: { type: "exponential", delay: 2000 } },
    );
  }

  async enqueueAudit(projectId: string, crawlId: string) {
    await this.auditQueue.add(
      { projectId, crawlId },
      { attempts: 2, backoff: { type: "exponential", delay: 2000 } },
    );
  }

  async enqueueArticleGeneration(articleId: string) {
    await this.writerQueue.add(
      { articleId },
      { attempts: 2, backoff: { type: "exponential", delay: 2000 } },
    );
  }

  async enqueueRankCheck(projectId: string) {
    await this.rankQueue.add(
      { projectId },
      { attempts: 2, backoff: { type: "exponential", delay: 2000 } },
    );
  }

  // Scheduled tasks (runs in the background automatically)

  /**
   * Daily crawl for all active projects
   */
  @Cron(CronExpression.EVERY_DAY_AT_MIDNIGHT)
  async dailyCrawl() {
    const projects = await this.prisma.project.findMany({
      select: { id: true, domain: true },
    });

    for (const project of projects) {
      console.log(`[Cron] Enqueueing daily crawl for project ${project.id}`);
      const crawl = await this.prisma.crawl.create({
        data: { projectId: project.id, status: "QUEUED" },
      });
      await this.enqueueCrawl(project.id, project.domain, crawl.id);
    }
  }

  /**
   * Weekly SEO audit
   */
  @Cron(CronExpression.EVERY_WEEK_ON_MONDAY_AT_MIDNIGHT)
  async weeklyAudit() {
    const crawls = await this.prisma.crawl.findMany({
      where: { status: "COMPLETED" },
      orderBy: { finishedAt: "desc" },
      distinct: ["projectId"],
      select: { id: true, projectId: true },
      take: 100,
    });

    for (const crawl of crawls) {
      console.log(`[Cron] Enqueueing weekly audit for project ${crawl.projectId}`);
      await this.enqueueAudit(crawl.projectId, crawl.id);
    }
  }

  /**
   * Daily rank checks for all tracked keywords
   */
  @Cron(CronExpression.EVERY_DAY_AT_1AM)
  async dailyRankChecks() {
    const projectsWithTrackedKeywords = await this.prisma.keyword.findMany({
      where: { isTracked: true },
      select: { projectId: true },
      distinct: ["projectId"],
      take: 100,
    });

    for (const { projectId } of projectsWithTrackedKeywords) {
      console.log(`[Cron] Enqueueing rank check for project ${projectId}`);
      await this.enqueueRankCheck(projectId);
    }
  }

  /**
   * Weekly content strategy refresh (every Friday at 9am)
   */
  @Cron("0 9 * * 5")
  async weeklyContentStrategy() {
    console.log("[Cron] Running weekly content strategy refresh");
    // This would trigger the content strategist for all active projects
    // Placeholder for now — integrate with ContentStrategistService
  }
}

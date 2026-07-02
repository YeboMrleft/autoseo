import { Injectable } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";

export interface NotificationPayload {
  type: "crawl_complete" | "issue_found" | "article_published" | "rank_change";
  projectId: string;
  title: string;
  message: string;
  data?: Record<string, unknown>;
}

@Injectable()
export class NotificationsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Send notification to Slack webhook (if configured).
   */
  async notifySlack(payload: NotificationPayload): Promise<void> {
    const project = await this.prisma.project.findUnique({
      where: { id: payload.projectId },
    });

    if (!project) return;

    const slackIntegration = await this.prisma.integration.findUnique({
      where: {
        projectId_type: {
          projectId: payload.projectId,
          type: "SLACK",
        },
      },
    });

    if (!slackIntegration) return;

    const webhookUrl = (slackIntegration.config as any).webhookUrl;
    if (!webhookUrl) return;

    // In production, make actual HTTP POST to Slack:
    // const message = {
    //   text: payload.title,
    //   blocks: [
    //     { type: "section", text: { type: "mrkdwn", text: payload.message } },
    //   ],
    // };
    // await fetch(webhookUrl, { method: "POST", body: JSON.stringify(message) });

    console.log(`[Slack] ${payload.title}: ${payload.message}`);
  }

  /**
   * Send notification to Discord webhook (if configured).
   */
  async notifyDiscord(payload: NotificationPayload): Promise<void> {
    const discordIntegration = await this.prisma.integration.findUnique({
      where: {
        projectId_type: {
          projectId: payload.projectId,
          type: "DISCORD",
        },
      },
    });

    if (!discordIntegration) return;

    const webhookUrl = (discordIntegration.config as any).webhookUrl;
    if (!webhookUrl) return;

    // In production, make actual HTTP POST to Discord:
    // const embed = {
    //   title: payload.title,
    //   description: payload.message,
    //   color: 3447003,
    // };
    // await fetch(webhookUrl, {
    //   method: "POST",
    //   body: JSON.stringify({ embeds: [embed] }),
    // });

    console.log(`[Discord] ${payload.title}: ${payload.message}`);
  }

  /**
   * Connect Slack webhook.
   */
  async connectSlack(projectId: string, webhookUrl: string) {
    return this.prisma.integration.upsert({
      where: {
        projectId_type: { projectId, type: "SLACK" },
      },
      create: {
        projectId,
        type: "SLACK",
        status: "connected",
        config: { webhookUrl },
      },
      update: { config: { webhookUrl } },
    });
  }

  /**
   * Connect Discord webhook.
   */
  async connectDiscord(projectId: string, webhookUrl: string) {
    return this.prisma.integration.upsert({
      where: {
        projectId_type: { projectId, type: "DISCORD" },
      },
      create: {
        projectId,
        type: "DISCORD",
        status: "connected",
        config: { webhookUrl },
      },
      update: { config: { webhookUrl } },
    });
  }
}

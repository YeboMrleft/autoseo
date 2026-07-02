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

    try {
      const res = await fetch(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: payload.title,
          blocks: [
            {
              type: "section",
              text: {
                type: "mrkdwn",
                text: `*${payload.title}*\n${payload.message}`,
              },
            },
          ],
        }),
      });
      if (!res.ok) {
        console.error(`[Slack] Webhook returned HTTP ${res.status}`);
      }
    } catch (error) {
      // Notifications must never break the workflow that triggered them
      console.error("[Slack] Failed to deliver notification:", error);
    }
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

    try {
      const res = await fetch(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          embeds: [
            {
              title: payload.title,
              description: payload.message,
              color: 3447003,
            },
          ],
        }),
      });
      if (!res.ok) {
        console.error(`[Discord] Webhook returned HTTP ${res.status}`);
      }
    } catch (error) {
      console.error("[Discord] Failed to deliver notification:", error);
    }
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

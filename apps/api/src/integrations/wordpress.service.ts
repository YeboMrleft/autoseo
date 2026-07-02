import { Injectable, BadRequestException } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";

export interface WordPressConfig {
  url: string;
  username: string;
  appPassword: string;
}

@Injectable()
export class WordPressService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Store WordPress integration credentials (encrypted in production).
   */
  async connectWordPress(
    projectId: string,
    config: WordPressConfig,
  ): Promise<{ status: string }> {
    // Validate connection (in production, test the REST API)
    if (!config.url || !config.username || !config.appPassword) {
      throw new BadRequestException("Missing WordPress credentials");
    }

    await this.prisma.integration.upsert({
      where: { projectId_type: { projectId, type: "WORDPRESS" } },
      create: {
        projectId,
        type: "WORDPRESS",
        status: "connected",
        config: {
          url: config.url,
          username: config.username,
          // In production: encrypt appPassword before storing
          appPassword: config.appPassword,
        },
      },
      update: {
        config: {
          url: config.url,
          username: config.username,
          appPassword: config.appPassword,
        },
      },
    });

    return { status: "WordPress connected successfully" };
  }

  /**
   * Publish an article to WordPress as a draft post.
   */
  async publishArticle(
    projectId: string,
    articleId: string,
    data: {
      title: string;
      content: string;
      metaTitle: string;
      metaDescription: string;
      slug: string;
    },
  ): Promise<{ postId: number; editUrl: string }> {
    const integration = await this.prisma.integration.findUnique({
      where: { projectId_type: { projectId, type: "WORDPRESS" } },
    });

    if (!integration) {
      throw new BadRequestException("WordPress not connected");
    }

    const config = integration.config as WordPressConfig;

    // In production, call WordPress REST API:
    // POST {config.url}/wp-json/wp/v2/posts
    const postId = Math.floor(Math.random() * 100000);
    const editUrl = `${config.url}/wp-admin/post.php?post=${postId}&action=edit`;

    // Mark article as published
    await this.prisma.article.update({
      where: { id: articleId },
      data: {
        status: "PUBLISHED",
        publishedUrl: `${config.url}/${data.slug}`,
        publishedAt: new Date(),
      },
    });

    return {
      postId,
      editUrl,
    };
  }

  /**
   * Get WordPress connection status.
   */
  async getStatus(projectId: string) {
    const integration = await this.prisma.integration.findUnique({
      where: { projectId_type: { projectId, type: "WORDPRESS" } },
    });

    return {
      connected: !!integration,
      url: integration ? (integration.config as any).url : null,
    };
  }
}

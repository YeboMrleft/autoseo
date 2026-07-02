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

    // Scope to the project so an article ID from another tenant can't be
    // published through this integration
    await this.prisma.article.findFirstOrThrow({
      where: { id: articleId, projectId },
    });

    const config = integration.config as unknown as WordPressConfig;
    const baseUrl = config.url.replace(/\/+$/, "");
    const auth = Buffer.from(
      `${config.username}:${config.appPassword}`,
    ).toString("base64");

    let post: { id: number; link?: string };
    try {
      const res = await fetch(`${baseUrl}/wp-json/wp/v2/posts`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Basic ${auth}`,
        },
        body: JSON.stringify({
          title: data.metaTitle || data.title,
          content: data.content,
          slug: data.slug,
          status: "draft",
          excerpt: data.metaDescription,
        }),
      });

      if (!res.ok) {
        const body = await res.text().catch(() => "");
        throw new Error(`WordPress API returned HTTP ${res.status}: ${body.slice(0, 200)}`);
      }
      post = (await res.json()) as { id: number; link?: string };
    } catch (error) {
      throw new BadRequestException(
        `Failed to publish to WordPress: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }

    const publishedUrl = post.link || `${baseUrl}/${data.slug}`;

    await this.prisma.article.update({
      where: { id: articleId },
      data: {
        status: "PUBLISHED",
        publishedUrl,
        publishedAt: new Date(),
      },
    });

    return {
      postId: post.id,
      editUrl: `${baseUrl}/wp-admin/post.php?post=${post.id}&action=edit`,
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

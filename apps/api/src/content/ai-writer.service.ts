import { Injectable } from "@nestjs/common";
import { Anthropic } from "@anthropic-ai/sdk";
import { PrismaService } from "../prisma/prisma.service";
import { ArticleStatus, Prisma } from "@autoseo/database";

export interface GeneratedArticle {
  title: string;
  content: string;
  metaTitle: string;
  metaDescription: string;
  slug: string;
  schemaMarkup: Record<string, unknown>;
}

@Injectable()
export class AiWriterService {
  private readonly anthropic: Anthropic;

  constructor(private readonly prisma: PrismaService) {
    this.anthropic = new Anthropic({
      apiKey: process.env.ANTHROPIC_API_KEY,
    });
  }

  /**
   * Generate a complete, EEAT-optimized article from a brief.
   * Calls Claude API to produce SEO-rich content.
   */
  async generateArticle(articleId: string): Promise<GeneratedArticle | null> {
    const article = await this.prisma.article.findUnique({
      where: { id: articleId },
      include: { keyword: true },
    });

    if (!article || !article.brief) return null;

    const brief = article.brief as Record<string, unknown>;
    const prompt = this.buildPrompt(article.title, brief);

    try {
      const response = await this.anthropic.messages.create({
        model: "claude-opus-4-1",
        max_tokens: 4096,
        messages: [
          {
            role: "user",
            content: prompt,
          },
        ],
      });

      const textContent = response.content.find((block) => block.type === "text");
      if (!textContent || textContent.type !== "text") return null;

      const generated = this.parseResponse(textContent.text);

      // Save generated content to article
      await this.prisma.article.update({
        where: { id: articleId },
        data: {
          status: ArticleStatus.DRAFT_READY,
          content: generated.content,
          metaTitle: generated.metaTitle,
          metaDescription: generated.metaDescription,
          schemaMarkup: generated.schemaMarkup as Prisma.InputJsonValue,
        },
      });

      return generated;
    } catch (error) {
      console.error(`Failed to generate article ${articleId}:`, error);
      return null;
    }
  }

  private buildPrompt(
    title: string,
    brief: Record<string, unknown>,
  ): string {
    const outline = brief.outline as string;
    const keywords = (brief.targetKeywords as string[]) || [title];
    const minWords = (brief.minWords as number) || 1500;

    return `
You are an expert SEO content writer with deep expertise in E-E-A-T (Experience, Expertise, Authoritativeness, Trustworthiness).

Write a comprehensive, SEO-optimized article with the following requirements:

**Title:** ${title}

**Outline to follow:**
${outline}

**Target Keywords (naturally incorporate):**
${keywords.join(", ")}

**Requirements:**
1. Minimum ${minWords} words
2. Use H2 and H3 headers following the outline
3. Include practical examples and actionable advice
4. Demonstrate E-E-A-T throughout (cite sources where relevant)
5. Natural keyword incorporation (2-3% density)
6. Include a FAQ section with 4-5 questions and answers
7. Add a strong call-to-action at the end
8. Use lists and tables where appropriate for readability

**Output Format:**
Return the article in this exact JSON structure:
{
  "content": "full markdown article here",
  "metaTitle": "SEO-optimized title (60 chars max)",
  "metaDescription": "Compelling meta description (160 chars max)",
  "faqSchema": [{"question": "...", "answer": "..."}]
}

Generate the article now:
    `.trim();
  }

  private parseResponse(text: string): GeneratedArticle {
    try {
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (!jsonMatch) throw new Error("No JSON found in response");

      const parsed = JSON.parse(jsonMatch[0]);
      const slug = this.slugify(parsed.metaTitle);

      return {
        title: parsed.metaTitle || "Untitled",
        content: parsed.content || "",
        metaTitle: parsed.metaTitle || "",
        metaDescription: parsed.metaDescription || "",
        slug,
        schemaMarkup: this.generateFaqSchema(parsed.faqSchema || []),
      };
    } catch (error) {
      console.error("Failed to parse AI response:", error);
      return {
        title: "Article",
        content: text,
        metaTitle: "Article",
        metaDescription: "Generated article",
        slug: "article",
        schemaMarkup: {},
      };
    }
  }

  private generateFaqSchema(faqs: any[]): Record<string, unknown> {
    return {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: faqs.map((faq) => ({
        "@type": "Question",
        name: faq.question,
        acceptedAnswer: {
          "@type": "Answer",
          text: faq.answer,
        },
      })),
    };
  }

  private slugify(text: string): string {
    return text
      .toLowerCase()
      .replace(/[^\w\s-]/g, "")
      .replace(/\s+/g, "-")
      .replace(/-+/g, "-")
      .replace(/(^-|-$)/g, "")
      .slice(0, 50);
  }
}

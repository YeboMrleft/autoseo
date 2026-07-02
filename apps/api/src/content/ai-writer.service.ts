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

type AiProvider = "anthropic" | "openai";

@Injectable()
export class AiWriterService {
  private readonly provider: AiProvider;
  private readonly anthropic?: Anthropic;

  constructor(private readonly prisma: PrismaService) {
    // AI_PROVIDER wins if set; otherwise use whichever key is configured
    // (Anthropic preferred when both are present).
    const configured = process.env.AI_PROVIDER?.toLowerCase();
    if (configured === "openai" || configured === "anthropic") {
      this.provider = configured;
    } else {
      this.provider = process.env.ANTHROPIC_API_KEY
        ? "anthropic"
        : "openai";
    }

    if (this.provider === "anthropic") {
      this.anthropic = new Anthropic({
        apiKey: process.env.ANTHROPIC_API_KEY,
      });
    }
  }

  /**
   * Generate a complete, EEAT-optimized article from a brief.
   * Calls the configured AI provider (Anthropic Claude or OpenAI).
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
      const text =
        this.provider === "openai"
          ? await this.completeWithOpenAI(prompt)
          : await this.completeWithAnthropic(prompt);

      if (!text) return null;

      let generated = this.parseResponse(text);

      // Models routinely undershoot word targets; run one expansion pass
      // when the draft comes back clearly under the brief's minimum.
      const minWords = (brief.minWords as number) || 1500;
      const wordCount = generated.content.split(/\s+/).filter(Boolean).length;
      if (wordCount > 0 && wordCount < minWords * 0.85) {
        const expanded = await this.expandArticle(generated, minWords);
        if (expanded) generated = expanded;
      }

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

  private async completeWithAnthropic(prompt: string): Promise<string | null> {
    if (!this.anthropic) return null;
    const response = await this.anthropic.messages.create({
      model: process.env.ANTHROPIC_MODEL || "claude-sonnet-5",
      max_tokens: 8192,
      messages: [{ role: "user", content: prompt }],
    });

    const textContent = response.content.find((block) => block.type === "text");
    return textContent && textContent.type === "text" ? textContent.text : null;
  }

  private async completeWithOpenAI(prompt: string): Promise<string | null> {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      throw new Error("OPENAI_API_KEY is not configured");
    }

    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || "gpt-4o",
        max_tokens: 8192,
        response_format: { type: "json_object" },
        messages: [{ role: "user", content: prompt }],
      }),
    });

    if (!res.ok) {
      const body = await res.text().catch(() => "");
      throw new Error(`OpenAI API returned HTTP ${res.status}: ${body.slice(0, 300)}`);
    }

    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    return data.choices?.[0]?.message?.content ?? null;
  }

  /**
   * Ask the provider to expand a too-short draft to the target length,
   * keeping structure and metadata. Returns null on failure so the caller
   * falls back to the original draft.
   */
  private async expandArticle(
    draft: GeneratedArticle,
    minWords: number,
  ): Promise<GeneratedArticle | null> {
    const prompt = `
The following article draft is too short. Expand it to at least ${minWords} words while keeping the same structure, headings, tone and topic. Deepen each section with practical examples, specifics, and actionable detail — do not pad with fluff or repeat sentences.

Current draft (markdown):
${draft.content}

Return ONLY a JSON object in this exact structure (no other text):
{
  "content": "full expanded markdown article here",
  "metaTitle": ${JSON.stringify(draft.metaTitle)},
  "metaDescription": ${JSON.stringify(draft.metaDescription)},
  "faqSchema": []
}
    `.trim();

    try {
      const text =
        this.provider === "openai"
          ? await this.completeWithOpenAI(prompt)
          : await this.completeWithAnthropic(prompt);
      if (!text) return null;

      const expanded = this.parseResponse(text);
      const grew =
        expanded.content.split(/\s+/).filter(Boolean).length >
        draft.content.split(/\s+/).filter(Boolean).length;
      if (!grew) return null;

      // Keep the original metadata/schema; only the body was expanded
      return {
        ...draft,
        content: expanded.content,
      };
    } catch (error) {
      console.error("Expansion pass failed:", error);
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
Return ONLY a JSON object in this exact structure (no other text):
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

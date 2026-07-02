import { BullModule } from "@nestjs/bull";
import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { APP_GUARD } from "@nestjs/core";
import { ThrottlerGuard, ThrottlerModule } from "@nestjs/throttler";
import { validateEnv } from "./config/env.validation";
import { PrismaModule } from "./prisma/prisma.module";
import { AuthModule } from "./auth/auth.module";
import { OrganizationsModule } from "./organizations/organizations.module";
import { ProjectsModule } from "./projects/projects.module";
import { CrawlerModule } from "./crawler/crawler.module";
import { SeoAuditModule } from "./seo-audit/seo-audit.module";
import { KeywordsModule } from "./keywords/keywords.module";
import { ContentModule } from "./content/content.module";
import { RankingsModule } from "./rankings/rankings.module";
import { QueueModule } from "./queue/queue.module";
import { CompetitorsModule } from "./competitors/competitors.module";
import { InternalLinksModule } from "./internal-links/internal-links.module";
import { IntegrationsModule } from "./integrations/integrations.module";
import { ReportsModule } from "./reports/reports.module";
import { AnalyticsModule } from "./analytics/analytics.module";

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }),
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 120 }]),
    BullModule.forRoot({
      redis: {
        host: process.env.REDIS_HOST || "localhost",
        port: parseInt(process.env.REDIS_PORT || "6379"),
      },
    }),
    PrismaModule,
    AuthModule,
    OrganizationsModule,
    ProjectsModule,
    CrawlerModule,
    SeoAuditModule,
    KeywordsModule,
    ContentModule,
    RankingsModule,
    QueueModule,
    CompetitorsModule,
    InternalLinksModule,
    IntegrationsModule,
    ReportsModule,
    AnalyticsModule,
  ],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}

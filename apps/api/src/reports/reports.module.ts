import { Module } from "@nestjs/common";
import { SeoAuditModule } from "../seo-audit/seo-audit.module";
import { ReportsService } from "./reports.service";
import { ReportsController } from "./reports.controller";

@Module({
  imports: [SeoAuditModule],
  controllers: [ReportsController],
  providers: [ReportsService],
  exports: [ReportsService],
})
export class ReportsModule {}

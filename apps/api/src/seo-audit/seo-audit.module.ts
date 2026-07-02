import { Module } from "@nestjs/common";
import { SeoAuditService } from "./seo-audit.service";
import { SeoAuditController } from "./seo-audit.controller";

@Module({
  controllers: [SeoAuditController],
  providers: [SeoAuditService],
  exports: [SeoAuditService],
})
export class SeoAuditModule {}

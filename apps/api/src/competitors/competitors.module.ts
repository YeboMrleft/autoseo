import { Module } from "@nestjs/common";
import { CompetitorIntelligenceService } from "./competitor-intelligence.service";
import { CompetitorsController } from "./competitors.controller";

@Module({
  controllers: [CompetitorsController],
  providers: [CompetitorIntelligenceService],
  exports: [CompetitorIntelligenceService],
})
export class CompetitorsModule {}

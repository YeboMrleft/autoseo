import { Module } from "@nestjs/common";
import { RankTrackerService } from "./rank-tracker.service";
import { RankingsController } from "./rankings.controller";

@Module({
  controllers: [RankingsController],
  providers: [RankTrackerService],
  exports: [RankTrackerService],
})
export class RankingsModule {}

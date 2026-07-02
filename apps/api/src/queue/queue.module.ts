import { Module } from "@nestjs/common";
import { BullModule } from "@nestjs/bull";
import { ScheduleModule } from "@nestjs/schedule";
import { QueueService } from "./queue.service";

@Module({
  imports: [
    ScheduleModule.forRoot(),
    BullModule.registerQueue(
      { name: "crawl" },
      { name: "audit" },
      { name: "ai-writer" },
      { name: "rank-check" },
    ),
  ],
  providers: [QueueService],
  exports: [QueueService],
})
export class QueueModule {}

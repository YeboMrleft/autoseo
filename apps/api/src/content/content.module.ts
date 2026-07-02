import { Module } from "@nestjs/common";
import { ContentStrategistService } from "./content-strategist.service";
import { AiWriterService } from "./ai-writer.service";
import { ContentController } from "./content.controller";

@Module({
  controllers: [ContentController],
  providers: [ContentStrategistService, AiWriterService],
  exports: [ContentStrategistService, AiWriterService],
})
export class ContentModule {}

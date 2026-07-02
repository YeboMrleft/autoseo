import { Module } from "@nestjs/common";
import { InternalLinksService } from "./internal-links.service";
import { InternalLinksController } from "./internal-links.controller";

@Module({
  controllers: [InternalLinksController],
  providers: [InternalLinksService],
  exports: [InternalLinksService],
})
export class InternalLinksModule {}

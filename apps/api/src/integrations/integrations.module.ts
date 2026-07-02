import { Module } from "@nestjs/common";
import { IntegrationsController } from "./integrations.controller";
import { WordPressService } from "./wordpress.service";
import { NotificationsService } from "./notifications.service";

@Module({
  controllers: [IntegrationsController],
  providers: [WordPressService, NotificationsService],
  exports: [WordPressService, NotificationsService],
})
export class IntegrationsModule {}

import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { OrgRole } from "@autoseo/database";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { OrgRolesGuard, RequireOrgRole } from "../auth/guards/org-roles.guard";
import { InternalLinksService } from "./internal-links.service";
import { ApplyLinkDto } from "./dto/apply-link.dto";

@ApiTags("internal-links")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, OrgRolesGuard)
@Controller("projects/:projectId/internal-links")
export class InternalLinksController {
  constructor(private readonly links: InternalLinksService) {}

  @Post("suggest")
  @RequireOrgRole(OrgRole.OWNER, OrgRole.ADMIN, OrgRole.MEMBER)
  @ApiOperation({ summary: "Generate internal link suggestions" })
  async suggest(@Param("projectId") projectId: string) {
    const suggestions = await this.links.suggestLinks(projectId);
    return {
      count: suggestions.length,
      suggestions: suggestions.slice(0, 20),
    };
  }

  @Get()
  @RequireOrgRole(OrgRole.OWNER, OrgRole.ADMIN, OrgRole.MEMBER, OrgRole.VIEWER)
  @ApiOperation({ summary: "List internal link suggestions" })
  async list(
    @Param("projectId") projectId: string,
    @Query("status") status?: string,
  ) {
    return this.links.getSuggestions(projectId, status);
  }

  @Patch(":suggestionId/apply")
  @RequireOrgRole(OrgRole.OWNER, OrgRole.ADMIN, OrgRole.MEMBER)
  @ApiOperation({ summary: "Apply an internal link suggestion" })
  async apply(
    @Param("projectId") projectId: string,
    @Body() dto: ApplyLinkDto,
  ) {
    return this.links.applyLink(
      projectId,
      dto.fromPageId,
      dto.toPageId,
      dto.anchorText,
    );
  }
}

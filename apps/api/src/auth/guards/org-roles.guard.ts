import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  SetMetadata,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { OrgRole } from "@autoseo/database";
import { PrismaService } from "../../prisma/prisma.service";

export const ORG_ROLES_KEY = "org_roles";

/**
 * Restricts a route to members of the organization holding one of the given
 * roles. The organization is identified by the `:orgId` route param, or — for
 * project-scoped routes — resolved through the `:projectId` param.
 * Must run after JwtAuthGuard so `request.user` is populated.
 */
export const RequireOrgRole = (...roles: OrgRole[]) =>
  SetMetadata(ORG_ROLES_KEY, roles);

@Injectable()
export class OrgRolesGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const roles = this.reflector.getAllAndOverride<OrgRole[] | undefined>(
      ORG_ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (!roles || roles.length === 0) return true;

    const request = context.switchToHttp().getRequest();
    const userId: string | undefined = request.user?.id;
    let orgId: string | undefined = request.params?.orgId;

    // Project-scoped routes carry :projectId instead of :orgId — resolve
    // the owning organization so membership can be checked.
    if (!orgId && request.params?.projectId) {
      const project = await this.prisma.project.findUnique({
        where: { id: request.params.projectId },
        select: { organizationId: true },
      });
      if (!project) throw new ForbiddenException();
      orgId = project.organizationId;
    }

    if (!userId || !orgId) throw new ForbiddenException();

    const membership = await this.prisma.membership.findUnique({
      where: { userId_organizationId: { userId, organizationId: orgId } },
    });
    if (!membership || !roles.includes(membership.role)) {
      throw new ForbiddenException("Insufficient organization role");
    }
    request.membership = membership;
    return true;
  }
}

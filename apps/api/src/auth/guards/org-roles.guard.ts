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
 * Restricts a route to members of the organization (identified by the
 * `:orgId` route param) holding one of the given roles.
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
    const orgId: string | undefined = request.params?.orgId;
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

import { Injectable, NotFoundException } from "@nestjs/common";
import { OrgRole } from "@autoseo/database";
import { PrismaService } from "../prisma/prisma.service";
import { CreateOrganizationDto } from "./dto/create-organization.dto";

@Injectable()
export class OrganizationsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(userId: string, dto: CreateOrganizationDto) {
    const slug = await this.uniqueSlug(dto.name);
    return this.prisma.organization.create({
      data: {
        name: dto.name,
        slug,
        memberships: { create: { userId, role: OrgRole.OWNER } },
      },
    });
  }

  listForUser(userId: string) {
    return this.prisma.organization.findMany({
      where: { memberships: { some: { userId } } },
      include: { _count: { select: { projects: true, memberships: true } } },
      orderBy: { createdAt: "asc" },
    });
  }

  async getById(orgId: string) {
    const org = await this.prisma.organization.findUnique({
      where: { id: orgId },
      include: {
        memberships: {
          include: { user: { select: { id: true, email: true, name: true } } },
        },
        _count: { select: { projects: true } },
      },
    });
    if (!org) throw new NotFoundException("Organization not found");
    return org;
  }

  private async uniqueSlug(name: string): Promise<string> {
    const base =
      name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "")
        .slice(0, 40) || "org";
    let slug = base;
    for (let i = 2; ; i++) {
      const clash = await this.prisma.organization.findUnique({ where: { slug } });
      if (!clash) return slug;
      slug = `${base}-${i}`;
    }
  }
}

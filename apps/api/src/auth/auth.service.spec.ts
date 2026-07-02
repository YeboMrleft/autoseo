import { ConflictException, UnauthorizedException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { JwtService } from "@nestjs/jwt";
import { Test } from "@nestjs/testing";
import * as bcrypt from "bcryptjs";
import { PrismaService } from "../prisma/prisma.service";
import { AuthService } from "./auth.service";

describe("AuthService", () => {
  let service: AuthService;
  let prisma: {
    user: { findUnique: jest.Mock; create: jest.Mock };
    refreshToken: {
      create: jest.Mock;
      findUnique: jest.Mock;
      update: jest.Mock;
      updateMany: jest.Mock;
    };
  };

  beforeEach(async () => {
    prisma = {
      user: { findUnique: jest.fn(), create: jest.fn() },
      refreshToken: {
        create: jest.fn(),
        findUnique: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
      },
    };

    const moduleRef = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: prisma },
        {
          provide: JwtService,
          useValue: { signAsync: jest.fn().mockResolvedValue("access.jwt") },
        },
        { provide: ConfigService, useValue: { get: jest.fn() } },
      ],
    }).compile();

    service = moduleRef.get(AuthService);
  });

  it("registers a new user and returns a token pair", async () => {
    prisma.user.findUnique.mockResolvedValue(null);
    prisma.user.create.mockResolvedValue({ id: "u1", email: "a@b.com" });

    const tokens = await service.register({
      email: "A@B.com",
      password: "supersecret123",
      name: "Test",
    });

    expect(tokens.accessToken).toBe("access.jwt");
    expect(tokens.refreshToken).toHaveLength(64);
    expect(prisma.user.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ email: "a@b.com" }),
      }),
    );
  });

  it("rejects duplicate registration", async () => {
    prisma.user.findUnique.mockResolvedValue({ id: "u1" });
    await expect(
      service.register({ email: "a@b.com", password: "supersecret123", name: "X" }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it("rejects login with a wrong password", async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: "u1",
      email: "a@b.com",
      passwordHash: await bcrypt.hash("correct-password", 4),
    });
    await expect(service.login("a@b.com", "wrong")).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it("logs in with the right password", async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: "u1",
      email: "a@b.com",
      passwordHash: await bcrypt.hash("correct-password", 4),
    });
    const tokens = await service.login("a@b.com", "correct-password");
    expect(tokens.accessToken).toBe("access.jwt");
  });

  it("rejects an expired refresh token", async () => {
    prisma.refreshToken.findUnique.mockResolvedValue({
      id: "t1",
      revokedAt: null,
      expiresAt: new Date(Date.now() - 1000),
      user: { id: "u1", email: "a@b.com" },
    });
    await expect(service.refresh("stale")).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it("rotates a valid refresh token", async () => {
    prisma.refreshToken.findUnique.mockResolvedValue({
      id: "t1",
      revokedAt: null,
      expiresAt: new Date(Date.now() + 60_000),
      user: { id: "u1", email: "a@b.com" },
    });
    const tokens = await service.refresh("valid");
    expect(prisma.refreshToken.update).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: "t1" } }),
    );
    expect(tokens.refreshToken).toHaveLength(64);
  });
});

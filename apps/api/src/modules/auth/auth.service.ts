import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { UserRole } from "@designkardo/db";
import type { UserRoleType } from "@designkardo/shared-types";
import { AuditService } from "../audit/audit.service";
import { PrismaService } from "../prisma/prisma.module";
import { ForgotPasswordDto, LoginDto, RegisterDto, ResetPasswordDto } from "./dto/auth.dto";
import { LoginThrottleService } from "./login-throttle.service";
import { PasswordService } from "./password.service";
import { SessionRecord, SessionStore } from "./session.store";

export interface AuthContextMeta {
  ipAddress?: string | null;
  userAgent?: string | null;
  existingSessionToken?: string | null;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly passwordService: PasswordService,
    private readonly sessionStore: SessionStore,
    private readonly throttle: LoginThrottleService,
    private readonly audit: AuditService,
  ) {}

  async registerCustomer(
    dto: RegisterDto,
    meta: AuthContextMeta,
  ): Promise<{ rawToken: string; session: SessionRecord }> {
    const email = dto.email.trim().toLowerCase();
    const existing = await this.prisma.client.user.findUnique({
      where: { email },
      select: { id: true },
    });
    if (existing) {
      throw new ConflictException("An account with this email already exists");
    }

    const passwordHash = await this.passwordService.hash(dto.password);

    // Registration MUST only create CUSTOMER accounts
    const user = await this.prisma.client.user.create({
      data: {
        email,
        name: dto.name.trim(),
        passwordHash,
        role: UserRole.CUSTOMER,
        isActive: true,
      },
    });

    const created = await this.sessionStore.createSession({
      userId: user.id,
      email: user.email,
      name: user.name,
      role: "CUSTOMER",
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    await this.audit.record({
      actorUserId: user.id,
      actorRole: UserRole.CUSTOMER,
      action: "USER_REGISTERED",
      targetType: "User",
      targetId: user.id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return created;
  }

  async login(
    dto: LoginDto,
    meta: AuthContextMeta,
  ): Promise<{ rawToken: string; session: SessionRecord }> {
    const email = dto.email.trim().toLowerCase();
    const ip = meta.ipAddress ?? "unknown";

    const user = await this.prisma.client.user.findUnique({
      where: { email },
    });

    const roleHint: UserRoleType | undefined = user?.role as UserRoleType | undefined;
    await this.throttle.assertNotLocked(email, ip, roleHint);

    if (!user || !user.isActive) {
      const { locked } = await this.throttle.recordFailure(email, ip, roleHint);
      await this.audit.record({
        actorUserId: user?.id ?? null,
        actorRole: user?.role ?? null,
        action: user?.role === UserRole.ADMIN ? "ADMIN_LOGIN_FAILED" : "LOGIN_FAILED",
        targetType: "User",
        targetId: user?.id ?? "unknown",
        metadata: { reason: user ? "ACCOUNT_INACTIVE" : "INVALID_CREDENTIALS", locked },
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });
      throw new UnauthorizedException("Invalid email or password");
    }

    const passwordValid = await this.passwordService.verify(
      user.passwordHash,
      dto.password,
    );
    if (!passwordValid) {
      const { locked, attempts } = await this.throttle.recordFailure(
        email,
        ip,
        user.role as UserRoleType,
      );
      await this.audit.record({
        actorUserId: user.id,
        actorRole: user.role,
        action: user.role === UserRole.ADMIN ? "ADMIN_LOGIN_FAILED" : "LOGIN_FAILED",
        targetType: "User",
        targetId: user.id,
        metadata: { reason: "INVALID_PASSWORD", attempts, locked },
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });
      throw new UnauthorizedException("Invalid email or password");
    }

    await this.throttle.clearFailures(email, ip);

    await this.prisma.client.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    // Always rotate session on login
    const sessionInput = {
      userId: user.id,
      email: user.email,
      name: user.name,
      role: user.role as UserRoleType,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    };

    const result = meta.existingSessionToken
      ? await this.sessionStore.rotateSession(meta.existingSessionToken, sessionInput)
      : await this.sessionStore.createSession(sessionInput);

    await this.audit.record({
      actorUserId: user.id,
      actorRole: user.role,
      action: user.role === UserRole.ADMIN ? "ADMIN_LOGIN_SUCCESS" : "LOGIN_SUCCESS",
      targetType: "User",
      targetId: user.id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return result;
  }

  async logout(
    rawToken: string,
    user: { userId: string; role: UserRoleType },
    meta: AuthContextMeta,
  ): Promise<void> {
    await this.sessionStore.revokeSession(rawToken);
    await this.audit.record({
      actorUserId: user.userId,
      actorRole: user.role as UserRole,
      action: user.role === "ADMIN" ? "ADMIN_LOGOUT" : "LOGOUT",
      targetType: "User",
      targetId: user.userId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
  }

  async logoutAll(
    user: { userId: string; role: UserRoleType },
    meta: AuthContextMeta,
  ): Promise<number> {
    const revokedCount = await this.sessionStore.revokeAllUserSessions(user.userId);
    await this.audit.record({
      actorUserId: user.userId,
      actorRole: user.role as UserRole,
      action: "LOGOUT_ALL_DEVICES",
      targetType: "User",
      targetId: user.userId,
      metadata: { revokedCount },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
    return revokedCount;
  }

  async requestPasswordReset(
    dto: ForgotPasswordDto,
    meta: AuthContextMeta,
  ): Promise<{ resetTokenForDispatch?: string }> {
    const email = dto.email.trim().toLowerCase();
    const user = await this.prisma.client.user.findUnique({
      where: { email },
      select: { id: true, role: true, isActive: true },
    });

    if (!user || !user.isActive) {
      return {};
    }

    const resetToken = await this.sessionStore.createPasswordResetToken(user.id);
    await this.audit.record({
      actorUserId: user.id,
      actorRole: user.role,
      action: "PASSWORD_RESET_REQUESTED",
      targetType: "User",
      targetId: user.id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    // Returned only to internal caller/mailer queue, never in HTTP response
    return { resetTokenForDispatch: resetToken };
  }

  async resetPassword(
    dto: ResetPasswordDto,
    meta: AuthContextMeta,
  ): Promise<void> {
    const userId = await this.sessionStore.consumePasswordResetToken(dto.token);
    if (!userId) {
      throw new BadRequestException("Invalid or expired password reset token");
    }

    const user = await this.prisma.client.user.findUnique({
      where: { id: userId },
      select: { id: true, role: true, isActive: true },
    });
    if (!user || !user.isActive) {
      throw new BadRequestException("Account is unavailable");
    }

    const newHash = await this.passwordService.hash(dto.newPassword);
    await this.prisma.client.user.update({
      where: { id: user.id },
      data: { passwordHash: newHash },
    });

    // Revoke all active sessions after password change
    await this.sessionStore.revokeAllUserSessions(user.id);

    await this.audit.record({
      actorUserId: user.id,
      actorRole: user.role,
      action: "PASSWORD_RESET_COMPLETED",
      targetType: "User",
      targetId: user.id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
  }
}

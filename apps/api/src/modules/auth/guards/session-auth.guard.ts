import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import type { AuthenticatedUser } from "@designkardo/shared-types";
import type { Request } from "express";
import { PrismaService } from "../../prisma/prisma.module";
import { CsrfService } from "../csrf.service";
import { IS_PUBLIC_KEY } from "../decorators/auth.decorators";
import { SessionStore } from "../session.store";

export type AuthenticatedRequest = Request & {
  user?: AuthenticatedUser;
  rawSessionToken?: string;
};

@Injectable()
export class SessionAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly sessionStore: SessionStore,
    private readonly csrfService: CsrfService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const cookieName = this.csrfService.getSessionCookieName();
    const rawToken = req.cookies?.[cookieName];

    if (typeof rawToken !== "string" || rawToken.length === 0) {
      throw new UnauthorizedException("Authentication required");
    }

    const session = await this.sessionStore.getValidSession(rawToken);
    if (!session) {
      throw new UnauthorizedException("Session expired or revoked");
    }

    const dbUser = await this.prisma.client.user.findUnique({
      where: { id: session.userId },
      select: { isActive: true, role: true },
    });
    if (!dbUser || !dbUser.isActive) {
      await this.sessionStore.revokeSession(rawToken);
      throw new UnauthorizedException("Account is inactive");
    }

    req.rawSessionToken = rawToken;
    req.user = {
      userId: session.userId,
      email: session.email,
      name: session.name,
      role: session.role,
      permissions: session.permissions,
      sessionId: session.sessionId,
    };

    return true;
  }
}

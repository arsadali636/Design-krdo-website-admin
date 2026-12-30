import { CanActivate, ExecutionContext, Injectable } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import type { Request } from "express";
import { CsrfService } from "../csrf.service";
import {
  SKIP_CSRF_TOKEN_KEY,
  SKIP_ORIGIN_CHECK_KEY,
} from "../decorators/auth.decorators";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

@Injectable()
export class CsrfGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly csrfService: CsrfService,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<Request>();
    if (SAFE_METHODS.has(req.method.toUpperCase())) {
      return true;
    }

    const skipOriginCheck = this.reflector.getAllAndOverride<boolean>(
      SKIP_ORIGIN_CHECK_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!skipOriginCheck) {
      // Always validate Origin on state-changing requests (stricter admin origin for /admin routes)
      const isAdminRoute =
        req.originalUrl?.includes("/admin") || req.path?.includes("/admin");
      this.csrfService.validateOrigin(req, isAdminRoute);
    }

    const skipCsrfToken = this.reflector.getAllAndOverride<boolean>(
      SKIP_CSRF_TOKEN_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (skipCsrfToken) {
      return true;
    }

    this.csrfService.validateCsrfToken(req);
    return true;
  }
}

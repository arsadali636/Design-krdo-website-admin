import { ForbiddenException, Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { AppEnv } from "@designkardo/validation";
import * as crypto from "node:crypto";
import type { CookieOptions, Request, Response } from "express";

@Injectable()
export class CsrfService {
  private readonly allowedOrigins: Set<string>;
  private readonly adminOrigin: string;
  private readonly csrfCookieName: string;
  private readonly sessionCookieName: string;
  private readonly cookieDomain: string | undefined;
  private readonly cookieSecure: boolean;
  private readonly cookieSameSite: "lax" | "strict" | "none";

  constructor(private readonly configService: ConfigService<AppEnv, true>) {
    const origins = this.configService
      .get("CORS_ALLOWED_ORIGINS", { infer: true })
      .split(",")
      .map((o) => o.trim())
      .filter(Boolean);
    this.allowedOrigins = new Set(origins);
    this.adminOrigin = this.configService.get("ADMIN_ORIGIN", { infer: true });
    this.csrfCookieName = this.configService.get("CSRF_COOKIE_NAME", {
      infer: true,
    });
    this.sessionCookieName = this.configService.get("AUTH_COOKIE_NAME", {
      infer: true,
    });
    const domain = this.configService.get("AUTH_COOKIE_DOMAIN", {
      infer: true,
    });
    this.cookieDomain = domain ? domain : undefined;
    this.cookieSecure = this.configService.get("AUTH_COOKIE_SECURE", {
      infer: true,
    });
    this.cookieSameSite = this.configService.get("AUTH_COOKIE_SAME_SITE", {
      infer: true,
    });
  }

  getSessionCookieName(): string {
    return this.sessionCookieName;
  }

  getCsrfCookieName(): string {
    return this.csrfCookieName;
  }

  getSessionCookieOptions(maxAgeSeconds: number): CookieOptions {
    return {
      httpOnly: true,
      secure: this.cookieSecure,
      sameSite: this.cookieSameSite,
      path: "/",
      maxAge: maxAgeSeconds * 1000,
      ...(this.cookieDomain ? { domain: this.cookieDomain } : {}),
    };
  }

  getClearCookieOptions(): CookieOptions {
    return {
      httpOnly: true,
      secure: this.cookieSecure,
      sameSite: this.cookieSameSite,
      path: "/",
      ...(this.cookieDomain ? { domain: this.cookieDomain } : {}),
    };
  }

  issueCsrfToken(res: Response): string {
    const token = crypto.randomBytes(32).toString("hex");
    res.cookie(this.csrfCookieName, token, {
      httpOnly: false, // Readable by frontend JS to echo in X-CSRF-Token
      secure: this.cookieSecure,
      sameSite: this.cookieSameSite,
      path: "/",
      ...(this.cookieDomain ? { domain: this.cookieDomain } : {}),
    });
    return token;
  }

  validateOrigin(req: Request, requireAdminOrigin = false): void {
    const originHeader = req.headers.origin;
    const refererHeader = req.headers.referer;

    let requestOrigin: string | undefined;
    if (typeof originHeader === "string" && originHeader.length > 0) {
      requestOrigin = originHeader;
    } else if (typeof refererHeader === "string" && refererHeader.length > 0) {
      try {
        requestOrigin = new URL(refererHeader).origin;
      } catch {
        throw new ForbiddenException("Invalid Referer header");
      }
    }

    if (!requestOrigin) {
      throw new ForbiddenException("Missing Origin header for state-changing request");
    }

    if (requireAdminOrigin && requestOrigin !== this.adminOrigin) {
      throw new ForbiddenException("Origin not permitted for admin operation");
    }

    if (!this.allowedOrigins.has(requestOrigin)) {
      throw new ForbiddenException(`Origin ${requestOrigin} is not allowed`);
    }
  }

  validateCsrfToken(req: Request): void {
    const cookieToken = req.cookies?.[this.csrfCookieName];
    const headerToken = req.headers["x-csrf-token"];

    if (
      typeof cookieToken !== "string" ||
      typeof headerToken !== "string" ||
      cookieToken.length === 0 ||
      headerToken.length === 0
    ) {
      throw new ForbiddenException("Missing CSRF token");
    }

    const a = Buffer.from(cookieToken);
    const b = Buffer.from(headerToken);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      throw new ForbiddenException("Invalid CSRF token");
    }
  }
}

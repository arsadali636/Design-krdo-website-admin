import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger";
import type { AuthenticatedUser, AuthMeResponse } from "@designkardo/shared-types";
import type { AppEnv } from "@designkardo/validation";
import type { Request, Response } from "express";
import { AuthService } from "./auth.service";
import { CsrfService } from "./csrf.service";
import {
  CurrentUser,
  Public,
  SkipCsrfToken,
} from "./decorators/auth.decorators";
import { RateLimitBucket } from "../security/rate-limit.decorators";
import {
  ForgotPasswordDto,
  LoginDto,
  RegisterDto,
  ResetPasswordDto,
} from "./dto/auth.dto";
import type { AuthenticatedRequest } from "./guards/session-auth.guard";

@ApiTags("auth")
@Controller("auth")
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly csrfService: CsrfService,
    private readonly configService: ConfigService<AppEnv, true>,
  ) {}

  private setSessionCookie(res: Response, rawToken: string, role: "CUSTOMER" | "ADMIN") {
    const ttl =
      role === "ADMIN"
        ? this.configService.get("ADMIN_SESSION_IDLE_TTL_SECONDS", { infer: true })
        : this.configService.get("AUTH_SESSION_TTL_SECONDS", { infer: true });

    res.cookie(
      this.csrfService.getSessionCookieName(),
      rawToken,
      this.csrfService.getSessionCookieOptions(ttl),
    );
  }

  private extractMeta(req: Request) {
    const sessionCookieName = this.csrfService.getSessionCookieName();
    return {
      ipAddress: req.ip ?? req.socket?.remoteAddress ?? null,
      userAgent: req.headers["user-agent"] ?? null,
      existingSessionToken: req.cookies?.[sessionCookieName] ?? null,
    };
  }

  @Public()
  @Get("csrf")
  @ApiOperation({ summary: "Issue CSRF token cookie and return token value" })
  @ApiResponse({ status: 200, description: "CSRF token issued" })
  getCsrf(@Res({ passthrough: true }) res: Response) {
    const csrfToken = this.csrfService.issueCsrfToken(res);
    return { csrfToken };
  }

  @Public()
  @SkipCsrfToken()
  @RateLimitBucket("auth")
  @Post("register")
  @ApiOperation({ summary: "Register a new CUSTOMER account" })
  @ApiResponse({ status: 201, description: "Customer registered and session cookie set" })
  async register(
    @Body() dto: RegisterDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthMeResponse> {
    const { rawToken, session } = await this.authService.registerCustomer(
      dto,
      this.extractMeta(req),
    );
    this.setSessionCookie(res, rawToken, session.role);
    this.csrfService.issueCsrfToken(res);

    return {
      id: session.userId,
      email: session.email,
      name: session.name,
      role: session.role,
      permissions: session.permissions,
    };
  }

  @Public()
  @SkipCsrfToken()
  @RateLimitBucket("auth")
  @Post("login")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Authenticate customer or admin and set HttpOnly session cookie" })
  @ApiResponse({ status: 200, description: "Authenticated successfully" })
  async login(
    @Body() dto: LoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthMeResponse> {
    const { rawToken, session } = await this.authService.login(
      dto,
      this.extractMeta(req),
    );
    this.setSessionCookie(res, rawToken, session.role);
    this.csrfService.issueCsrfToken(res);

    return {
      id: session.userId,
      email: session.email,
      name: session.name,
      role: session.role,
      permissions: session.permissions,
    };
  }

  @Post("logout")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Revoke current session and clear cookie" })
  async logout(
    @Req() req: AuthenticatedRequest,
    @Res({ passthrough: true }) res: Response,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    if (req.rawSessionToken) {
      await this.authService.logout(req.rawSessionToken, user, this.extractMeta(req));
    }
    res.clearCookie(
      this.csrfService.getSessionCookieName(),
      this.csrfService.getClearCookieOptions(),
    );
    return { success: true };
  }

  @RateLimitBucket("sensitive")
  @Post("logout-all")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Revoke all active sessions for the current user" })
  async logoutAll(
    @Req() req: AuthenticatedRequest,
    @Res({ passthrough: true }) res: Response,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    await this.authService.logoutAll(user, this.extractMeta(req));
    res.clearCookie(
      this.csrfService.getSessionCookieName(),
      this.csrfService.getClearCookieOptions(),
    );
    return { success: true };
  }

  @Get("me")
  @ApiOperation({ summary: "Return currently authenticated user and permissions" })
  getMe(@CurrentUser() user: AuthenticatedUser): AuthMeResponse {
    return {
      id: user.userId,
      email: user.email,
      name: user.name,
      role: user.role,
      permissions: user.permissions,
    };
  }

  @Public()
  @SkipCsrfToken()
  @RateLimitBucket("auth")
  @Post("forgot-password")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Initiate password reset flow" })
  async forgotPassword(@Body() dto: ForgotPasswordDto, @Req() req: Request) {
    await this.authService.requestPasswordReset(dto, this.extractMeta(req));
    return {
      message: "If an account with that email exists, a password reset link has been sent.",
    };
  }

  @Public()
  @SkipCsrfToken()
  @RateLimitBucket("auth")
  @Post("reset-password")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Complete password reset with single-use token" })
  async resetPassword(@Body() dto: ResetPasswordDto, @Req() req: Request) {
    await this.authService.resetPassword(dto, this.extractMeta(req));
    return { success: true };
  }
}

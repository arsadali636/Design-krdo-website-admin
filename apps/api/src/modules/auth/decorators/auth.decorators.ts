import {
  createParamDecorator,
  ExecutionContext,
  SetMetadata,
} from "@nestjs/common";
import type {
  AuthenticatedUser,
  Permission,
  UserRoleType,
} from "@designkardo/shared-types";
import type { Request } from "express";

export const IS_PUBLIC_KEY = "isPublic";
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

export const SKIP_CSRF_TOKEN_KEY = "skipCsrfToken";
export const SkipCsrfToken = () => SetMetadata(SKIP_CSRF_TOKEN_KEY, true);

export const SKIP_ORIGIN_CHECK_KEY = "skipOriginCheck";
export const SkipOriginCheck = () => SetMetadata(SKIP_ORIGIN_CHECK_KEY, true);

export const REQUIRED_ROLES_KEY = "requiredRoles";
export const RequireRoles = (...roles: UserRoleType[]) =>
  SetMetadata(REQUIRED_ROLES_KEY, roles);

export const REQUIRED_PERMISSIONS_KEY = "requiredPermissions";
export const RequirePermissions = (...permissions: Permission[]) =>
  SetMetadata(REQUIRED_PERMISSIONS_KEY, permissions);

export const REQUIRE_ADMIN_KEY = "requireAdmin";
export const RequireAdmin = () => SetMetadata(REQUIRE_ADMIN_KEY, true);

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthenticatedUser | undefined => {
    const request = ctx.switchToHttp().getRequest<Request & { user?: AuthenticatedUser }>();
    return request.user;
  },
);

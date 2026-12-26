export const PERMISSIONS = {
  CATALOG_READ: "catalog:read",
  ADMIN_CATALOG_READ: "admin:catalog:read",
  CATALOG_WRITE: "catalog:write",
  CATALOG_PUBLISH: "catalog:publish",
  ASSETS_UPLOAD: "assets:upload",
  ASSETS_MANAGE: "assets:manage",
  ASSETS_APPROVE_PUBLIC: "assets:approve_public",
  ORDERS_CREATE: "orders:create",
  ORDERS_READ: "orders:read",
  PURCHASES_READ: "purchases:read",
  DOWNLOADS_EXECUTE: "downloads:execute",
  AUDIT_READ: "audit:read",
  USERS_MANAGE: "users:manage",
  ENTITLEMENTS_REVOKE: "entitlements:revoke",
  DEV_ENTITLEMENT_GRANT: "dev:entitlement:grant",
} as const;

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

export type UserRoleType = "CUSTOMER" | "ADMIN";

export const ROLE_DEFAULT_PERMISSIONS: Record<UserRoleType, readonly Permission[]> = {
  CUSTOMER: [
    PERMISSIONS.CATALOG_READ,
    PERMISSIONS.ORDERS_CREATE,
    PERMISSIONS.PURCHASES_READ,
    PERMISSIONS.DOWNLOADS_EXECUTE,
  ],
  ADMIN: [
    PERMISSIONS.CATALOG_READ,
    PERMISSIONS.ADMIN_CATALOG_READ,
    PERMISSIONS.CATALOG_WRITE,
    PERMISSIONS.CATALOG_PUBLISH,
    PERMISSIONS.ASSETS_UPLOAD,
    PERMISSIONS.ASSETS_MANAGE,
    PERMISSIONS.ASSETS_APPROVE_PUBLIC,
    PERMISSIONS.ORDERS_READ,
    PERMISSIONS.AUDIT_READ,
    PERMISSIONS.USERS_MANAGE,
    PERMISSIONS.ENTITLEMENTS_REVOKE,
    PERMISSIONS.DEV_ENTITLEMENT_GRANT,
  ],
};

export interface AuthenticatedUser {
  userId: string;
  email: string;
  name: string;
  role: UserRoleType;
  permissions: Permission[];
  sessionId: string;
}

export interface AuthMeResponse {
  id: string;
  email: string;
  name: string;
  role: UserRoleType;
  permissions: Permission[];
}

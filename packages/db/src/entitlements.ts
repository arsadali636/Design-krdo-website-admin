import {
  EntitlementGrantSource,
  EntitlementStatus,
  Prisma,
  UserRole,
} from "@prisma/client";
import { prisma } from "./client.js";

export interface GrantEntitlementInput {
  userId: string;
  productId: string;
  orderId?: string | null;
  grantSource: EntitlementGrantSource;
  expiresAt?: Date | null;
  actorUserId?: string | null;
  actorRole?: UserRole | null;
}

export interface RevokeEntitlementInput {
  userId: string;
  productId: string;
  reason: string;
  actorUserId?: string | null;
  actorRole?: UserRole | null;
}

/**
 * Grants an ACTIVE entitlement inside an existing Prisma transaction.
 * Relies on the PostgreSQL partial unique index (user_id, product_id) WHERE status = 'ACTIVE'
 * so repeat purchases after revocation are supported while preventing concurrent duplicate ACTIVE grants.
 */
export async function grantEntitlementTx(
  tx: Prisma.TransactionClient,
  input: GrantEntitlementInput,
) {
  const existingActive = await tx.entitlement.findFirst({
    where: {
      userId: input.userId,
      productId: input.productId,
      status: EntitlementStatus.ACTIVE,
    },
  });

  if (existingActive) {
    if (input.orderId && existingActive.orderId === input.orderId) {
      return existingActive;
    }
    throw new Error(
      `Active entitlement already exists for user ${input.userId} and product ${input.productId}`,
    );
  }

  const entitlement = await tx.entitlement.create({
    data: {
      userId: input.userId,
      productId: input.productId,
      orderId: input.orderId ?? null,
      grantSource: input.grantSource,
      status: EntitlementStatus.ACTIVE,
      expiresAt: input.expiresAt ?? null,
    },
  });

  await tx.auditLog.create({
    data: {
      actorUserId: input.actorUserId ?? null,
      actorRole: input.actorRole ?? null,
      action: "ENTITLEMENT_GRANTED",
      targetType: "Entitlement",
      targetId: entitlement.id,
      metadataJson: {
        userId: input.userId,
        productId: input.productId,
        orderId: input.orderId ?? null,
        grantSource: input.grantSource,
      },
    },
  });

  return entitlement;
}

/**
 * Revokes an ACTIVE entitlement inside an existing Prisma transaction,
 * preserving historical entitlement and order records.
 */
export async function revokeEntitlementTx(
  tx: Prisma.TransactionClient,
  input: RevokeEntitlementInput,
) {
  const active = await tx.entitlement.findFirst({
    where: {
      userId: input.userId,
      productId: input.productId,
      status: EntitlementStatus.ACTIVE,
    },
  });

  if (!active) {
    return null;
  }

  const revoked = await tx.entitlement.update({
    where: { id: active.id },
    data: {
      status: EntitlementStatus.REVOKED,
      revokedAt: new Date(),
      revokedReason: input.reason,
    },
  });

  await tx.auditLog.create({
    data: {
      actorUserId: input.actorUserId ?? null,
      actorRole: input.actorRole ?? null,
      action: "ENTITLEMENT_REVOKED",
      targetType: "Entitlement",
      targetId: revoked.id,
      metadataJson: {
        userId: input.userId,
        productId: input.productId,
        reason: input.reason,
      },
    },
  });

  return revoked;
}

export async function grantEntitlement(input: GrantEntitlementInput) {
  return prisma.$transaction((tx) => grantEntitlementTx(tx, input));
}

export async function revokeEntitlement(input: RevokeEntitlementInput) {
  return prisma.$transaction((tx) => revokeEntitlementTx(tx, input));
}

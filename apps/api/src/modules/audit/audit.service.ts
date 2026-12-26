import { Injectable } from "@nestjs/common";
import { Prisma, UserRole } from "@designkardo/db";
import { PrismaService } from "../prisma/prisma.module";

const REDACTED_KEYS = new Set([
  "password",
  "passwordhash",
  "sessionid",
  "token",
  "rawtoken",
  "cookie",
  "csrftoken",
  "secret",
  "authorization",
]);

function sanitizeMetadata(
  input?: Record<string, unknown>,
): Prisma.InputJsonValue | undefined {
  if (!input) return undefined;
  const output: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(input)) {
    if (REDACTED_KEYS.has(k.toLowerCase())) {
      output[k] = "[REDACTED]";
    } else {
      output[k] = v;
    }
  }
  return output as Prisma.InputJsonValue;
}

export interface AuditRecordInput {
  actorUserId?: string | null;
  actorRole?: UserRole | null;
  action: string;
  targetType: string;
  targetId: string;
  metadata?: Record<string, unknown>;
  ipAddress?: string | null;
  userAgent?: string | null;
}

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  async record(input: AuditRecordInput): Promise<void> {
    await this.prisma.client.auditLog.create({
      data: {
        actorUserId: input.actorUserId ?? null,
        actorRole: input.actorRole ?? null,
        action: input.action,
        targetType: input.targetType,
        targetId: input.targetId,
        metadataJson: sanitizeMetadata(input.metadata),
        ipAddress: input.ipAddress ?? null,
        userAgent: input.userAgent?.slice(0, 512) ?? null,
      },
    });
  }
}

import { createHash } from "node:crypto";

export function computeSha256(buffer: Buffer): string {
  return createHash("sha256").update(buffer).digest("hex");
}

export function verifySha256(buffer: Buffer, expectedHex: string): boolean {
  const actual = computeSha256(buffer);
  return actual.toLowerCase() === expectedHex.trim().toLowerCase();
}

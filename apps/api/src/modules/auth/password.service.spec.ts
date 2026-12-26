import { describe, expect, it } from "vitest";
import { PasswordService } from "./password.service";

describe("PasswordService (Argon2id)", () => {
  const service = new PasswordService();

  it("hashes passwords with Argon2id and verifies correctly", async () => {
    const hash = await service.hash("StrongArchPass#2026");
    expect(hash.startsWith("$argon2id$")).toBe(true);
    expect(await service.verify(hash, "StrongArchPass#2026")).toBe(true);
    expect(await service.verify(hash, "WrongPassword")).toBe(false);
  });
});

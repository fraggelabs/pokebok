import { describe, expect, it } from "vitest";
import { decryptBackup, encryptBackup } from "./crypto";

const passphrase = "correct horse battery staple 2026";

describe("backup encryption", () => {
  it("round-trips data", () => {
    const data = Buffer.from(JSON.stringify({ collection: ["sv03.5-199"] }));
    expect(decryptBackup(encryptBackup(data, passphrase), passphrase).toString()).toBe(data.toString());
  });

  it("does not contain the plaintext", () => {
    const encrypted = encryptBackup(Buffer.from("collector@example.com"), passphrase);
    expect(encrypted.toString("latin1")).not.toContain("collector@example.com");
  });

  it("rejects a wrong passphrase and tampered files", () => {
    const encrypted = encryptBackup(Buffer.from("secret"), passphrase);
    expect(() => decryptBackup(encrypted, "wrong passphrase, long enough")).toThrow(/Wrong passphrase/);
    const tampered = Buffer.from(encrypted);
    tampered[tampered.length - 1] ^= 1;
    expect(() => decryptBackup(tampered, passphrase)).toThrow();
  });

  it("requires a long passphrase", () => {
    expect(() => encryptBackup(Buffer.from("x"), "short")).toThrow(/at least 20/);
  });
});

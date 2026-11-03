import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from "node:crypto";

/**
 * Passphrase-based encryption for backups (AES-256-GCM, key derived with scrypt).
 * File layout: "PKBK1" | salt(16) | iv(12) | tag(16) | ciphertext.
 * Without the passphrase a backup cannot be read, so it can be stored with third parties.
 */
const MAGIC = Buffer.from("PKBK1");
const MIN_PASSPHRASE_LENGTH = 20;
/** GCM authentication tag length, fixed on both sides so a shortened (forgeable) tag is refused. */
const TAG_LENGTH = 16;
const HEADER_LENGTH = MAGIC.length + 16 + 12 + TAG_LENGTH;

function deriveKey(passphrase: string, salt: Buffer): Buffer {
  return scryptSync(passphrase, salt, 32, { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
}

export function encryptBackup(plaintext: Buffer, passphrase: string): Buffer {
  if (passphrase.length < MIN_PASSPHRASE_LENGTH)
    throw new Error(`The backup passphrase must be at least ${MIN_PASSPHRASE_LENGTH} characters.`);
  const salt = randomBytes(16);
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", deriveKey(passphrase, salt), iv, {
    authTagLength: TAG_LENGTH,
  });
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  return Buffer.concat([MAGIC, salt, iv, cipher.getAuthTag(), ciphertext]);
}

export function decryptBackup(file: Buffer, passphrase: string): Buffer {
  if (file.length < HEADER_LENGTH || !file.subarray(0, MAGIC.length).equals(MAGIC))
    throw new Error("Not a PokeBok backup file.");
  let offset = MAGIC.length;
  const salt = file.subarray(offset, (offset += 16));
  const iv = file.subarray(offset, (offset += 12));
  const tag = file.subarray(offset, (offset += TAG_LENGTH));
  const decipher = createDecipheriv("aes-256-gcm", deriveKey(passphrase, salt), iv, {
    authTagLength: TAG_LENGTH,
  });
  decipher.setAuthTag(tag);
  try {
    return Buffer.concat([decipher.update(file.subarray(offset)), decipher.final()]);
  } catch {
    throw new Error("Wrong passphrase or damaged backup file.");
  }
}

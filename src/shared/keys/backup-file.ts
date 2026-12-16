import { gcm } from '@noble/ciphers/aes';
import { scrypt } from 'react-native-quick-crypto';
import { z } from 'zod';
import { formats, fromBase64, importPkcs8, isPublicKey, toBase64, utf8 } from '@/core';

/** The encrypted backup of frontend.md 5.2. Pure functions: nothing here touches storage. */
export const SCRYPT_N = 65536;
const ALLOWED_N = [16384, 32768, 65536, 131072];

const pkcs8 = z.string().refine((v) => {
  try {
    importPkcs8(v);
    return true;
  } catch {
    return false;
  }
});
const hash = z.string().regex(formats.hash);
const contentsSchema = z.object({
  main: pkcs8,
  delegates: z.record(hash, pkcs8),
  secrets: z.array(
    z.object({
      hashlock: hash,
      secret: z.string().regex(formats.secret),
      economy: hash,
      lock: z.union([hash, z.literal('')]),
    }),
  ),
  contacts: z.array(z.object({ key: z.string().refine(isPublicKey), name: z.string() })),
  // Ours, beside the documented fields: which economies to add again after a restore.
  economies: z.array(z.object({ id: hash, server: z.string() })).default([]),
  created: z.string().regex(/^\d+$/),
});
export type BackupContents = z.infer<typeof contentsSchema>;

const fileSchema = z.object({
  format: z.literal('logos-wallet-backup/1'),
  kdf: z.object({
    name: z.literal('scrypt'),
    N: z.number(),
    r: z.literal(8),
    p: z.literal(1),
    salt: z.string(),
  }),
  cipher: z.object({ name: z.literal('aes-256-gcm'), nonce: z.string() }),
  data: z.string(),
});

export type DerivedKey = { key: Uint8Array; salt: Uint8Array; N: number };

export class BackupError extends Error {}

const random = (n: number) => globalThis.crypto.getRandomValues(new Uint8Array(n));

/** Native scrypt. The same function in JavaScript takes 30 s on Hermes at this cost (PROGRESS.md). */
export const deriveKey = (
  passphrase: string,
  salt: Uint8Array = random(16),
  N = SCRYPT_N,
): Promise<DerivedKey> =>
  new Promise((resolve, reject) => {
    const options = { N, r: 8, p: 1, maxmem: 256 * N * 8 };
    scrypt(toBuffer(utf8(passphrase.normalize('NFKC'))), toBuffer(salt), 32, options, (error, key) => {
      if (error || !key) reject(error ?? new Error('No key'));
      else resolve({ key: new Uint8Array(key), salt, N });
    });
  });

const toBuffer = (bytes: Uint8Array) => bytes.slice().buffer as ArrayBuffer;

/** A new nonce every time, so one derived key can safely write many versions of the file. */
export function seal(contents: BackupContents, d: DerivedKey): string {
  const nonce = random(12);
  const data = gcm(d.key, nonce).encrypt(utf8(JSON.stringify(contents)));
  return JSON.stringify({
    format: 'logos-wallet-backup/1',
    kdf: { name: 'scrypt', N: d.N, r: 8, p: 1, salt: toBase64(d.salt) },
    cipher: { name: 'aes-256-gcm', nonce: toBase64(nonce) },
    data: toBase64(data),
  });
}

function parseFile(text: string) {
  try {
    const file = fileSchema.parse(JSON.parse(text));
    if (!ALLOWED_N.includes(file.kdf.N)) throw new Error();
    return {
      N: file.kdf.N,
      salt: fromBase64(file.kdf.salt),
      nonce: fromBase64(file.cipher.nonce),
      data: fromBase64(file.data),
    };
  } catch {
    throw new BackupError("This file isn't a Logos Wallet backup.");
  }
}

export function openWith(text: string, key: Uint8Array): BackupContents {
  const file = parseFile(text);
  let plain: Uint8Array;
  try {
    plain = gcm(key, file.nonce).decrypt(file.data);
  } catch {
    throw new BackupError("That passphrase doesn't open this backup.");
  }
  try {
    return contentsSchema.parse(JSON.parse(new TextDecoder().decode(plain)));
  } catch {
    throw new BackupError('This backup opened, but what is inside is damaged.');
  }
}

export async function open(
  text: string,
  passphrase: string,
): Promise<{ contents: BackupContents; derived: DerivedKey }> {
  const file = parseFile(text);
  const derived = await deriveKey(passphrase, file.salt, file.N);
  return { contents: openWith(text, derived.key), derived };
}

/** Throws when the file isn't ours, before anybody types a passphrase. */
export const checkBackupFile = (text: string) => void parseFile(text);

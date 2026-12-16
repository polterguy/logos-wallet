import { sha256 as nobleSha256 } from '@noble/hashes/sha256';
import { toHex, utf8 } from './encoding';

/** SPEC 1.2: every value a string from this alphabet. */
const VALUE = /^[A-Za-z0-9 +/=._:-]*$/;

export type Fields = Record<string, string>;

function byteCompare(a: string, b: string): number {
  // Keys are ASCII, so UTF-16 order equals byte order; keep it explicit anyway.
  return a < b ? -1 : a > b ? 1 : 0;
}

/** Canonical JSON of a flat object of strings (SPEC 1.2). Throws on anything else. */
export function canonical(fields: Fields): string {
  const keys = Object.keys(fields).sort(byteCompare);
  const parts = keys.map((k) => {
    const v = fields[k];
    if (typeof v !== 'string') throw new Error(`Field ${k} must be a string`);
    if (!VALUE.test(k) || !VALUE.test(v)) throw new Error(`Field ${k} has a character outside the payload alphabet`);
    return `"${k}":"${v}"`;
  });
  return `{${parts.join(',')}}`;
}

/** Lowercase hex SHA-256 of the UTF-8 bytes of s (SPEC 1.4). */
export function sha256(s: string): string {
  return toHex(nobleSha256(utf8(s)));
}

export function sha256Bytes(bytes: Uint8Array): string {
  return toHex(nobleSha256(bytes));
}

export type Signature = { key: string; signature: string };

/** Canonical JSON array of {key, signature} objects (SPEC 3). Caller decides the order. */
export function canonicalSignatures(sigs: Signature[]): string {
  return `[${sigs.map((s) => canonical({ key: s.key, signature: s.signature })).join(',')}]`;
}

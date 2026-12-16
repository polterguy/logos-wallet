import { p256 } from '@noble/curves/p256';
import { sha256 as nobleSha256 } from '@noble/hashes/sha256';
import { equalBytes, fromBase64, toBase64, utf8 } from './encoding';

/** DER SubjectPublicKeyInfo prefix for an uncompressed P-256 point (SPEC 1.1). */
const SPKI_PREFIX = Uint8Array.from([
  0x30, 0x59, 0x30, 0x13, 0x06, 0x07, 0x2a, 0x86, 0x48, 0xce, 0x3d, 0x02, 0x01, 0x06, 0x08, 0x2a,
  0x86, 0x48, 0xce, 0x3d, 0x03, 0x01, 0x07, 0x03, 0x42, 0x00,
]);
/** PKCS#8 wrapper used by OpenSSL, Web Crypto and the test vectors, around a 32-byte scalar. */
const PKCS8_PREFIX = Uint8Array.from([
  0x30, 0x81, 0x87, 0x02, 0x01, 0x00, 0x30, 0x13, 0x06, 0x07, 0x2a, 0x86, 0x48, 0xce, 0x3d, 0x02,
  0x01, 0x06, 0x08, 0x2a, 0x86, 0x48, 0xce, 0x3d, 0x03, 0x01, 0x07, 0x04, 0x6d, 0x30, 0x6b, 0x02,
  0x01, 0x01, 0x04, 0x20,
]);
const PKCS8_MIDDLE = Uint8Array.from([0xa1, 0x44, 0x03, 0x42, 0x00]);

export const PUBLIC_KEY_PATTERN = /^MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAE[A-Za-z0-9+/]{86}==$/;

export type KeyPair = { publicKey: string; privateKey: Uint8Array };

/** Base64 SPKI of a 65-byte uncompressed point. */
export function encodePublicKey(point: Uint8Array): string {
  const out = new Uint8Array(SPKI_PREFIX.length + point.length);
  out.set(SPKI_PREFIX);
  out.set(point, SPKI_PREFIX.length);
  return toBase64(out);
}

/** The uncompressed point of a base64 SPKI key; throws if it is not a valid P-256 key. */
export function decodePublicKey(key: string): Uint8Array {
  if (!PUBLIC_KEY_PATTERN.test(key)) throw new Error('Not a LOGOS public key');
  const der = fromBase64(key);
  const point = der.slice(SPKI_PREFIX.length);
  p256.ProjectivePoint.fromHex(point).assertValidity();
  return point;
}

export function isPublicKey(key: string): boolean {
  try { decodePublicKey(key); return true; } catch { return false; }
}

/** Generates a key pair. The private key never leaves the caller. */
export function generateKeyPair(): KeyPair {
  const privateKey = p256.utils.randomPrivateKey();
  return { privateKey, publicKey: publicKeyOf(privateKey) };
}

export function publicKeyOf(privateKey: Uint8Array): string {
  return encodePublicKey(p256.getPublicKey(privateKey, false));
}

/** PKCS#8 (base64) for interoperable backups, and the import for keys from OpenSSL or Web Crypto. */
export function exportPkcs8(privateKey: Uint8Array): string {
  const point = p256.getPublicKey(privateKey, false);
  const out = new Uint8Array(PKCS8_PREFIX.length + 32 + PKCS8_MIDDLE.length + 65);
  out.set(PKCS8_PREFIX);
  out.set(privateKey, PKCS8_PREFIX.length);
  out.set(PKCS8_MIDDLE, PKCS8_PREFIX.length + 32);
  out.set(point, PKCS8_PREFIX.length + 32 + PKCS8_MIDDLE.length);
  return toBase64(out);
}

export function importPkcs8(b64: string): KeyPair {
  const der = fromBase64(b64);
  if (der.length < PKCS8_PREFIX.length + 32 || !equalBytes(der.slice(0, PKCS8_PREFIX.length), PKCS8_PREFIX)) {
    throw new Error('Not a P-256 PKCS#8 private key');
  }
  const privateKey = der.slice(PKCS8_PREFIX.length, PKCS8_PREFIX.length + 32);
  const kp = { privateKey, publicKey: publicKeyOf(privateKey) };
  // If the key embeds its public point, it must be the one the scalar produces.
  const embedded = der.slice(PKCS8_PREFIX.length + 32 + PKCS8_MIDDLE.length);
  if (embedded.length === 65 && !equalBytes(embedded, p256.getPublicKey(privateKey, false))) {
    throw new Error('PKCS#8 public key does not match its private key');
  }
  return kp;
}

/** ES256 signature over the UTF-8 bytes of a canonical payload, DER encoded, base64 (SPEC 1.1). */
export function sign(payload: string, privateKey: Uint8Array): string {
  const sig = p256.sign(nobleSha256(utf8(payload)), privateKey, { prehash: false, lowS: true });
  return toBase64(sig.toDERRawBytes());
}

/** Verifies a DER signature. Accepts high-S signatures, which OpenSSL and native key stores produce. */
export function verify(payload: string, signature: string, publicKey: string): boolean {
  try {
    const point = decodePublicKey(publicKey);
    const der = fromBase64(signature);
    return p256.verify(der, nobleSha256(utf8(payload)), point, { prehash: false, lowS: false, format: 'der' });
  } catch {
    return false;
  }
}

/** Web Crypto returns 64-byte r||s signatures; LOGOS wants DER (AGENTS.md). */
export function rawToDer(raw: Uint8Array): string {
  return toBase64(p256.Signature.fromCompact(raw).toDERRawBytes());
}

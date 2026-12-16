import { fromBase64, toBase64, utf8 } from '@/core';

export const toBase64Url = (text: string) =>
  toBase64(utf8(text)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

/** Payloads are ASCII (SPEC 1.2), so each byte is one character. */
export function fromBase64Url(data: string): string {
  if (!/^[A-Za-z0-9_-]*$/.test(data)) throw new Error('Invalid link data');
  const b64 = data.replace(/-/g, '+').replace(/_/g, '/');
  let out = '';
  for (const b of fromBase64(b64.padEnd(Math.ceil(b64.length / 4) * 4, '='))) {
    if (b > 127) throw new Error('Invalid link data');
    out += String.fromCharCode(b);
  }
  return out;
}

import { formatAmount, sha256 } from '@/core';

export type Currency = { symbol: string; precision: number };
export type Tone = 'accent' | 'info' | 'warn' | 'up' | 'down';

export const money = (units: string | bigint, c: Currency) =>
  `${formatAmount(units, c.precision)} ${c.symbol}`;

/** An amount with its sign, using the real minus sign. Zero has no sign. */
export function signed(units: bigint, precision: number): string {
  const text = formatAmount(units < 0n ? -units : units, precision);
  return units === 0n ? text : `${units < 0n ? '−' : '+'}${text}`;
}

/** Keys all start the same and end in ==, so the part before the padding is what tells them apart. */
export const shortKey = (key: string) => `${key.slice(0, 6)}…${key.slice(-6, -2)}`;
export const shortHash = (hash: string) => `${hash.slice(0, 4)}…${hash.slice(-4)}`;

/** Twelve hex characters of the key's hash, in groups of four. */
export const fingerprint = (key: string) =>
  sha256(key)
    .slice(0, 12)
    .replace(/(.{4})(?=.)/g, '$1 ');

export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return '?';
  return (words.length === 1 ? words[0].slice(0, 2) : words[0][0] + words[1][0]).toUpperCase();
}

const TONES: Tone[] = ['accent', 'info', 'warn'];
/** A stable avatar tone for a key or an economy id. */
export function toneFor(id: string): Tone {
  let n = 0;
  for (let i = 0; i < id.length; i++) n = (n * 31 + id.charCodeAt(i)) >>> 0;
  return TONES[n % TONES.length];
}

export const hostOf = (url: string) => url.replace(/^https:\/\//, '').split('/')[0];

export const plural = (n: number | bigint | string, one: string, many = `${one}s`) =>
  `${n} ${String(n) === '1' ? one : many}`;

/** Part over whole as a percentage with one decimal, in whole-number arithmetic. */
export function percent(part: bigint, whole: bigint, decimals = 1): string {
  if (whole === 0n) return '0%';
  const scale = 10n ** BigInt(decimals);
  const v = (part * 100n * scale) / whole;
  // A small share is still a share: never round it down to nothing.
  return v === 0n && part > 0n ? `<${formatAmount(1n, decimals)}%` : `${formatAmount(v, decimals)}%`;
}

export const signedPercent = (ratio: number) =>
  `${ratio > 0 ? '+' : ratio < 0 ? '−' : ''}${Math.abs(ratio * 100).toFixed(1)}%`;

export const formatRate = (r: number) =>
  r >= 100 ? r.toFixed(1) : r >= 1 ? r.toFixed(2) : r >= 0.01 ? r.toFixed(3) : r.toPrecision(2);

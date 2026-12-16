import {
  canonical,
  EXPIRY_GAP_SECONDS,
  formats,
  isAmount,
  isPublicKey,
  isServerUrl,
  type Fields,
} from '@/core';
import { fromBase64Url, toBase64Url } from './base64url';

/** The deal link of frontend.md 8.1. The maker locks `give_*` first and wants `get_*` back. */
export type DealLink = {
  v: '1';
  give_economy: string;
  give_home: string;
  give_amount: string;
  get_economy: string;
  get_home: string;
  get_amount: string;
  maker: string;
  taker: string;
  maker_expires: string;
  taker_expires_max: string;
  hashlock: string;
  maker_lock: string;
};

const FIELDS: (keyof DealLink)[] = [
  'v',
  'give_economy',
  'give_home',
  'give_amount',
  'get_economy',
  'get_home',
  'get_amount',
  'maker',
  'taker',
  'maker_expires',
  'taker_expires_max',
  'hashlock',
  'maker_lock',
];

export function validateDeal(d: Record<string, unknown>): DealLink {
  const need = (ok: boolean, what: string) => {
    if (!ok) throw new Error(`This deal link is damaged: ${what}`);
  };
  need(
    Object.keys(d).length === FIELDS.length && FIELDS.every((k) => typeof d[k] === 'string'),
    'fields are missing',
  );
  const s = d as DealLink;
  need(s.v === '1', 'unknown version');
  need(formats.hash.test(s.give_economy) && formats.hash.test(s.get_economy), 'economy id');
  need(s.give_economy !== s.get_economy, 'both sides are the same economy');
  need(isServerUrl(s.give_home) && isServerUrl(s.get_home), 'server address');
  need(isAmount(s.give_amount) && isAmount(s.get_amount), 'amount');
  need(isPublicKey(s.maker) && isPublicKey(s.taker) && s.maker !== s.taker, 'public key');
  need(formats.time.test(s.maker_expires) && formats.time.test(s.taker_expires_max), 'expiry');
  need(Number(s.taker_expires_max) === Number(s.maker_expires) - EXPIRY_GAP_SECONDS, 'expiry gap');
  need(formats.hash.test(s.hashlock), 'hashlock');
  need(formats.hash.test(s.maker_lock), 'lock id');
  return s;
}

export const dealJson = (d: DealLink) => canonical(d as unknown as Fields);
export const encodeDeal = (d: DealLink) => toBase64Url(dealJson(validateDeal(d)));
export const dealLink = (d: DealLink) => `logoswallet://deal/${encodeDeal(d)}`;

export function decodeDeal(data: string): DealLink {
  const json = fromBase64Url(data);
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    throw new Error('This deal link is damaged');
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed))
    throw new Error('This deal link is damaged');
  const deal = validateDeal(parsed as Record<string, unknown>);
  if (dealJson(deal) !== json) throw new Error('This deal link is damaged');
  return deal;
}

import { generateKeyPair } from '@/core';
import { amountSchema } from '@/shared/forms/schemas';
import { decodeDeal, encodeDeal, type DealLink } from '../deal';
import { initials, percent, shortKey, signed } from '../format';
import { layoutFor } from '../layout';
import { economyLink, parseLink, payLink } from '../links';
import { ago, dayGroup, duration, noteServerClock, now, serverNow, serverTime } from '../time';

const ID = 'a'.repeat(64);
const HOME = 'https://a.example.com/magic/modules/logos/v1';
const [alice, bob] = [generateKeyPair().publicKey, generateKeyPair().publicKey];
const deal: DealLink = {
  v: '1',
  give_economy: ID,
  give_home: HOME,
  give_amount: '10000',
  get_economy: 'b'.repeat(64),
  get_home: 'https://b.example.com/v1',
  get_amount: '5000',
  maker: alice,
  taker: bob,
  maker_expires: '1800003600',
  taker_expires_max: '1800000000',
  hashlock: 'c'.repeat(64),
  maker_lock: 'd'.repeat(64),
};

describe('links', () => {
  it('round-trips economy, payment and deal links, with keys that hold + and /', () => {
    expect(parseLink(economyLink(ID, HOME))).toEqual({ kind: 'economy', id: ID, server: HOME });
    expect(parseLink(payLink({ key: alice, economy: ID, amount: '1250' }))).toEqual({
      kind: 'pay',
      key: alice,
      economy: ID,
      amount: '1250',
    });
    const data = encodeDeal(deal);
    expect(data).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(parseLink(`logoswallet://deal/${data}`)).toEqual({ kind: 'deal', data, deal });
    expect(parseLink(alice)).toEqual({ kind: 'key', key: alice });
  });
  it.each([
    ['http server', economyLink(ID, 'http://a.example.com/v1')],
    ['bad id', economyLink('abc', HOME)],
    ['zero amount', payLink({ key: alice, economy: ID, amount: '0' })],
    ['negative amount', payLink({ key: alice, economy: ID, amount: '-5' })],
    ['not a key', payLink({ key: 'x', economy: ID })],
    ['bad escape', 'logoswallet://pay?key=%E0%A4%A'],
    ['a website', 'https://example.com'],
  ])('refuses a link with a %s', (_n, link) => expect(parseLink(link)).toBeUndefined());
  it.each([
    ['an expiry gap that is too short', { taker_expires_max: '1800003000' }],
    ['the same economy twice', { get_economy: ID }],
    ['a bad amount', { give_amount: '1.5' }],
    ['one person on both sides', { taker: alice }],
    ['no lock', { maker_lock: '' }],
  ])('refuses a deal with %s', (_n, change) =>
    expect(() => encodeDeal({ ...deal, ...change })).toThrow(/damaged/),
  );
  it('refuses a deal that is not canonical or has extra fields', () => {
    const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
    expect(() => decodeDeal(b64(deal))).toThrow();
    expect(() => decodeDeal(b64({ ...deal, extra: '1' }))).toThrow();
  });
});

it('turns typed amounts into smallest units', () => {
  const s = amountSchema(2, { max: 100000n, maxMessage: 'More than you have' });
  expect(s.parse('12.5')).toBe('1250');
  expect(s.parse('1,000')).toBe('100000');
  expect(s.parse('007')).toBe('700');
  for (const bad of ['', '0', '0.00', '1.234', 'x', '1000.01']) expect(s.safeParse(bad).success).toBe(false);
});

it('formats signs, shares, keys and names', () => {
  expect([signed(1250n, 2), signed(-1250n, 2), signed(0n, 2)]).toEqual(['+12.50', '−12.50', '0.00']);
  expect(percent(5000n, 120000n)).toBe('4.1%');
  expect(shortKey(alice)).toBe(`MFkwEw…${alice.slice(-6, -2)}`);
  expect([initials("Bob's Bakery"), initials('Harbor'), initials('')]).toEqual(['BB', 'HA', '?']);
});

it('says times the way design.md does', () => {
  const t = Math.floor(new Date(2026, 11, 16, 12).getTime() / 1000);
  expect([ago(t - 5, t), ago(t - 120, t), ago(t - 7200, t), ago(t - 7 * 86400, t)]).toEqual([
    'just now',
    '2 min ago',
    '2 h ago',
    'Wed 09 Dec',
  ]);
  expect([duration(20400), duration(720), duration(6 * 86400)]).toEqual(['5 h 40 m', '12 min', '6 days']);
  expect([dayGroup(t, t), dayGroup(t - 86400, t), dayGroup(undefined, t)]).toEqual([
    'Today',
    'Yesterday',
    'Earlier',
  ]);
  expect(serverTime('2026-12-01 10:00:00')).toBe(1796119200);
});

it('picks the layout for every window', () => {
  expect(layoutFor(390, 844, 1, null)).toMatchObject({ size: 'compact', rail: false, dual: false });
  expect(layoutFor(820, 1180, 1, null)).toMatchObject({ size: 'medium', rail: true });
  expect(layoutFor(1366, 1024, 1.3, null)).toMatchObject({ size: 'expanded', rail: true, largeText: true });
  expect(layoutFor(1108, 720, 1, { status: 'partiallyOpen' })).toMatchObject({ dual: true, rail: false });
  expect(layoutFor(900, 1080, 1, { status: 'fullyOpen' })).toMatchObject({ dual: false, rail: true });
});

it('reads a server’s clock from its Date header, and knows nothing before it answered', () => {
  const s = 'https://clock.example.com/magic/modules/logos/v1';
  expect(serverNow(s)).toBeUndefined();
  noteServerClock(s, new Date(Date.now() - 3600_000).toUTCString());
  expect(Math.abs((serverNow(s) as number) - (now() - 3600))).toBeLessThanOrEqual(1);
  noteServerClock(s, 'not a date');
  expect(Math.abs((serverNow(s) as number) - (now() - 3600))).toBeLessThanOrEqual(1);
});

import { readFileSync } from 'node:fs';
import { http, HttpResponse } from 'msw';
import { palettes } from '@/shared/ui/theme';
import { A, B, empty, refuse, server } from '@/test/server';
import { clientFor, parseResponse, write } from '../client';
import { BlockedEconomyError, LogosError, NotHomeError } from '../errors';
import { logos } from '../logos';

const home = { name: 'Harbor Market', home: A, status: 'ok' as const };

it('keeps numbers above 2^53 exact, as strings', () => {
  expect(parseResponse('{"supply":9223372036854775807,"elder":true,"x":null}')).toEqual({
    supply: '9223372036854775807',
    elder: true,
    x: null,
  });
});
it('gives a lock’s numbers as strings, so the counter-lock check can pass', async () => {
  const [lock] = await logos.locks(A, { limit: 1 });
  expect(lock).toMatchObject({ amount: '600', counter_amount: '300', expires: '1797399839' });
});
it('reads an empty body as an empty list, and an unknown wallet as none', async () => {
  expect(await logos.proposals(A, 'pending')).toEqual([]);
  expect(await logos.wallet(A, 'nobody')).toBeUndefined();
});
it('writes only to the home, and never to an economy that failed a check', async () => {
  let posts = 0;
  server.use(
    http.post(`${B}/transfers`, () => HttpResponse.json({ n: ++posts })),
    http.post(`${A}/transfers`, () => HttpResponse.json({ n: ++posts })),
  );
  await expect(write(home, 'transfers', {}, B)).rejects.toThrow(NotHomeError);
  await expect(write({ ...home, status: 'alert' }, 'transfers', {})).rejects.toThrow(BlockedEconomyError);
  expect(posts).toBe(0);
  await write(home, 'transfers', {});
  expect(posts).toBe(1);
});
it('never sends a failed write again', async () => {
  let posts = 0;
  server.use(http.post(`${A}/transfers`, () => (posts++, HttpResponse.error())));
  await expect(write(home, 'transfers', {})).rejects.toMatchObject({ kind: 'network' });
  expect(posts).toBe(1);
});
it.each([
  [400, 'Bad signature', 'bad-request', /The server refused this: Bad signature/],
  [403, '', 'forbidden', /Only elders/],
  [404, 'Lock does not exist', 'not-found', /Lock does not exist/],
  [409, 'Wrong nonce, expected 5', 'conflict', /old number/],
  [429, '', 'rate-limit', /Too many requests to evangeline-team/],
  [522, '', 'network', /had a problem/],
])('maps %s to words', async (status, message, kind, words) => {
  server.use(http.get(`${A}/stats`, () => refuse(status, message)));
  const e = await logos.stats(A).catch((x: unknown) => x as LogosError);
  expect(e).toMatchObject({ kind });
  expect((e as LogosError).message).toMatch(words);
});
it('refuses an answer with the wrong shape', async () => {
  server.use(http.get(`${A}/economy`, () => empty()));
  await expect(logos.economy(A)).rejects.toMatchObject({ kind: 'response' });
});
it('accepts only LOGOS server addresses', () => expect(() => clientFor('http://localhost/x')).toThrow());

it('the script palette equals the tokens in global.css', () => {
  const css = readFileSync('global.css', 'utf8');
  const [light, dark] = css.split('.dark:root');
  const squash = (s: string) => s.toLowerCase().replace(/\s/g, '');
  for (const [text, palette] of [
    [light, palettes.light],
    [dark, palettes.dark],
  ] as const)
    for (const [k, v] of Object.entries(palette))
      expect(`${k}: ${squash(new RegExp(`--${k}:([^;]+);`).exec(text)?.[1] ?? '')}`).toBe(
        `${k}: ${squash(v)}`,
      );
});

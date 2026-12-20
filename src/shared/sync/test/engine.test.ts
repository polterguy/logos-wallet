import { http, HttpResponse } from 'msw';
import { getEconomy, listEntries } from '@/shared/db/economies';
import { A, B, ECONOMY_A, ECONOMY_B, entriesOf, server } from '@/test/server';
import {
  addEconomy,
  findEconomy,
  forgetStates,
  fullCheck,
  LedgerAlertError,
  syncEconomy,
  UnsupportedEconomyError,
  verifiedState,
} from '../engine';

const add = async () => addEconomy(await findEconomy(ECONOMY_A, A), A);
const ledger = (entries: unknown[]) =>
  http.get(`${A}/ledger`, ({ request }) => {
    const q = new URL(request.url).searchParams;
    const after = Number(q.get('after'));
    return HttpResponse.json(
      (entries as { sequence: number }[]).filter((e) => e.sequence > after).slice(0, Number(q.get('limit'))),
    );
  });
const economyWith = (patch: object) => {
  const { responses } = jest.requireActual<{ responses: { economy: { body: string } } }>(
    '@/shared/api/fixtures/server-a.json',
  );
  return http.get(`${A}/economy`, () =>
    HttpResponse.json({ ...JSON.parse(responses.economy.body), ...patch }),
  );
};

it('replays both live ledgers to the servers’ exact state hashes', async () => {
  const { economy, added } = await add();
  expect(added).toBe(10);
  expect(economy).toMatchObject({
    symbol: 'TEST',
    precision: 2,
    home: A,
    head_seq: '9',
    status: 'ok',
    trusted_from: 'genesis',
  });
  expect(economy.state_hash).toBe('21efaa97539a2f12a38bc71614f0d44ef3074d4dedc86ab8cf8892d9676cc1a9');
  const b = await addEconomy(await findEconomy(ECONOMY_B, B), B);
  expect(b.economy.state_hash).toBe('8d6d6c9ddc87d73a6424e59cc4646f581fdfbe5305d4f589d9570ce7529b49eb');
});

it('refuses a server whose genesis is not the id the person gave', async () => {
  await expect(findEconomy(ECONOMY_B, A)).rejects.toThrow(/different economy/);
  server.use(economyWith({ id: ECONOMY_B }));
  await expect(findEconomy(ECONOMY_B, A)).rejects.toThrow(/doesn't hash/);
});

it('continues from the stored state without replaying again', async () => {
  await add();
  forgetStates();
  expect(verifiedState(ECONOMY_A)?.head.sequence).toBe(9n);
  expect((await syncEconomy(ECONOMY_A)).added).toBe(0);
});

it.each([
  ['an amount', (e: { payload: string }) => ({ ...e, payload: e.payload.replace('"1250"', '"9250"') })],
  ['a hash', (e: { hash: string }) => ({ ...e, hash: `0${e.hash.slice(1)}` })],
  [
    'a signature',
    (e: { signatures: string }) => ({ ...e, signatures: e.signatures.replace(/MEUCIQ/, 'MEUCIR') }),
  ],
])('stops on a ledger with %s changed, and adds nothing', async (_n, tamper) => {
  server.use(ledger(entriesOf('a').map((e, i) => (i === 2 ? tamper(e as never) : e))));
  await expect(add()).rejects.toThrow(LedgerAlertError);
  expect(getEconomy(ECONOMY_A)).toBeUndefined();
  expect(listEntries(ECONOMY_A)).toHaveLength(0);
});

it('raises the alert when history changes under a head we accepted, and keeps what it had', async () => {
  await add();
  const other = entriesOf('b');
  server.use(ledger(entriesOf('a').map((e, i) => (i >= 7 ? { ...other[7], sequence: i } : e))));
  const e = await syncEconomy(ECONOMY_A).catch((x: unknown) => x);
  expect(e).toBeInstanceOf(LedgerAlertError);
  expect((e as LedgerAlertError).detail).toMatchObject({ entry: '7', matchesTo: '6' });
  expect(getEconomy(ECONOMY_A)).toMatchObject({ status: 'alert', head_seq: '9' });
  expect(listEntries(ECONOMY_A)).toHaveLength(10);
});

it('raises the alert when the ledger gets shorter', async () => {
  await add();
  server.use(economyWith({ sequence: 5 }));
  await expect(syncEconomy(ECONOMY_A)).rejects.toThrow(/shorter/);
  expect(getEconomy(ECONOMY_A)?.status).toBe('alert');
});

it('raises the alert when the server’s state does not follow from its ledger', async () => {
  const { responses } = jest.requireActual<{ responses: { state: { body: string } } }>(
    '@/shared/api/fixtures/server-a.json',
  );
  server.use(
    http.get(`${A}/state`, () =>
      HttpResponse.json({ ...JSON.parse(responses.state.body), state_hash: 'f'.repeat(64) }),
    ),
  );
  await expect(add()).rejects.toThrow(/balances don't follow/);
});

it('marks an economy unsupported on an unknown entry type, and never skips it', async () => {
  const { canonical, entryHash, sha256 } = jest.requireActual<typeof import('@/core')>('@/core');
  await add();
  const head = entriesOf('a')[9];
  const payload = canonical({ economy: ECONOMY_A, type: 'future.thing' });
  const operation = sha256(payload);
  const next = {
    sequence: 10,
    previous: head.hash,
    operation,
    type: 'future.thing',
    algorithm: 'ES256',
    payload,
    signatures: '[]',
    hash: entryHash(ECONOMY_A, operation, head.hash, '10', '[]'),
  };
  server.use(ledger([...entriesOf('a'), next]), economyWith({ sequence: 10 }));
  await expect(syncEconomy(ECONOMY_A)).rejects.toThrow(UnsupportedEconomyError);
  expect(getEconomy(ECONOMY_A)).toMatchObject({ status: 'unsupported', head_seq: '9' });
});

it('a full check starts again from the first entry', async () => {
  await add();
  expect((await fullCheck(ECONOMY_A)).added).toBe(10);
});

it('a server that does not answer is not an alert', async () => {
  await add();
  server.use(http.get(`${A}/economy`, () => HttpResponse.error()));
  await expect(syncEconomy(ECONOMY_A)).rejects.toThrow(/didn't answer/);
  expect(getEconomy(ECONOMY_A)?.status).toBe('ok');
});

it('removes an economy, but never while a trade still runs through it', async () => {
  const { insertTrade, updateTrade } =
    jest.requireActual<typeof import('@/shared/db/trades')>('@/shared/db/trades');
  const { leaveEconomy } = jest.requireActual<typeof import('../engine')>('../engine');
  await add();
  insertTrade({
    hashlock: 'c'.repeat(64),
    deal: '{}',
    role: 'maker',
    my_lock: 'd'.repeat(64),
    their_lock: null,
    my_economy: ECONOMY_A,
    their_economy: ECONOMY_B,
    status: 'waiting',
  });
  expect(() => leaveEconomy(ECONOMY_A)).toThrow(/still open/);
  expect(getEconomy(ECONOMY_A)).toBeDefined();
  updateTrade('c'.repeat(64), { status: 'complete' });
  leaveEconomy(ECONOMY_A);
  expect(getEconomy(ECONOMY_A)).toBeUndefined();
  expect(listEntries(ECONOMY_A)).toHaveLength(0);
});

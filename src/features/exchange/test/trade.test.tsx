import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import { http, HttpResponse } from 'msw';
import { createSecret, generateKeyPair, hashlockOf, payloads, type KeyPair } from '@/core';
import { CheckLockScreen, TradeScreen } from '..';
import {
  adoptStrayLocks,
  advance,
  claimAsMaker,
  lockFirst,
  lockSecond,
  nextStep,
  prepareDeal,
  prepareSecondLock,
  recoverTrades,
} from '../lib/engine';
import { getEconomy, type EconomyRow } from '@/shared/db/economies';
import { getTrade, listTrades } from '@/shared/db/trades';
import { hasSecret } from '@/shared/keys';
import { encodeDeal, type DealLink } from '@/shared/lib/deal';
import {
  addEconomy,
  findEconomy,
  pairTrades,
  readBook,
  rememberRestored,
  syncEconomy,
  verifiedState,
  type LedgerLock,
} from '@/shared/sync';
import { TestLedger } from '@/test/ledger-builder';
import { items } from '@/test/mocks/keychain';
import { renderApp, setUp } from '@/test/render';
import { serve, type Served } from '@/test/serve';
import { refuse, server } from '@/test/server';

const A = 'https://alpha.example.com/magic/modules/logos/v1';
const B = 'https://beta.example.com/magic/modules/logos/v1';
const now = () => Math.floor(Date.now() / 1000);

/** The write side of a LOGOS server: it enforces expiry and secrets the way the real one does. */
function writes(l: TestLedger, log: string[], watches: object[]) {
  const reply = (extra: object) =>
    HttpResponse.json({ ...extra, sequence: l.entries.length - 1, hash: l.state.head.hash });
  return [
    http.get(`${l.server}/locks`, ({ request }) => {
      const q = new URL(request.url).searchParams;
      const ended = new Map(
        l.entries
          .filter((e) => /claim|refund/.test(e.type ?? ''))
          .map((e) => [
            JSON.parse(e.payload).lock as string,
            JSON.parse(e.payload) as Record<string, string>,
          ]),
      );
      const all = l.entries
        .filter((e) => e.type === 'exchange.lock')
        .map((e) => {
          const p = JSON.parse(e.payload) as Record<string, string>;
          const end = ended.get(e.operation);
          return {
            ...p,
            id: e.operation,
            amount: Number(p.amount),
            expires: Number(p.expires),
            counter_amount: Number(p.counter_amount),
            status: !end ? 'locked' : end.secret ? 'claimed' : 'refunded',
            secret: end?.secret ?? null,
          };
        })
        .filter(
          (x) =>
            (!q.get('id') || x.id === q.get('id')) &&
            (!q.get('hashlock') || (x as unknown as { hashlock: string }).hashlock === q.get('hashlock')),
        );
      return all.length ? HttpResponse.json(all) : new HttpResponse('');
    }),
    http.post(`${l.server}/locks`, async ({ request }) => {
      const { signature: _s, ...f } = (await request.json()) as Record<string, string>;
      log.push('lock');
      const b = payloads.lock({ economy: l.id, ...f } as never);
      const signer = keys.get(f.sender) as KeyPair;
      l.push(b, [signer]);
      return reply({ lock: b.id });
    }),
    http.post(`${l.server}/claims`, async ({ request }) => {
      const { lock, secret } = (await request.json()) as Record<string, string>;
      log.push(`claim ${l.state.genesis.symbol}`);
      const open = l.state.locks.get(lock);
      if (!open) return refuse(409, 'Lock is already claimed');
      if (hashlockOf(secret) !== open.hashlock)
        return refuse(400, "Secret does not match the lock's hashlock");
      if (Number(open.expires) <= now()) return refuse(409, 'Lock has expired, it can only be refunded');
      const b = payloads.claim({ economy: l.id, lock, secret, time: String(now()) });
      l.push(b, []);
      return reply({ lock, status: 'claimed', paid: open.amount, operation: b.id });
    }),
    http.post(`${l.server}/refunds`, async ({ request }) => {
      const { lock } = (await request.json()) as Record<string, string>;
      log.push(`refund ${l.state.genesis.symbol}`);
      if (Number(l.state.locks.get(lock)?.expires) > now()) return refuse(409, 'Lock has not expired yet');
      const b = payloads.refund({ economy: l.id, lock, time: String(now()) });
      l.push(b, []);
      return reply({ lock, status: 'refunded', operation: b.id });
    }),
    http.post(`${l.server}/watches`, async ({ request }) => {
      watches.push({ relay: l.server, ...((await request.json()) as object) });
      return HttpResponse.json({
        id: watches.length,
        status: 'watching',
        claim_lock: 'a'.repeat(64),
        claim_expires: 1,
      });
    }),
  ];
}
const keys = new Map<string, KeyPair>();

/** Two economies with both people in each. The phone belongs to `who`. */
async function market(who: 'alice' | 'bob', o: Served = {}) {
  const [alpha, beta] = [new TestLedger(A, 'ALPHA'), new TestLedger(B, 'BETA')];
  const [alice, bob] = [generateKeyPair(), generateKeyPair()];
  for (const k of [alice, bob]) keys.set(k.publicKey, k);
  for (const l of [alpha, beta]) for (const k of [alice, bob]) l.wallet(k);
  alpha.transfer(alpha.founder, alice.publicKey, '100000');
  beta.transfer(beta.founder, bob.publicKey, '100000');
  const log: string[] = [];
  const watches: object[] = [];
  server.use(
    ...writes(alpha, log, watches),
    ...writes(beta, log, watches),
    ...serve(alpha, who === 'bob' ? o : {}),
    ...serve(beta, who === 'alice' ? o : {}),
  );
  const me = who === 'alice' ? alice : bob;
  await setUp(me, { id: alpha.id, server: A });
  await addEconomy(await findEconomy(beta.id, B), B);
  const terms = () => ({
    give: getEconomy(alpha.id) as EconomyRow,
    get: getEconomy(beta.id) as EconomyRow,
    giveAmount: '10000',
    getAmount: '5000',
    other: bob.publicKey,
    expires: now() + 6 * 3600,
  });
  /** Alice's half, made outside the app, for tests where the phone is Bob's. */
  const aliceLocks = (change: Partial<Parameters<typeof payloads.lock>[0]> = {}) => {
    const s = createSecret();
    const expires = String(now() + 6 * 3600);
    const b = payloads.lock({
      economy: alpha.id,
      sender: alice.publicKey,
      recipient: bob.publicKey,
      amount: '10000',
      nonce: '1',
      hashlock: s.hashlock,
      expires,
      counter_economy: beta.id,
      counter_server: B,
      counter_amount: '5000',
      ...change,
    });
    alpha.push(b, [alice]);
    const deal: DealLink = {
      v: '1',
      give_economy: alpha.id,
      give_home: A,
      give_amount: '10000',
      get_economy: beta.id,
      get_home: B,
      get_amount: '5000',
      maker: alice.publicKey,
      taker: bob.publicKey,
      maker_expires: expires,
      taker_expires_max: String(Number(expires) - 3600),
      hashlock: s.hashlock,
      maker_lock: b.id,
    };
    return { ...s, deal, lock: b.id };
  };
  const bobLocks = (deal: DealLink, change: Partial<Parameters<typeof payloads.lock>[0]> = {}) => {
    const b = payloads.lock({
      economy: beta.id,
      sender: bob.publicKey,
      recipient: alice.publicKey,
      amount: '5000',
      nonce: '1',
      hashlock: deal.hashlock,
      expires: deal.taker_expires_max,
      counter_economy: alpha.id,
      counter_server: A,
      counter_amount: '10000',
      ...change,
    });
    beta.push(b, [bob]);
    return b.id;
  };
  const balance = (l: TestLedger, k: KeyPair) => l.state.wallets.get(k.publicKey)?.balance;
  return { alpha, beta, alice, bob, log, watches, terms, aliceLocks, bobLocks, balance };
}
const later = (seconds: number) => {
  const at = Date.now() + seconds * 1000;
  jest.spyOn(Date, 'now').mockImplementation(() => at);
};
afterEach(() => jest.restoreAllMocks());

describe('maker', () => {
  it('saves the secret before it locks, then claims both sides in one go', async () => {
    const m = await market('alice');
    const draft = await prepareDeal(m.terms());
    expect(hasSecret(draft.deal.hashlock)).toBe(true);
    expect(m.log).toEqual([]);
    expect(JSON.stringify(draft)).not.toContain(items.get(`logos.secret.${draft.deal.hashlock}`)?.password);
    await lockFirst(draft);
    expect(await advance(draft.deal.hashlock)).toBe('waiting');
    m.bobLocks(draft.deal);
    expect(await advance(draft.deal.hashlock)).toBe('claimable');
    expect((await claimAsMaker(draft.deal.hashlock)).status).toBe('complete');
    expect(m.log).toEqual(['lock', 'claim BETA', 'claim ALPHA']);
    expect([m.balance(m.beta, m.alice), m.balance(m.alpha, m.bob)]).toEqual([5000n, 10000n]);
    expect(
      pairTrades(
        readBook(getEconomy(m.alpha.id) as EconomyRow),
        readBook(getEconomy(m.beta.id) as EconomyRow),
      ),
    ).toMatchObject([{ give: 10000n, get: 5000n }]);
  });

  it.each([
    ['too little', { amount: '4999' }],
    ['another wallet', { recipient: 'founder' }],
    ['a different counter amount', { counter_amount: '9999' }],
    ['another server', { counter_server: 'https://copy.example.com/v1' }],
    ['an expiry past the agreed one', { expires: 'late' }],
    ['an expiry too soon', { expires: 'soon' }],
  ])('never reveals the secret for a lock with %s', async (_n, change) => {
    const m = await market('alice');
    const draft = await prepareDeal(m.terms());
    await lockFirst(draft);
    const c = { ...change } as Record<string, string>;
    if (c.recipient) c.recipient = m.beta.founder.publicKey;
    if (c.expires) c.expires = String(c.expires === 'late' ? Number(draft.deal.maker_expires) : now() + 300);
    m.bobLocks(draft.deal, c);
    expect(await advance(draft.deal.hashlock)).toBe('waiting');
    await expect(claimAsMaker(draft.deal.hashlock)).rejects.toThrow();
    expect(m.log).toEqual(['lock']);
  });

  it('gets its money back when nobody locks', async () => {
    const m = await market('alice');
    const draft = await prepareDeal(m.terms());
    await lockFirst(draft);
    later(6 * 3600 + 60);
    expect(await advance(draft.deal.hashlock)).toBe('refunded');
    expect(m.balance(m.alpha, m.alice)).toBe(100000n);
  });

  it('refuses to start while the other economy has a pending mint', async () => {
    const o: Served = { proposals: [] };
    const m = await market('alice', o);
    const p = m.beta.propose({ type: 'mint', amount: '1', recipient: m.bob.publicKey });
    o.proposals?.push({
      id: p.id,
      type: 'mint',
      payload: p.payload,
      proposer: m.beta.founder.publicKey,
      signature: 'x',
      elders_version: 1,
      expires: now() + 999,
      status: 'pending',
      created: null,
    });
    await expect(prepareDeal(m.terms())).rejects.toThrow(/pending mint/);
    expect([...items.keys()].filter((k) => k.startsWith('logos.secret'))).toEqual([]);
  });

  it('keeps the trade when the server goes silent, and finds the lock later', async () => {
    const m = await market('alice');
    const draft = await prepareDeal(m.terms());
    let down = true;
    server.use(
      http.post(`${A}/locks`, () => (m.alpha.push(draft.built, [m.alice]), HttpResponse.error())),
      http.get(`${A}/economy`, () => (down ? HttpResponse.error() : HttpResponse.json(m.alpha.info()))),
    );
    await expect(lockFirst(draft)).rejects.toThrow(/can't tell yet/);
    expect(getTrade(draft.deal.hashlock)?.status).toBe('preparing');
    expect(hasSecret(draft.deal.hashlock)).toBe(true);
    down = false;
    expect(await advance(draft.deal.hashlock)).toBe('waiting');
  });

  it('keeps the trade and its secret when the lock was accepted and the server then went down', async () => {
    const m = await market('alice');
    const draft = await prepareDeal(m.terms());
    let down = false;
    server.use(
      http.post(`${A}/locks`, () => {
        const e = m.alpha.push(draft.built, [m.alice]);
        down = true;
        return HttpResponse.json({ lock: e.operation, sequence: e.sequence, hash: e.hash });
      }),
      http.get(`${A}/economy`, () => (down ? HttpResponse.error() : HttpResponse.json(m.alpha.info()))),
    );
    await expect(lockFirst(draft)).rejects.toThrow(/can't tell yet/);
    expect(getTrade(draft.deal.hashlock)?.status).toBe('preparing');
    expect(hasSecret(draft.deal.hashlock)).toBe(true);
    down = false;
    expect(await advance(draft.deal.hashlock)).toBe('waiting');
  });

  it('forgets the trade when the lock was certainly refused', async () => {
    const m = await market('alice');
    const draft = await prepareDeal(m.terms());
    server.use(http.post(`${A}/locks`, () => refuse(409, 'Insufficient funds')));
    await expect(lockFirst(draft)).rejects.toThrow();
    expect(listTrades()).toEqual([]);
  });

  it('finds a lock the server took while it said no, and gets the money back', async () => {
    const m = await market('alice');
    const draft = await prepareDeal(m.terms());
    server.use(
      http.post(
        `${A}/locks`,
        () => (m.alpha.push(draft.built, [m.alice]), refuse(409, 'Insufficient funds')),
      ),
    );
    await expect(lockFirst(draft)).rejects.toThrow();
    expect(listTrades()).toEqual([]);
    await syncEconomy(m.alpha.id);
    adoptStrayLocks();
    expect(getTrade(draft.deal.hashlock)).toMatchObject({ role: 'maker', my_lock: draft.built.id });
    later(6 * 3600 + 60);
    expect(await advance(draft.deal.hashlock)).toBe('refunded');
    expect(m.balance(m.alpha, m.alice)).toBe(100000n);
  });

  it('rebuilds an open trade from a restored backup', async () => {
    const m = await market('alice');
    const { deal, hashlock, lock } = m.aliceLocks();
    await addEconomy(await findEconomy(m.alpha.id, A), A);
    rememberRestored([], [{ hashlock, economy: m.alpha.id, lock }]);
    recoverTrades();
    expect(JSON.parse(getTrade(hashlock)?.deal ?? '{}')).toEqual(deal);
    recoverTrades();
    expect(listTrades()).toHaveLength(1);
  });
});

describe('taker', () => {
  it('locks only after every check, registers both relays, and collects without a key', async () => {
    const m = await market('bob');
    const a = m.aliceLocks();
    const { built, report } = await prepareSecondLock(a.deal);
    expect(report.ok).toBe(true);
    expect(Number(built.fields.expires)).toBe(Number(a.deal.maker_expires) - 3600);
    await lockSecond(a.deal, built);
    expect(m.watches).toEqual(
      [A, B].map((relay) => ({
        relay,
        watch_server: B,
        watch_lock: built.id,
        claim_server: A,
        claim_lock: a.lock,
      })),
    );
    expect(await advance(a.hashlock)).toBe('waiting');
    // Alice claims on BETA, which publishes the secret.
    m.beta.push(
      payloads.claim({ economy: m.beta.id, lock: built.id, secret: a.secret, time: String(now()) }),
      [],
    );
    items.clear();
    expect(await advance(a.hashlock)).toBe('complete');
    expect(m.balance(m.alpha, m.bob)).toBe(10000n);
  });

  it.each([
    ['less than agreed', { amount: '9000' }, /90\.00 ALPHA, not the 100\.00 ALPHA/],
    ['someone else', { recipient: 'founder' }, /different wallet/],
    ['a higher price', { counter_amount: '6000' }, /60\.00 BETA from you, not the 50\.00/],
    ['another economy', { counter_economy: 'e'.repeat(64) }, /different economy or server/],
  ])('shows no Lock button when their lock names %s', async (_n, change, words) => {
    const m = await market('bob');
    const c = { ...change } as Record<string, string>;
    if (c.recipient) c.recipient = m.alpha.founder.publicKey;
    const { deal } = m.aliceLocks(c);
    await renderApp(<CheckLockScreen data={encodeDeal(deal)} />);
    expect(await screen.findByText(words)).toBeTruthy();
    expect(screen.getByText('You can’t lock against this')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Lock/ })).toBeNull();
    await expect(prepareSecondLock(deal)).rejects.toThrow();
    expect(m.log).toEqual([]);
  });

  it('refuses a lock read from a server that is not the home', async () => {
    const m = await market('bob');
    const { deal } = m.aliceLocks();
    await expect(
      prepareSecondLock({ ...deal, give_home: 'https://copy.example.com/magic/modules/logos/v1' }),
    ).rejects.toThrow(/not .* home/);
  });

  it('locks through the screen and opens the trade', async () => {
    const m = await market('bob');
    const { deal } = m.aliceLocks();
    await renderApp(<CheckLockScreen data={encodeDeal(deal)} />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Lock 50.00 BETA' }));
    await fireEvent.press(await screen.findByTestId('confirm-sign'));
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith(`/exchange/trade/${deal.hashlock}`));
    expect(verifiedState(m.beta.id)?.locks.size).toBe(1);
  });

  it('says so, and keeps the evidence, when only one side settled', async () => {
    const m = await market('bob');
    const a = m.aliceLocks();
    const { built } = await prepareSecondLock(a.deal);
    await lockSecond(a.deal, built);
    m.beta.push(
      payloads.claim({ economy: m.beta.id, lock: built.id, secret: a.secret, time: String(now()) }),
      [],
    );
    later(6 * 3600 + 60);
    expect(await advance(a.hashlock)).toBe('one_sided');
    await act(async () => void (await renderApp(<TradeScreen hashlock={a.hashlock} />)));
    expect(await screen.findByText('Settled on one side only')).toBeTruthy();
    expect(screen.getByText('Evidence kept on this phone')).toBeTruthy();
  });
});

describe('nextStep', () => {
  const lock = (status: LedgerLock['status'], expires: number) =>
    ({ status, expires: String(expires) }) as LedgerLock;
  it.each([
    ['maker', 'locked', 'claimed', { status: 'waiting', act: 'claim-mine-for-them' }],
    ['maker', 'refunded', 'claimed', { status: 'one_sided' }],
    ['maker', 'refunded', 'refunded', { status: 'refunded' }],
    ['maker', 'claimed', 'claimed', { status: 'complete' }],
    ['taker', 'claimed', 'locked', { status: 'claimable', act: 'claim-theirs' }],
    ['taker', 'claimed', 'refunded', { status: 'one_sided' }],
    ['taker', 'locked', 'locked', { status: 'waiting' }],
  ] as const)('%s, mine %s, theirs %s', (role, mine, theirs, next) =>
    expect(
      nextStep(role, { mine: lock(mine, 200), theirs: lock(theirs, 200) }, { mine: 100, theirs: 100 }, false),
    ).toEqual(next),
  );
  it('decides expiry by the servers’ clocks, and never gives up on a clock it does not know', () => {
    const both = { mine: lock('claimed', 200), theirs: lock('locked', 200) };
    // Whatever this phone's clock says, their server still lets me claim.
    expect(nextStep('taker', both, { theirs: 150 }, false)).toEqual({
      status: 'claimable',
      act: 'claim-theirs',
    });
    expect(nextStep('taker', both, {}, false)).toEqual({ status: 'claimable', act: 'claim-theirs' });
    expect(nextStep('taker', both, { theirs: 250 }, false)).toEqual({ status: 'one_sided' });
    const open = { mine: lock('locked', 200), theirs: lock('locked', 200) };
    expect(nextStep('maker', open, { mine: 150, theirs: 150 }, true)).toEqual({ status: 'claimable' });
    expect(nextStep('maker', open, { theirs: 150 }, false)).toEqual({ status: 'waiting' });
    expect(nextStep('maker', open, { mine: 300, theirs: 300 }, false)).toEqual({
      status: 'waiting',
      act: 'refund-mine',
    });
  });
});

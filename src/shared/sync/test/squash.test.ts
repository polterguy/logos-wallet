import { canonical, entryHash, generateKeyPair, payloads, sha256, sign } from '@/core';
import { getEconomy } from '@/shared/db/economies';
import { TestLedger } from '@/test/ledger-builder';
import { serve } from '@/test/serve';
import { server } from '@/test/server';
import { addEconomy, findEconomy, LedgerAlertError, syncEconomy, verifiedState } from '../engine';
import { parseGenesis } from '../home';

const HOME = 'https://oak.example.com/magic/modules/logos/v1';

function threeElders() {
  const l = new TestLedger(HOME);
  const [mira, tomas] = [l.wallet(), l.wallet()];
  l.execute(l.propose({ type: 'elder.add', elder: mira.publicKey }), [l.founder]);
  l.execute(l.propose({ type: 'elder.add', elder: tomas.publicKey }), [l.founder, mira]);
  l.transfer(l.founder, mira.publicKey, '50000');
  return { l, mira, tomas };
}
const add = async (l: TestLedger) => addEconomy(await findEconomy(l.id, HOME), HOME);

it('continues across a squash from a checkpoint most trusted elders signed', async () => {
  const { l, mira } = threeElders();
  server.use(...serve(l));
  await add(l);
  l.transfer(mira, l.founder.publicKey, '100');
  l.execute(l.propose({ type: 'mint', amount: '5000', recipient: mira.publicKey }), [l.founder, mira]);
  const c = l.checkpoint([l.founder, mira]);
  l.transfer(mira, l.founder.publicKey, '200');
  server.use(...serve(l, { checkpoints: [c], compactedTo: c.sequence }));
  const r = await syncEconomy(l.id);
  expect(r.economy).toMatchObject({
    status: 'ok',
    head_seq: String(l.entries.length - 1),
  });
  expect(r.economy.trusted_from).toBe(
    `checkpoint:${c.sequence}:${c.payload.match(/"ledger_hash":"(\w+)"/)?.[1]}`,
  );
  expect(verifiedState(l.id)?.supply).toBe(12005000n);
});

it('lets a newcomer join after a squash, trusting only elders voted in since genesis', async () => {
  const { l, mira } = threeElders();
  const c = l.checkpoint([l.founder, mira]);
  server.use(...serve(l, { checkpoints: [c], compactedTo: c.sequence }));
  expect((await add(l)).economy.trusted_from).toMatch(`checkpoint:${c.sequence}:`);
});

it('refuses a checkpoint signed by too few elders, or by strangers', async () => {
  const { l } = threeElders();
  for (const signers of [[l.founder], [l.founder, generateKeyPair(), generateKeyPair()]]) {
    const c = l.checkpoint(signers);
    server.use(...serve(l, { checkpoints: [c], compactedTo: c.sequence }));
    await expect(add(l)).rejects.toThrow(/Only 1 of the 3 elders/);
  }
  expect(getEconomy(l.id)).toBeUndefined();
});

it('refuses a checkpoint whose snapshot was changed', async () => {
  const { l, mira } = threeElders();
  const c = l.checkpoint([l.founder, mira]);
  c.snapshot = c.snapshot.replace('"balance":"50000"', '"balance":"90000"');
  server.use(...serve(l, { checkpoints: [c], compactedTo: c.sequence }));
  await expect(add(l)).rejects.toThrow(LedgerAlertError);
});

it('counts a delegate only with the elder’s own signed delegation', async () => {
  const { l, mira } = threeElders();
  const delegate = generateKeyPair();
  const c = l.checkpoint([l.founder]);
  const granted = payloads.delegate({
    economy: l.id,
    wallet: mira.publicKey,
    delegate: delegate.publicKey,
    nonce: '1',
  }).payload;
  c.signatures.push({
    kind: 'checkpoint',
    elder: mira.publicKey,
    signature: sign(c.payload, delegate.privateKey),
  });
  server.use(...serve(l, { checkpoints: [c], compactedTo: c.sequence }));
  await expect(add(l)).rejects.toThrow(/Only 1 of the 3/);
  c.delegations.push({
    kind: 'checkpoint',
    elder: mira.publicKey,
    delegate: delegate.publicKey,
    nonce: 1,
    signature: sign(granted, mira.privateKey),
  });
  expect((await add(l)).economy.status).toBe('ok');
});

it('follows an approved migration to the new home', async () => {
  const { l, mira } = threeElders();
  const NEW = 'https://new-oak.example.com/magic/modules/logos/v1';
  server.use(...serve(l), ...serve(l, { base: NEW }));
  await add(l);
  l.execute(l.propose({ type: 'server.migrate', server: NEW }), [l.founder, mira]);
  const r = await syncEconomy(l.id);
  expect(r.movedTo).toBe(NEW);
  expect(getEconomy(l.id)?.home).toBe(NEW);
});

it('refuses a checkpoint of another history that takes money a wallet never signed away', async () => {
  const { l, mira } = threeElders();
  const shop = l.wallet();
  const fork = { entries: [...l.entries], state: l.state };
  l.transfer(mira, shop.publicKey, '500');
  server.use(...serve(l));
  await add(l);
  expect(verifiedState(l.id)?.wallets.get(shop.publicKey)?.balance).toBe(500n);
  // The server goes back and spends the same nonce elsewhere, and the elders sign what it shows them.
  Object.assign(l, fork);
  l.transfer(mira, l.founder.publicKey, '500');
  l.transfer(l.founder, mira.publicKey, '1');
  const c = l.checkpoint([l.founder, mira]);
  server.use(...serve(l, { checkpoints: [c], compactedTo: c.sequence }));
  await expect(syncEconomy(l.id)).rejects.toThrow(/lost money it never signed away/);
  expect(getEconomy(l.id)?.status).toBe('alert');
  expect(verifiedState(l.id)?.wallets.get(shop.publicKey)?.balance).toBe(500n);
});

it('refuses a checkpoint that does not extend the checkpoint it accepted', async () => {
  const { l, mira } = threeElders();
  const first = l.checkpoint([l.founder, mira]);
  server.use(...serve(l, { checkpoints: [first], compactedTo: first.sequence }));
  await add(l);
  l.transfer(mira, l.founder.publicKey, '100');
  const loose = l.checkpoint([l.founder, mira]);
  server.use(...serve(l, { checkpoints: [first, loose], compactedTo: loose.sequence }));
  await expect(syncEconomy(l.id)).rejects.toThrow(/doesn't include the checkpoint at entry/);

  const { l: l2, mira: mira2 } = threeElders();
  const first2 = l2.checkpoint([l2.founder, mira2]);
  server.use(...serve(l2, { checkpoints: [first2], compactedTo: first2.sequence }));
  await add(l2);
  l2.transfer(mira2, l2.founder.publicKey, '100');
  const chained = l2.checkpoint([l2.founder, mira2], first2.id);
  server.use(...serve(l2, { checkpoints: [first2, chained], compactedTo: chained.sequence }));
  expect((await syncEconomy(l2.id)).economy.status).toBe('ok');
});

it('stops on a signed lock with a value no screen can read, instead of crashing on it', async () => {
  const { l, mira } = threeElders();
  server.use(...serve(l));
  await add(l);
  const payload = canonical({
    amount: '5',
    counter_amount: 'lots',
    counter_economy: l.id,
    counter_server: HOME,
    economy: l.id,
    expires: '1999999999',
    hashlock: 'a'.repeat(64),
    nonce: '1',
    recipient: l.founder.publicKey,
    sender: mira.publicKey,
    type: 'exchange.lock',
  });
  const operation = sha256(payload);
  const signatures = JSON.stringify([{ key: mira.publicKey, signature: sign(payload, mira.privateKey) }]);
  const head = l.entries.at(-1)!;
  const sequence = String(l.entries.length);
  l.entries.push({
    sequence: Number(sequence),
    previous: head.hash,
    operation,
    type: 'exchange.lock',
    algorithm: 'ES256',
    payload,
    signatures,
    hash: entryHash(l.id, operation, head.hash, sequence, signatures),
  });
  await expect(syncEconomy(l.id)).rejects.toThrow(/counter_amount is not a valid amount/);
  expect(getEconomy(l.id)?.status).toBe('alert');
});

it('refuses a genesis whose fields break the protocol', () => {
  const g = JSON.parse(new TestLedger(HOME).entries[0].payload) as Record<string, string>;
  const changes: Record<string, string>[] = [
    { precision: '999999999' },
    { symbol: 'x'.repeat(5000) },
    { extra: 'field' },
  ];
  for (const bad of changes) {
    const payload = canonical({ ...g, ...bad });
    expect(() => parseGenesis(payload, sha256(payload))).toThrow(/genesis/);
  }
});

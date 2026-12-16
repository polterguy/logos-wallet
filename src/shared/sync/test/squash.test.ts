import { generateKeyPair, payloads, sign } from '@/core';
import { getEconomy } from '@/shared/db/economies';
import { TestLedger } from '@/test/ledger-builder';
import { serve } from '@/test/serve';
import { server } from '@/test/server';
import { addEconomy, findEconomy, LedgerAlertError, syncEconomy, verifiedState } from '../engine';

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
    trusted_from: `checkpoint:${c.sequence}`,
  });
  expect(verifiedState(l.id)?.supply).toBe(12005000n);
});

it('lets a newcomer join after a squash, trusting only elders voted in since genesis', async () => {
  const { l, mira } = threeElders();
  const c = l.checkpoint([l.founder, mira]);
  server.use(...serve(l, { checkpoints: [c], compactedTo: c.sequence }));
  expect((await add(l)).economy.trusted_from).toBe(`checkpoint:${c.sequence}`);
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

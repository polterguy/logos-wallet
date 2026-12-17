/**
 * Plays the maker for Maestro's trade journey, with the test founder of economy B and 0.50 TESTB for 1.00 TEST.
 *   npx tsx scripts/test-maker.ts lock <taker key> <file>   locks, then writes the deal link and secret to <file>
 *   npx tsx scripts/test-maker.ts claim <file>              waits for the taker's lock, checks it and claims it
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { parse } from 'dotenv';
import { createSecret, importPkcs8, payloads, sign } from '../src/core';
import { dealLink, decodeDeal, type DealLink } from '../src/shared/lib/deal';

const A = {
  home: 'https://evangeline-team.us.ainiro.io/magic/modules/logos/v1',
  id: '700f9bda294d40fe990ce79c036e625391355e8f737044ae4f71dbe9114ac953',
};
const B = {
  home: 'https://app.ainiro.io/magic/modules/logos/v1',
  id: '8ad57f8b6194a26f1af4b208039706470701fbc71ef02577929c43b9728874c8',
};
const call = async (url: string, body?: object) => {
  const r = await fetch(
    url,
    body
      ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }
      : undefined,
  );
  const text = await r.text();
  if (!r.ok) throw new Error(`${r.status} ${text}`);
  return (text ? JSON.parse(text) : []) as Record<string, unknown>[] & Record<string, unknown>;
};

async function lock(taker: string, file: string) {
  const me = importPkcs8(parse(readFileSync('.env.local')).LOGOS_TEST_FOUNDER_B_PKCS8);
  const { secret, hashlock } = createSecret();
  // Short, so a failed run gives the money back soon: the taker's lock ends an hour earlier and needs 15 minutes.
  const expires = String(Math.floor(Date.now() / 1000) + 80 * 60);
  const { nonce } = await call(`${B.home}/wallet?key=${encodeURIComponent(me.publicKey)}`);
  const built = payloads.lock({
    economy: B.id,
    sender: me.publicKey,
    recipient: taker,
    amount: '50',
    nonce: String(Number(nonce) + 1),
    hashlock,
    expires,
    counter_economy: A.id,
    counter_server: A.home,
    counter_amount: '100',
  });
  const deal: DealLink = {
    v: '1',
    give_economy: B.id,
    give_home: B.home,
    give_amount: '50',
    get_economy: A.id,
    get_home: A.home,
    get_amount: '100',
    maker: me.publicKey,
    taker,
    maker_expires: expires,
    taker_expires_max: String(Number(expires) - 3600),
    hashlock,
    maker_lock: built.id,
  };
  // Saved first, as the app does: a lock without its secret can only be refunded.
  writeFileSync(file, JSON.stringify({ link: dealLink(deal), secret }), { mode: 0o600 });
  const { type: _type, economy: _economy, ...body } = built.fields;
  await call(`${B.home}/locks`, { ...body, signature: sign(built.payload, me.privateKey) });
  console.log('locked', built.id);
}

async function claim(file: string) {
  const { link, secret } = JSON.parse(readFileSync(file, 'utf8')) as { link: string; secret: string };
  const deal = decodeDeal(link.replace('logoswallet://deal/', ''));
  for (let i = 0; i < 100; i++) {
    const theirs = (await call(`${A.home}/locks?hashlock=${deal.hashlock}`)).find(
      (l) => l.recipient === deal.maker && l.status === 'locked',
    );
    if (theirs) {
      if (String(theirs.amount) !== deal.get_amount || theirs.counter_economy !== B.id)
        throw new Error("The taker's lock doesn't match");
      await call(`${A.home}/claims`, { lock: theirs.id, secret });
      return console.log('claimed', theirs.id);
    }
    await new Promise((r) => setTimeout(r, 4000));
  }
  throw new Error('No lock from the taker');
}

const [what, ...args] = process.argv.slice(2);
void (what === 'lock' ? lock(args[0], args[1]) : claim(args[0])).catch((e: Error) => {
  console.error(e.message);
  process.exitCode = 1;
});

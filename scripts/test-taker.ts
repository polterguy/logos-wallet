/**
 * Plays the other side of a deal made in the app: checks the maker's lock, then locks from a test wallet. Test economies
 * and small amounts only. Run: npx tsx scripts/test-taker.ts <FOUNDER_A|FOUNDER_B> <deal link>
 */
import { readFileSync } from 'node:fs';
import { parse } from 'dotenv';
import { importPkcs8, payloads, sign } from '../src/core';
import { decodeDeal } from '../src/shared/lib/deal';

const keys = parse(readFileSync('.env.local'));
const get = async (url: string) => {
  const text = await (await fetch(url)).text();
  return (text ? JSON.parse(text) : []) as Record<string, unknown>[] & Record<string, unknown>;
};

async function main() {
  const [who, link] = process.argv.slice(2);
  const pair = importPkcs8(keys[`LOGOS_TEST_${who}_PKCS8`]);
  const deal = decodeDeal(link.replace('logoswallet://deal/', ''));
  if (Number(deal.get_amount) >= 1000) throw new Error('Keep it under 10.00');
  if (deal.taker !== pair.publicKey) throw new Error('This deal is for another wallet');
  const [theirs] = await get(`${deal.give_home}/locks?id=${deal.maker_lock}`);
  if (
    !theirs ||
    theirs.status !== 'locked' ||
    String(theirs.amount) !== deal.give_amount ||
    theirs.hashlock !== deal.hashlock
  )
    throw new Error("The maker's lock doesn't match");
  const wallet = await get(`${deal.get_home}/wallet?key=${encodeURIComponent(pair.publicKey)}`);
  const { fields, payload } = payloads.lock({
    economy: deal.get_economy,
    sender: pair.publicKey,
    recipient: deal.maker,
    amount: deal.get_amount,
    nonce: String(Number(wallet.nonce) + 1),
    hashlock: deal.hashlock,
    expires: deal.taker_expires_max,
    counter_economy: deal.give_economy,
    counter_server: deal.give_home,
    counter_amount: deal.give_amount,
  });
  const { type: _type, economy: _economy, ...body } = fields;
  const r = await fetch(`${deal.get_home}/locks`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ ...body, signature: sign(payload, pair.privateKey) }),
  });
  console.log(r.status, await r.text());
}
void main().catch((e: Error) => {
  console.error(e.message);
  process.exitCode = 1;
});

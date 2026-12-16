/**
 * Pays a small amount from one of the test wallets, on the test economies only. Keys come from .env.local and are
 * never printed. Run: npx tsx scripts/test-pay.ts <FOUNDER_A|WALLET_A2|FOUNDER_B> <a|b> <recipient key> <units>
 */
import { parse } from 'dotenv';
import { readFileSync } from 'node:fs';
import { importPkcs8, isPublicKey, payloads, sign } from '../src/core';

const keys = parse(readFileSync('.env.local'));
const SERVERS = {
  a: {
    home: 'https://evangeline-team.us.ainiro.io/magic/modules/logos/v1',
    id: '700f9bda294d40fe990ce79c036e625391355e8f737044ae4f71dbe9114ac953',
  },
  b: {
    home: 'https://app.ainiro.io/magic/modules/logos/v1',
    id: '8ad57f8b6194a26f1af4b208039706470701fbc71ef02577929c43b9728874c8',
  },
};

async function main() {
  const [who, where, recipient, amount] = process.argv.slice(2);
  const s = SERVERS[where as 'a' | 'b'];
  const secret = keys[`LOGOS_TEST_${who}_PKCS8`];
  if (!s || !secret || !isPublicKey(recipient) || !(Number(amount) > 0 && Number(amount) < 1000))
    throw new Error('Wrong arguments, or 10.00 or more');
  const pair = importPkcs8(secret);
  const wallet = (await (
    await fetch(`${s.home}/wallet?key=${encodeURIComponent(pair.publicKey)}`)
  ).json()) as { nonce: number };
  const { fields, payload } = payloads.transfer({
    economy: s.id,
    sender: pair.publicKey,
    recipient,
    amount,
    nonce: String(wallet.nonce + 1),
  });
  const { type: _type, economy: _economy, ...body } = fields;
  const r = await fetch(`${s.home}/transfers`, {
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

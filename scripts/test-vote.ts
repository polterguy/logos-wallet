/**
 * Votes on a pending proposal with a test elder's key, on the test economies only. Every pending mint stops trades with
 * that economy, so use it to clear proposals left over from testing.
 * Run: npx tsx scripts/test-vote.ts <FOUNDER_A|FOUNDER_B> <a|b> <yes|no> [proposal id]; without an id it lists them.
 */
import { readFileSync } from 'node:fs';
import { parse } from 'dotenv';
import { importPkcs8, payloads, sign } from '../src/core';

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
  const [who, where, vote, id] = process.argv.slice(2) as [
    string,
    'a' | 'b',
    'yes' | 'no',
    string | undefined,
  ];
  const s = SERVERS[where];
  const text = await (await fetch(`${s.home}/proposals?status=pending`)).text();
  const pending = (text ? JSON.parse(text) : []) as { id: string; type: string; payload: string }[];
  if (!id) return pending.forEach((p) => console.log(p.id, p.type, p.payload));
  const pair = importPkcs8(keys[`LOGOS_TEST_${who}_PKCS8`]);
  const { payload } = payloads.vote({ economy: s.id, elder: pair.publicKey, proposal: id, vote });
  const r = await fetch(`${s.home}/votes`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      proposal: id,
      elder: pair.publicKey,
      vote,
      signature: sign(payload, pair.privateKey),
    }),
  });
  console.log(r.status, await r.text());
}
void main().catch((e: Error) => {
  console.error(e.message);
  process.exitCode = 1;
});

// Records the public read endpoints of both test servers as MSW fixtures. GET only: it reads no key and signs nothing.
// Run: node scripts/record-fixtures.mjs
import { mkdirSync, writeFileSync } from 'node:fs';

const SERVERS = {
  a: 'https://evangeline-team.us.ainiro.io/magic/modules/logos/v1',
  b: 'https://app.ainiro.io/magic/modules/logos/v1',
};
const PATHS = [
  'economy',
  'state',
  'stats',
  'elders',
  'proposals',
  'migrations',
  'checkpoints',
  'locks?limit=100',
  'ledger?after=-1&limit=1000',
];

async function read(url, tries = 4) {
  for (let i = 1; ; i++) {
    const r = await fetch(url).catch((e) => ({ status: 0, text: async () => String(e) }));
    const body = await r.text();
    if (r.status === 200 || i === tries) return { status: r.status, body };
    await new Promise((ok) => setTimeout(ok, 2000 * i));
  }
}

const dir = new URL('../src/shared/api/fixtures/', import.meta.url);
mkdirSync(dir, { recursive: true });
for (const [name, base] of Object.entries(SERVERS)) {
  const out = { server: base, recorded: new Date().toISOString().slice(0, 10), responses: {} };
  for (const p of PATHS) {
    const { status, body } = await read(`${base}/${p}`);
    console.log(name, status, body.length, p);
    // The raw text, so tests see the same numbers and empty bodies the app does.
    out.responses[p.split('?')[0]] = { status, body };
  }
  const elder = JSON.parse(out.responses.elders.body)[0].key;
  for (const [key, path] of [
    ['wallet', `wallet?key=${encodeURIComponent(elder)}`],
    ['delegate', `delegate?wallet=${encodeURIComponent(elder)}`],
    ['wallet404', 'wallet?key=nobody'],
    ['proposal404', `proposal?id=${'0'.repeat(64)}`],
  ]) {
    const { status, body } = await read(`${base}/${path}`, key.endsWith('404') ? 1 : 4);
    console.log(name, status, body.slice(0, 200));
    out.responses[key] = { status, body };
  }
  const claimed = JSON.parse(out.responses.locks.body)[0].id;
  const w = await read(`${base}/watches?claim_lock=${claimed}`);
  console.log(name, w.status, w.body.slice(0, 400));
  out.responses.watches = w;
  writeFileSync(new URL(`server-${name}.json`, dir), `${JSON.stringify(out, null, 1)}\n`);
}

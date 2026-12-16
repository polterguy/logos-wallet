/**
 * Makes a copy of the app's database remember a different last entry, as if the server had rewritten history since.
 * Everything stays consistent on the phone's side, so only the comparison with the server can notice.
 * Run: npx tsx scripts/test-rewrite.ts <logos.db>
 */
import { DatabaseSync } from 'node:sqlite';
import { sha256 } from '../src/core';

const db = new DatabaseSync(process.argv[2]);
for (const e of db.prepare('select id, head_seq, head_hash, snapshot from economies').all() as {
  id: string;
  head_seq: string;
  head_hash: string;
  snapshot: string;
}[]) {
  const other = sha256(`rewritten ${e.head_hash}`);
  const packed = JSON.parse(e.snapshot) as { state: string };
  packed.state = packed.state.replace(`"ledger_hash":"${e.head_hash}"`, `"ledger_hash":"${other}"`);
  db.prepare('update economies set head_hash = ?, state_hash = ?, snapshot = ? where id = ?').run(
    other,
    sha256(packed.state),
    JSON.stringify(packed),
    e.id,
  );
  db.prepare('update entries set hash = ? where economy = ? and sequence = ?').run(
    other,
    e.id,
    Number(e.head_seq),
  );
}
db.close();
console.log('rewritten');

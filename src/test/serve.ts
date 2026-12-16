import { http, HttpResponse } from 'msw';
import type { LedgerEntry } from '@/core';
import type { TestLedger } from './ledger-builder';
import { empty, refuse } from './server';

type Checkpoint = ReturnType<TestLedger['checkpoint']>;
export type Served = {
  proposals?: Record<string, unknown>[];
  checkpoints?: Checkpoint[];
  compactedTo?: number;
  base?: string;
};

const list = (items: unknown[]) =>
  items.length ? HttpResponse.json(items as Record<string, unknown>[]) : empty();

/** A LOGOS server over a TestLedger. It reads the ledger at each request, so tests can add entries as they go. */
export function serve(l: TestLedger, o: Served = {}) {
  const base = o.base ?? l.server;
  const held = () => (o.compactedTo === undefined ? l.entries : l.squashed(o.compactedTo));
  const param = (request: Request, k: string) => new URL(request.url).searchParams.get(k);
  return [
    http.get(`${base}/economy`, () => HttpResponse.json(l.info(o.compactedTo))),
    http.get(`${base}/state`, () => HttpResponse.json(l.stateBody())),
    http.get(`${base}/ledger`, ({ request }) =>
      list(
        held()
          .filter((e: LedgerEntry) => Number(e.sequence) > Number(param(request, 'after')))
          .slice(0, Number(param(request, 'limit'))),
      ),
    ),
    http.get(`${base}/migrations`, () =>
      list(
        l.entries
          .filter((e) => e.type === 'server.migrate')
          .map((e, i) => ({
            sequence: e.sequence,
            epoch: i + 2,
            server: (JSON.parse(e.payload) as { server: string }).server,
            status: 'departed',
          })),
      ),
    ),
    http.get(`${base}/wallet`, ({ request }) => {
      const key = param(request, 'key') ?? '';
      const w = l.state.wallets.get(key);
      return w
        ? HttpResponse.json({
            key,
            balance: Number(w.balance),
            nonce: Number(w.nonce),
            elder: l.state.elders.has(key),
            reserved: 0,
          })
        : refuse(404, 'Wallet does not exist');
    }),
    http.get(`${base}/elders`, () => list([...l.state.elders].map((key) => ({ key, since: 0 })))),
    http.get(`${base}/locks`, () => empty()),
    http.get(`${base}/delegate`, () => empty()),
    http.get(`${base}/stats`, () =>
      HttpResponse.json({
        supply: Number(l.state.supply),
        wallets: l.state.wallets.size,
        locks_outstanding: 0,
        locked_amount: 0,
        transfers_7d: 0,
        transfers_30d: 0,
        active_wallets_30d: 0,
        claims_30d: 0,
        refunds_30d: 0,
      }),
    ),
    http.get(`${base}/proposals`, ({ request }) =>
      list(
        (o.proposals ?? []).filter((p) => !param(request, 'status') || p.status === param(request, 'status')),
      ),
    ),
    http.get(`${base}/proposal`, ({ request }) => {
      const p = (o.proposals ?? []).find((x) => x.id === param(request, 'id'));
      return p ? HttpResponse.json(p) : refuse(404, 'Proposal does not exist');
    }),
    http.get(`${base}/checkpoints`, ({ request }) =>
      list(
        (o.checkpoints ?? [])
          .filter((c) => !param(request, 'status') || c.status === param(request, 'status'))
          .map(({ snapshot: _s, signatures: _g, delegations: _d, ...c }) => c),
      ),
    ),
    http.get(`${base}/checkpoint`, ({ request }) => {
      const c = (o.checkpoints ?? []).find((x) => x.id === param(request, 'id'));
      return c ? HttpResponse.json(c) : refuse(404, 'Checkpoint does not exist');
    }),
  ];
}

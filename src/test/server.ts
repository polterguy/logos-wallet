import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import type { LedgerEntry } from '@/core';
import a from '@/shared/api/fixtures/server-a.json';
import b from '@/shared/api/fixtures/server-b.json';

export const A = a.server;
export const B = b.server;
export const ECONOMY_A = '700f9bda294d40fe990ce79c036e625391355e8f737044ae4f71dbe9114ac953';
export const ECONOMY_B = '8ad57f8b6194a26f1af4b208039706470701fbc71ef02577929c43b9728874c8';

type Fixture = { server: string; responses: Record<string, { status: number; body: string }> };
const raw = (r: { status: number; body: string }) =>
  new HttpResponse(r.body, {
    status: r.status,
    headers: { 'content-type': 'application/json; charset=utf-8' },
  });

export const entriesOf = (f: 'a' | 'b') =>
  JSON.parse((f === 'a' ? a : b).responses.ledger.body) as LedgerEntry[];

/** The recorded answers of one server, with the paging and filters the app relies on. */
export function recorded(f: Fixture) {
  const r = f.responses;
  return [
    http.get(`${f.server}/ledger`, ({ request }) => {
      const q = new URL(request.url).searchParams;
      const after = Number(q.get('after') ?? -1);
      const page = (JSON.parse(r.ledger.body) as LedgerEntry[])
        .filter((e) => Number(e.sequence) > after)
        .slice(0, Number(q.get('limit') ?? 100));
      return page.length
        ? HttpResponse.json(page)
        : new HttpResponse('', { headers: { 'content-type': 'application/json' } });
    }),
    http.get(`${f.server}/locks`, ({ request }) => {
      const q = new URL(request.url).searchParams;
      const all = JSON.parse(r.locks.body) as Record<string, unknown>[];
      const hit = all.filter((l) =>
        ['id', 'hashlock', 'status'].every((k) => !q.get(k) || l[k] === q.get(k)),
      );
      return hit.length
        ? HttpResponse.json(hit)
        : new HttpResponse('', { headers: { 'content-type': 'application/json' } });
    }),
    http.get(`${f.server}/wallet`, ({ request }) => {
      const key = new URL(request.url).searchParams.get('key');
      const state = JSON.parse(r.state.body) as {
        wallets: { key: string; balance: string; nonce: string }[];
        elders: string[];
      };
      const w = state.wallets.find((x) => x.key === key);
      return w
        ? HttpResponse.json({
            key,
            balance: Number(w.balance),
            nonce: Number(w.nonce),
            elder: state.elders.includes(w.key),
            reserved: 0,
          })
        : raw(r.wallet404);
    }),
    http.get(`${f.server}/proposal`, () => raw(r.proposal404)),
    ...[
      'economy',
      'state',
      'stats',
      'elders',
      'proposals',
      'migrations',
      'checkpoints',
      'delegate',
      'watches',
    ].map((p) => http.get(`${f.server}/${p}`, () => raw(r[p]))),
  ];
}

export const server = setupServer(...recorded(a), ...recorded(b));
export const refuse = (status: number, message: string) =>
  HttpResponse.json({ message, 'log-id': 1 }, { status });
export const empty = () => new HttpResponse('', { headers: { 'content-type': 'application/json' } });

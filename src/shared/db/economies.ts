import type { LedgerEntry } from '@/core';
import { database } from './database';

export type EconomyStatus = 'ok' | 'unsupported' | 'alert';
/** One economy as the app last accepted it. Only src/shared/sync writes these rows. */
export type EconomyRow = {
  id: string;
  name: string;
  currency: string;
  symbol: string;
  precision: number;
  genesis: string;
  home: string;
  added_at: number;
  head_seq: string;
  head_hash: string;
  state_hash: string;
  verified_at: number;
  status: EconomyStatus;
  snapshot: string;
  trusted_from: string;
  alert: string | null;
};
export type EntryRow = Required<Omit<LedgerEntry, 'sequence' | 'algorithm'>> & {
  economy: string;
  sequence: number;
  seen_at: number;
};

export const listEconomies = () =>
  database().getAllSync<EconomyRow>('select * from economies order by added_at, name');
export const getEconomy = (id: string) =>
  database().getFirstSync<EconomyRow>('select * from economies where id = ?', [id]) ?? undefined;

export function putEconomy(r: EconomyRow) {
  const keys = Object.keys(r) as (keyof EconomyRow)[];
  database().runSync(
    `insert or replace into economies (${keys.join(', ')}) values (${keys.map(() => '?').join(', ')})`,
    keys.map((k) => r[k]),
  );
}

export const setEconomyStatus = (id: string, status: EconomyStatus, alert: string | null) =>
  void database().runSync('update economies set status = ?, alert = ? where id = ?', [status, alert, id]);

export const setEconomyHome = (id: string, home: string) =>
  void database().runSync('update economies set home = ? where id = ?', [home, id]);

export function removeEconomy(id: string) {
  database().runSync('delete from entries where economy = ?', [id]);
  database().runSync('delete from economies where id = ?', [id]);
}

export function insertEntries(economy: string, entries: LedgerEntry[], seenAt: (e: LedgerEntry) => number) {
  for (const e of entries) {
    const type = e.type ?? (JSON.parse(e.payload) as { type: string }).type;
    database().runSync(
      'insert into entries (economy, sequence, previous, operation, type, payload, signatures, hash, seen_at) values (?, ?, ?, ?, ?, ?, ?, ?, ?) on conflict do nothing',
      [
        economy,
        Number(e.sequence),
        e.previous,
        e.operation,
        type,
        e.payload,
        e.signatures,
        e.hash,
        seenAt(e),
      ],
    );
  }
}

export const listEntries = (economy: string, order: 'asc' | 'desc' = 'asc', limit = -1) =>
  database().getAllSync<EntryRow>(
    `select * from entries where economy = ? order by sequence ${order} limit ?`,
    [economy, limit],
  );
export const getEntry = (economy: string, sequence: number) =>
  database().getFirstSync<EntryRow>('select * from entries where economy = ? and sequence = ?', [
    economy,
    sequence,
  ]) ?? undefined;
export const getEntryByOperation = (economy: string, operation: string) =>
  database().getFirstSync<EntryRow>('select * from entries where economy = ? and operation = ?', [
    economy,
    operation,
  ]) ?? undefined;

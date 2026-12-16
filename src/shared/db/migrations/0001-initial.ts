/** The tables of frontend.md 6. `snapshot`, `trusted_from` and `created` are ours: see PROGRESS.md. */
export const initial = `
create table economies (
  id text primary key, name text not null, currency text not null, symbol text not null, precision integer not null,
  genesis text not null, home text not null, added_at integer not null,
  head_seq text not null, head_hash text not null, state_hash text not null, verified_at integer not null,
  status text not null check (status in ('ok', 'unsupported', 'alert')),
  snapshot text not null, trusted_from text not null default 'genesis', alert text
);
create table entries (
  economy text not null, sequence integer not null, previous text not null, operation text not null, type text not null,
  payload text not null, signatures text not null, hash text not null, seen_at integer not null,
  primary key (economy, sequence)
);
create index entries_operation on entries (economy, operation);
create table archives (
  economy text not null, checkpoint text not null, from_seq text not null, to_seq text not null,
  file_uri text not null, verified_at integer not null, primary key (economy, checkpoint)
);
create table contacts (key text primary key, name text not null, created integer not null);
create table trades (
  hashlock text primary key, deal text not null, role text not null check (role in ('maker', 'taker')),
  my_lock text, their_lock text, my_economy text not null, their_economy text not null,
  status text not null, relay_watches text not null default '[]', created integer not null, updated integer not null
);
create table progress (badge text primary key, earned_at integer not null, xp integer not null);
create table settings (key text primary key, value text not null);
`;

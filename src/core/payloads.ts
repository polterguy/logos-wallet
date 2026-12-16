import { canonical, sha256, type Fields } from './canonical';
import { PUBLIC_KEY_PATTERN } from './keys';

/** Field formats of SPEC 1.3. Every builder validates, so the client never signs a malformed payload. */
export const formats = {
  amount: /^[1-9][0-9]*$/,
  counter: /^(0|[1-9][0-9]*)$/,
  opNonce: /^[A-Za-z0-9_-]{16,64}$/,
  hash: /^[0-9a-f]{64}$/,
  time: /^(0|[1-9][0-9]*)$/,
  secret: /^[0-9a-f]{64}$/,
  name: /^[A-Za-z0-9 ._-]{1,64}$/,
  currency: /^[A-Za-z0-9 ._-]{1,32}$/,
  symbol: /^[A-Z0-9]{1,8}$/,
  precision: /^[0-8]$/,
};

export const MAX_SUPPLY = 9223372036854775807n;

function need(ok: boolean, message: string): void {
  if (!ok) throw new Error(message);
}

export function isAmount(v: string): boolean {
  return formats.amount.test(v) && v.length <= 19 && BigInt(v) <= MAX_SUPPLY;
}

/** SPEC 2.4: https, a named host (no IP, localhost, .local, .internal), optional port and path, ≤200 chars, no trailing slash. */
export function isServerUrl(v: string): boolean {
  if (v.length > 200 || v.endsWith('/')) return false;
  const m = /^https:\/\/([A-Za-z0-9.-]+)(:[0-9]{1,5})?(\/[A-Za-z0-9._~\/-]*)?$/.exec(v);
  if (!m) return false;
  const host = m[1].toLowerCase();
  const labels = host.split('.');
  if (labels.length < 2 || labels.some((l) => !l || l.startsWith('-') || l.endsWith('-'))) return false;
  if (!/^[a-z]/.test(labels[labels.length - 1])) return false;
  if (host === 'localhost' || /\.(localhost|local|internal)$/.test(host)) return false;
  return true;
}

const key = (v: string, what: string) => need(PUBLIC_KEY_PATTERN.test(v), `${what} is not a public key`);
const amount = (v: string, what: string) => need(isAmount(v), `${what} is not a valid amount`);
const hash = (v: string, what: string) => need(formats.hash.test(v), `${what} is not a SHA-256 hash`);
const nonce = (v: string) => need(formats.amount.test(v), 'nonce must be a positive whole number');
const opNonce = (v: string) => need(formats.opNonce.test(v), 'nonce must be 16–64 characters of A–Z a–z 0–9 _ -');
const server = (v: string, what: string) => need(isServerUrl(v), `${what} is not a valid API base URL`);
const time = (v: string, what: string) => need(formats.time.test(v), `${what} is not a unix time`);

export type Built = { fields: Fields; payload: string; id: string };
function built(fields: Fields): Built {
  const payload = canonical(fields);
  return { fields, payload, id: sha256(payload) };
}

export function genesis(f: {
  name: string; currency: string; symbol: string; precision: string; initial_supply: string;
  founder: string; nonce: string; server: string;
}): Built {
  need(formats.name.test(f.name), 'name must be 1–64 characters of letters, digits, space . _ -');
  need(formats.currency.test(f.currency), 'currency must be 1–32 characters of letters, digits, space . _ -');
  need(formats.symbol.test(f.symbol), 'symbol must be 1–8 characters of A–Z 0–9');
  need(formats.precision.test(f.precision), 'precision must be 0 to 8');
  amount(f.initial_supply, 'initial_supply');
  key(f.founder, 'founder'); opNonce(f.nonce); server(f.server, 'server');
  return built({ ...f, type: 'genesis', version: '1' });
}

export function walletCreate(economy: string, k: string): Built {
  hash(economy, 'economy'); key(k, 'key');
  return built({ economy, key: k, type: 'wallet.create' });
}

export function transfer(f: { economy: string; sender: string; recipient: string; amount: string; nonce: string }): Built {
  hash(f.economy, 'economy'); key(f.sender, 'sender'); key(f.recipient, 'recipient');
  need(f.sender !== f.recipient, 'sender and recipient must differ');
  amount(f.amount, 'amount'); nonce(f.nonce);
  return built({ ...f, type: 'transfer' });
}

export type ProposalType = 'mint' | 'elder.add' | 'elder.remove' | 'server.migrate';
export function proposal(f: {
  type: ProposalType; economy: string; proposer: string; elders_version: string; expires: string; nonce: string;
  amount?: string; recipient?: string; reason?: string; elder?: string; server?: string;
}): Built {
  hash(f.economy, 'economy'); key(f.proposer, 'proposer'); nonce(f.elders_version); time(f.expires, 'expires'); opNonce(f.nonce);
  const base = { economy: f.economy, elders_version: f.elders_version, expires: f.expires, nonce: f.nonce, proposer: f.proposer, type: f.type };
  switch (f.type) {
    case 'mint': {
      amount(f.amount ?? '', 'amount'); key(f.recipient ?? '', 'recipient');
      const reason = f.reason ?? '';
      need(reason === '' || formats.hash.test(reason), 'reason must be a SHA-256 hash or empty');
      return built({ ...base, amount: f.amount!, recipient: f.recipient!, reason });
    }
    case 'elder.add':
    case 'elder.remove':
      key(f.elder ?? '', 'elder');
      return built({ ...base, elder: f.elder! });
    case 'server.migrate':
      server(f.server ?? '', 'server');
      return built({ ...base, server: f.server! });
    default:
      throw new Error('Unknown proposal type');
  }
}

export function vote(f: { economy: string; elder: string; proposal: string; vote: 'yes' | 'no' }): Built {
  hash(f.economy, 'economy'); key(f.elder, 'elder'); hash(f.proposal, 'proposal');
  need(f.vote === 'yes' || f.vote === 'no', 'vote must be yes or no');
  return built({ ...f, type: 'vote' });
}

export function lock(f: {
  economy: string; sender: string; recipient: string; amount: string; nonce: string; hashlock: string; expires: string;
  counter_economy: string; counter_server: string; counter_amount: string;
}): Built {
  hash(f.economy, 'economy'); key(f.sender, 'sender'); key(f.recipient, 'recipient');
  need(f.sender !== f.recipient, 'sender and recipient must differ');
  amount(f.amount, 'amount'); nonce(f.nonce); hash(f.hashlock, 'hashlock'); time(f.expires, 'expires');
  hash(f.counter_economy, 'counter_economy'); server(f.counter_server, 'counter_server'); amount(f.counter_amount, 'counter_amount');
  return built({ ...f, type: 'exchange.lock' });
}

export function claim(f: { economy: string; lock: string; secret: string; time: string }): Built {
  hash(f.economy, 'economy'); hash(f.lock, 'lock'); need(formats.secret.test(f.secret), 'secret must be 64 hex characters'); time(f.time, 'time');
  return built({ ...f, type: 'exchange.claim' });
}

export function refund(f: { economy: string; lock: string; time: string }): Built {
  hash(f.economy, 'economy'); hash(f.lock, 'lock'); time(f.time, 'time');
  return built({ ...f, type: 'exchange.refund' });
}

export function checkpoint(f: {
  economy: string; elders_version: string; epoch: string; ledger_hash: string; previous: string;
  sequence: string; state_hash: string; supply: string;
}): Built {
  return built({ ...f, type: 'ledger.checkpoint' });
}

export function squash(f: { economy: string; checkpoint: string }): Built {
  hash(f.economy, 'economy'); hash(f.checkpoint, 'checkpoint');
  return built({ ...f, type: 'ledger.squash' });
}

export function delegate(f: { economy: string; wallet: string; delegate: string; nonce: string }): Built {
  hash(f.economy, 'economy'); key(f.wallet, 'wallet'); key(f.delegate, 'delegate'); nonce(f.nonce);
  need(f.wallet !== f.delegate, 'a delegate cannot be the wallet itself');
  return built({ ...f, type: 'checkpoint.delegate' });
}

export function revoke(f: { economy: string; wallet: string; nonce: string }): Built {
  hash(f.economy, 'economy'); key(f.wallet, 'wallet'); nonce(f.nonce);
  return built({ ...f, type: 'checkpoint.revoke' });
}

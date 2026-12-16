import {
  applyEntry,
  canonicalSignatures,
  canonicalState,
  entryHash,
  generateKeyPair,
  payloads,
  sign,
  stateHash,
  ZERO_HASH,
  type EconomyState,
  type KeyPair,
  type LedgerEntry,
} from '@/core';

type Built = ReturnType<typeof payloads.transfer>;

/** Makes a real, signed ledger for tests that need more than the live one holds: several elders, mints, a squash. */
export class TestLedger {
  entries: LedgerEntry[] = [];
  state!: EconomyState;
  founder = generateKeyPair();
  id: string;
  constructor(
    public server: string,
    symbol = 'OAK',
  ) {
    const g = payloads.genesis({
      name: 'Oakridge Co-op',
      currency: 'Oak',
      symbol,
      precision: '2',
      initial_supply: '12000000',
      founder: this.founder.publicKey,
      nonce: 'test-genesis-00001',
      server,
    });
    this.id = g.id;
    this.push(g, [this.founder]);
  }
  private append(b: Built, signatures: string) {
    const sequence = String(this.entries.length);
    const previous = this.entries.at(-1)?.hash ?? ZERO_HASH;
    const e: LedgerEntry = {
      sequence: Number(sequence),
      previous,
      operation: b.id,
      type: b.fields.type,
      algorithm: 'ES256',
      payload: b.payload,
      signatures,
      hash: entryHash(this.id, b.id, previous, sequence, signatures),
    };
    this.state = applyEntry(this.state, e);
    this.entries.push(e);
    return e;
  }
  push(b: Built, signers: KeyPair[]) {
    return this.append(
      b,
      canonicalSignatures(
        signers.map((k) => ({ key: k.publicKey, signature: sign(b.payload, k.privateKey) })),
      ),
    );
  }
  wallet(k = generateKeyPair()) {
    this.push(payloads.walletCreate(this.id, k.publicKey), [k]);
    return k;
  }
  transfer(from: KeyPair, to: string, amount: string) {
    const nonce = ((this.state.wallets.get(from.publicKey)?.nonce ?? 0n) + 1n).toString();
    return this.push(
      payloads.transfer({ economy: this.id, sender: from.publicKey, recipient: to, amount, nonce }),
      [from],
    );
  }
  propose(
    p:
      | { type: 'mint'; amount: string; recipient: string }
      | { type: 'elder.add' | 'elder.remove'; elder: string }
      | { type: 'server.migrate'; server: string },
  ) {
    return payloads.proposal({
      ...p,
      economy: this.id,
      proposer: this.founder.publicKey,
      elders_version: this.state.eldersVersion.toString(),
      expires: '1999999999',
      nonce: `proposal-nonce-${this.entries.length}`.padEnd(16, '0'),
    });
  }
  execute(p: Built, yes: KeyPair[]) {
    const votes = yes
      .map((k) => ({
        key: k.publicKey,
        signature: sign(
          payloads.vote({ economy: this.id, elder: k.publicKey, proposal: p.id, vote: 'yes' }).payload,
          k.privateKey,
        ),
      }))
      .sort((x, y) => (x.key < y.key ? -1 : 1));
    return this.append(p, canonicalSignatures(votes));
  }
  /** A ratified checkpoint of the current head, as GET checkpoint returns it. */
  checkpoint(signers: KeyPair[], previous = ZERO_HASH) {
    const s = this.state;
    const b = payloads.checkpoint({
      economy: this.id,
      elders_version: s.eldersVersion.toString(),
      epoch: s.epoch.toString(),
      ledger_hash: s.head.hash,
      previous,
      sequence: s.head.sequence.toString(),
      state_hash: stateHash(s),
      supply: s.supply.toString(),
    });
    return {
      id: b.id,
      sequence: Number(s.head.sequence),
      payload: b.payload,
      previous,
      status: 'ratified',
      squash: null as string | null,
      created: '2026-12-01 10:00:00',
      snapshot: canonicalState(s),
      signatures: signers.map((k) => ({
        kind: 'checkpoint',
        elder: k.publicKey,
        signature: sign(b.payload, k.privateKey),
      })),
      delegations: [] as {
        kind: string;
        elder: string;
        delegate: string;
        nonce: number;
        signature: string;
      }[],
    };
  }
  /** The entries a squash up to `sequence` leaves on the server. */
  squashed(sequence: number) {
    return this.entries.filter(
      (e) =>
        Number(e.sequence) > sequence ||
        ['genesis', 'mint', 'elder.add', 'elder.remove', 'server.migrate'].includes(e.type ?? ''),
    );
  }
  info(compactedTo = -1) {
    const s = this.state;
    return {
      id: this.id,
      name: s.genesis.name,
      currency: s.genesis.currency,
      symbol: s.genesis.symbol,
      precision: 2,
      version: '1',
      epoch: Number(s.epoch),
      sequence: Number(s.head.sequence),
      ledger_hash: s.head.hash,
      supply: Number(s.supply),
      elders_version: Number(s.eldersVersion),
      elders: s.elders.size,
      wallets: s.wallets.size,
      compacted_to: compactedTo,
      genesis: this.entries[0].payload,
    };
  }
  stateBody() {
    return { ...(JSON.parse(canonicalState(this.state)) as object), state_hash: stateHash(this.state) };
  }
}

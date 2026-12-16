import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { http, HttpResponse } from 'msw';
import { payloads, sign, verify, type KeyPair } from '@/core';
import { ToSignScreen } from '@/features/elder';
import { ProposalsScreen } from '@/features/governance';
import { VerifyScreen } from '@/features/ledger';
import { verifiedState } from '@/shared/sync';
import { TestLedger } from '../ledger-builder';
import { renderApp, setUp } from '../render';
import { serve, type Served } from '../serve';
import { server } from '../server';

const HOME = 'https://oak.example.com/magic/modules/logos/v1';
async function start(o: (l: TestLedger, mira: KeyPair) => Served) {
  const l = new TestLedger(HOME);
  const mira = l.wallet();
  l.execute(l.propose({ type: 'elder.add', elder: mira.publicKey }), [l.founder]);
  const served = o(l, mira);
  server.use(...serve(l, served));
  await setUp(mira, { id: l.id, server: HOME });
  return { l, mira, served };
}
const asServer = (l: TestLedger, built: ReturnType<TestLedger['propose']>, yes: KeyPair[]) => ({
  id: built.id,
  type: built.fields.type,
  payload: built.payload,
  proposer: l.founder.publicKey,
  signature: sign(built.payload, l.founder.privateKey),
  elders_version: 2,
  expires: Number(built.fields.expires),
  status: 'pending',
  created: '2026-12-10 10:00:00',
  required: 2,
  votes: yes.map((k) => ({
    elder: k.publicKey,
    vote: 'yes',
    signature: sign(
      payloads.vote({ economy: l.id, elder: k.publicKey, proposal: built.id, vote: 'yes' }).payload,
      k.privateKey,
    ),
  })),
});

it('an elder’s yes is signed for the id the phone computed, and the mint executes', async () => {
  let built!: ReturnType<TestLedger['propose']>;
  const { l, mira } = await start((x, m) => {
    built = x.propose({ type: 'mint', amount: '500000', recipient: m.publicKey });
    return { proposals: [asServer(x, built, [x.founder])] };
  });
  server.use(
    http.post(`${HOME}/votes`, async ({ request }) => {
      const b = (await request.json()) as Record<string, string>;
      const vote = payloads.vote({ economy: l.id, elder: mira.publicKey, proposal: built.id, vote: 'yes' });
      expect(b).toMatchObject({ proposal: built.id, vote: 'yes' });
      expect(verify(vote.payload, b.signature, mira.publicKey)).toBe(true);
      l.execute(built, [l.founder, mira]);
      return HttpResponse.json({ status: 'executed' });
    }),
  );
  await renderApp(<ProposalsScreen />);
  expect(await screen.findByText('Mint 5,000.00 OAK to You')).toBeTruthy();
  await fireEvent.press(await screen.findByRole('button', { name: 'Vote yes' }));
  await fireEvent.press(await screen.findByTestId('confirm-sign'));
  expect(await screen.findByText('Vote signed · the proposal passed · +30 XP')).toBeTruthy();
  expect(verifiedState(l.id)?.supply).toBe(12500000n);
});

it('leaves out a proposal whose fields were changed by the server', async () => {
  await start((l, mira) => {
    const p = asServer(l, l.propose({ type: 'mint', amount: '500', recipient: mira.publicKey }), []);
    return { proposals: [{ ...p, payload: p.payload.replace('"500"', '"900"') }] };
  });
  await renderApp(<ProposalsScreen />);
  expect(await screen.findByText(/1 proposal didn't match its own signature/)).toBeTruthy();
  expect(screen.queryByText(/^Mint/)).toBeNull();
});

it('signs a checkpoint only when the phone computed the same state', async () => {
  const { l, mira } = await start((x) => ({
    checkpoints: [{ ...x.checkpoint([x.founder]), status: 'pending', squash: 'none' }],
  }));
  let body: Record<string, string> = {};
  server.use(
    http.post(
      `${HOME}/checkpoint-signatures`,
      async ({ request }) => (
        (body = (await request.json()) as Record<string, string>),
        HttpResponse.json({ status: 'ratified' })
      ),
    ),
  );
  await renderApp(<ToSignScreen />);
  expect(await screen.findByText('Your phone computed the same state hash')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Sign checkpoint' }));
  await waitFor(() => expect(body.elder).toBe(mira.publicKey));
  expect(verify(l.checkpoint([]).payload, body.signature, mira.publicKey)).toBe(true);
});

it('refuses to sign a checkpoint with a different state', async () => {
  await start((l) => {
    const real = l.checkpoint([]);
    const { type: _t, ...f } = JSON.parse(real.payload) as Record<string, string>;
    const fake = payloads.checkpoint({
      ...(f as Parameters<typeof payloads.checkpoint>[0]),
      state_hash: 'e'.repeat(64),
    });
    return {
      checkpoints: [{ ...real, id: fake.id, payload: fake.payload, status: 'pending', squash: 'none' }],
    };
  });
  await renderApp(<ToSignScreen />);
  expect(await screen.findByText(/Your phone computed something else: the state hash/)).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Sign checkpoint' })).toBeNull();
});

it('needs a verified archive before a squash can be signed', async () => {
  const { l, mira } = await start((x, m) => ({
    checkpoints: [{ ...x.checkpoint([x.founder, m]), squash: 'requested' }],
  }));
  const c = l.checkpoint([l.founder, mira]);
  const archive = {
    format: 'logos-archive/1',
    economy: l.id,
    compacted_to: -1,
    entries: l.entries,
    state: c.snapshot,
    state_hash: '',
    target: {
      id: c.id,
      sequence: c.sequence,
      payload: c.payload,
      signatures: c.signatures.map(({ elder, signature }) => ({ elder, signature })),
    },
  };
  server.use(
    http.get(`${HOME}/archive`, () =>
      HttpResponse.json({ ...archive, entries: archive.entries.slice(0, -1) }),
    ),
  );
  await renderApp(<ToSignScreen />);
  const get = await screen.findByRole('button', { name: 'Download and check the archive' });
  expect(screen.queryByRole('button', { name: 'Sign squash' })).toBeNull();
  await fireEvent.press(get);
  expect(await screen.findByText(/doesn't lead to its checkpoint/)).toBeTruthy();
  server.use(http.get(`${HOME}/archive`, () => HttpResponse.json(archive)));
  await fireEvent.press(screen.getByRole('button', { name: 'Download and check the archive' }));
  expect(await screen.findByRole('button', { name: 'Sign squash' })).toBeTruthy();
});

it('shows the Verify alert on a tampered ledger, with both hashes', async () => {
  const { l } = await start(() => ({}));
  const other = new TestLedger(HOME);
  server.use(
    http.get(`${HOME}/ledger`, ({ request }) => {
      const after = Number(new URL(request.url).searchParams.get('after'));
      return HttpResponse.json(
        l.entries
          .map((e, i) => (i === 2 ? { ...e, hash: other.entries[0].hash } : e))
          .filter((e) => Number(e.sequence) > after),
      );
    }),
  );
  await renderApp(<VerifyScreen />);
  await fireEvent.press(await screen.findByRole('button', { name: 'Verify again' }));
  expect(await screen.findByText('This server’s history changed')).toBeTruthy();
  expect(screen.getByText('Entries 0 to 1 match what you accepted')).toBeTruthy();
  expect(screen.getByText('You accepted')).toBeTruthy();
});

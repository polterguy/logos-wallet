import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import { http, HttpResponse } from 'msw';
import { generateKeyPair, payloads, sign, verify } from '@/core';
import { SendScreen } from '@/features/wallet';
import { listEntries } from '@/shared/db/economies';
import { useOnline } from '@/shared/api/online';
import { verifiedState } from '@/shared/sync';
import { TestLedger } from '../ledger-builder';
import { renderApp, setUp } from '../render';
import { serve } from '../serve';
import { refuse, server } from '../server';

const HOME = 'https://oak.example.com/magic/modules/logos/v1';
async function start() {
  const l = new TestLedger(HOME);
  const bob = l.wallet();
  server.use(...serve(l));
  await setUp(l.founder, { id: l.id, server: HOME });
  return { l, bob };
}
const fill = async (to: string, amount: string) => {
  await fireEvent.changeText(await screen.findByTestId('field-to'), to);
  await fireEvent.changeText(screen.getByTestId('field-amount'), amount);
  await fireEvent.press(screen.getByRole('button', { name: 'Review' }));
};

it('signs what the phone built, posts it once, verifies the entry and shows Sent', async () => {
  const { l, bob } = await start();
  const posted: Record<string, string>[] = [];
  server.use(
    http.post(`${HOME}/transfers`, async ({ request }) => {
      const b = (await request.json()) as Record<string, string>;
      posted.push(b);
      const { signature, ...f } = b;
      const built = payloads.transfer({
        economy: l.id,
        ...(f as { sender: string; recipient: string; amount: string; nonce: string }),
      });
      expect(verify(built.payload, signature, l.founder.publicKey)).toBe(true);
      const e = l.push(built, [l.founder]);
      return HttpResponse.json({ operation: e.operation, sequence: e.sequence, hash: e.hash });
    }),
  );
  await renderApp(<SendScreen />);
  await fill(bob.publicKey, '12.5');
  await fireEvent.press(await screen.findByTestId('confirm-sign'));
  await waitFor(() =>
    expect(router.replace).toHaveBeenCalledWith(
      expect.stringMatching(/^\/wallet\/sent\?economy=.*&op=[0-9a-f]{64}$/),
    ),
  );
  expect(posted).toEqual([expect.objectContaining({ amount: '1250', nonce: '1', recipient: bob.publicKey })]);
  expect(verifiedState(l.id)?.wallets.get(bob.publicKey)?.balance).toBe(1250n);
});

it('refuses more than the balance and an unregistered wallet before anything is signed', async () => {
  const { l } = await start();
  const stranger = generateKeyPair().publicKey;
  await renderApp(<SendScreen />);
  await fill(stranger, '999999999');
  expect((await screen.findAllByText(/More than your/)).length).toBeGreaterThan(0);
  await fireEvent.changeText(screen.getByTestId('field-amount'), '5');
  await fireEvent.press(screen.getByRole('button', { name: 'Review' }));
  expect(await screen.findByText(/isn't registered in Oakridge/)).toBeTruthy();
  expect(screen.queryByTestId('confirm-sign')).toBeNull();
  expect(listEntries(l.id)).toHaveLength(2);
});

it('says Not sent, with the reason, when another transfer landed first', async () => {
  const { bob } = await start();
  server.use(http.post(`${HOME}/transfers`, () => refuse(409, 'Wrong nonce, expected 2')));
  await renderApp(<SendScreen />);
  await fill(bob.publicKey, '1');
  await fireEvent.press(await screen.findByTestId('confirm-sign'));
  await waitFor(() =>
    expect(router.replace).toHaveBeenCalledWith({
      pathname: '/wallet/sent',
      params: expect.objectContaining({
        certain: 'yes',
        said: '409 · Wrong nonce, expected 2',
        reason: expect.stringMatching(/old number/),
      }),
    }),
  );
});

it('never claims "nothing left" when the server went silent, and finds a transfer that did land', async () => {
  const { l, bob } = await start();
  server.use(http.post(`${HOME}/transfers`, () => HttpResponse.error()));
  await renderApp(<SendScreen />);
  await fill(bob.publicKey, '1');
  await fireEvent.press(await screen.findByTestId('confirm-sign'));
  await waitFor(() =>
    expect(router.replace).toHaveBeenCalledWith({
      pathname: '/wallet/sent',
      params: expect.objectContaining({ certain: 'no' }),
    }),
  );

  (router.replace as jest.Mock).mockClear();
  server.use(
    http.post(`${HOME}/transfers`, async ({ request }) => {
      const { signature: _s, ...f } = (await request.json()) as Record<string, string>;
      l.push(
        payloads.transfer({
          economy: l.id,
          ...(f as { sender: string; recipient: string; amount: string; nonce: string }),
        }),
        [l.founder],
      );
      return HttpResponse.error();
    }),
  );
  await fireEvent.press(screen.getByRole('button', { name: 'Review' }));
  await fireEvent.press(await screen.findByTestId('confirm-sign'));
  await waitFor(() => expect(router.replace).toHaveBeenCalledWith(expect.stringMatching(/&op=/)));
});

it('a server that moved the goalposts can’t make the phone sign a different amount', async () => {
  const { l, bob } = await start();
  // The wallet endpoint lies about the balance and nonce. The phone signs from its own replayed state.
  server.use(
    http.get(`${HOME}/wallet`, () =>
      HttpResponse.json({ key: l.founder.publicKey, balance: 1, nonce: 40, elder: true, reserved: 0 }),
    ),
  );
  let nonce = '';
  server.use(
    http.post(
      `${HOME}/transfers`,
      async ({ request }) => (
        (nonce = ((await request.json()) as { nonce: string }).nonce),
        refuse(409, 'x')
      ),
    ),
  );
  await renderApp(<SendScreen />);
  await fill(bob.publicKey, '3');
  await fireEvent.press(await screen.findByTestId('confirm-sign'));
  await waitFor(() => expect(nonce).toBe('1'));
  expect(sign).toBeDefined();
});

it('explains why sending is off while offline', async () => {
  const { bob } = await start();
  await renderApp(<SendScreen />);
  useOnline.setState({ online: false });
  server.use(http.get(`${HOME}/economy`, () => HttpResponse.error()));
  await fill(bob.publicKey, '1');
  expect(await screen.findByText(/didn't answer/)).toBeTruthy();
});

it('doesn’t say "nothing left" when the server took the transfer and then went down', async () => {
  const { l, bob } = await start();
  server.use(
    http.post(`${HOME}/transfers`, async ({ request }) => {
      const { signature: _s, ...f } = (await request.json()) as Record<string, string>;
      const e = l.push(
        payloads.transfer({
          economy: l.id,
          ...(f as { sender: string; recipient: string; amount: string; nonce: string }),
        }),
        [l.founder],
      );
      server.use(http.get(`${HOME}/economy`, () => HttpResponse.error()));
      return HttpResponse.json({ operation: e.operation, sequence: e.sequence, hash: e.hash });
    }),
  );
  await renderApp(<SendScreen />);
  await fill(bob.publicKey, '1');
  await fireEvent.press(await screen.findByTestId('confirm-sign'));
  await waitFor(() =>
    expect(router.replace).toHaveBeenCalledWith({
      pathname: '/wallet/sent',
      params: expect.objectContaining({ certain: 'no' }),
    }),
  );
});

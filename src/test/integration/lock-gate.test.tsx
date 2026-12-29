import { render, screen } from '@testing-library/react-native';
import * as LocalAuthentication from 'expo-local-authentication';
import { Text } from 'react-native';
import { createMainKey } from '@/shared/keys';
import { useSession } from '@/shared/stores/session';
import { LockGate } from '@/shared/ui/blocks/lock-gate';

const authenticate = LocalAuthentication.authenticateAsync as jest.Mock;
const app = (
  <LockGate>
    <Text>My wallet</Text>
  </LockGate>
);

beforeEach(() => {
  authenticate.mockClear();
  useSession.setState({ unlocked: false });
});

// Android closes the window on Back and keeps the app running, so the session still says it is unlocked.
it('asks again, then shows the app, when a new window opens in the same session', async () => {
  await createMainKey();
  const first = await render(app);
  expect(await screen.findByText('My wallet')).toBeTruthy();
  expect(authenticate).toHaveBeenCalledTimes(1);
  await first.unmount();
  expect(useSession.getState().unlocked).toBe(true);

  authenticate.mockResolvedValueOnce({ success: false });
  await render(app);
  expect(await screen.findByRole('button', { name: 'Unlock' })).toBeTruthy();
  expect(screen.queryByText('My wallet')).toBeNull();
  expect(authenticate).toHaveBeenCalledTimes(2);
});

it('opens without asking before there is a key', async () => {
  await render(app);
  expect(await screen.findByText('My wallet')).toBeTruthy();
  expect(authenticate).not.toHaveBeenCalled();
});

import { webcrypto } from 'node:crypto';
import { configure } from '@testing-library/react-native';
import { queryClient } from '@/shared/api/query-client';
import { useOnline } from '@/shared/api/online';
import { closeDatabase } from '@/shared/db/database';
import { forgetStates } from '@/shared/sync/engine';
import { useEconomyStore } from '@/shared/stores/economy';
import { useToast } from '@/shared/stores/toast';
import { files } from './mocks/file-system';
import { items, prompts } from './mocks/keychain';
import { server } from './server';

if (!globalThis.crypto?.getRandomValues) Object.defineProperty(globalThis, 'crypto', { value: webcrypto });

configure({ asyncUtilTimeout: 10_000 });

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => {
  server.resetHandlers();
  queryClient.clear();
  closeDatabase();
  forgetStates();
  items.clear();
  prompts.length = 0;
  files.clear();
  useToast.setState({ toast: null });
  useEconomyStore.setState({ selected: null });
  useOnline.setState({ online: true });
});
afterAll(() => server.close());

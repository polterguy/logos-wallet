import { QueryClient } from '@tanstack/react-query';
import { LogosError } from './errors';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // SQLite reads work offline, and the server client reports being offline itself.
      networkMode: 'always',
      staleTime: 10_000,
      // The client already retries a timed-out GET once (frontend.md 4.1).
      retry: (count, error) => count < 1 && error instanceof LogosError && error.kind === 'network',
    },
    mutations: { networkMode: 'always', retry: false },
  },
});

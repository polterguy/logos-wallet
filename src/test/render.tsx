import { BottomSheetModalProvider } from '@gorhom/bottom-sheet';
import { QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { exportPkcs8, type KeyPair } from '@/core';
import { queryClient } from '@/shared/api/query-client';
import { importMainKey } from '@/shared/keys';
import { addEconomy, findEconomy } from '@/shared/sync';
import { ToastHost } from '@/shared/ui/toast';
import { setSetting } from '@/shared/db/settings';

/** A screen with the app's real providers and the toast host. */
export const renderApp = (screen: ReactElement) =>
  render(
    <QueryClientProvider client={queryClient}>
      <BottomSheetModalProvider>
        {screen}
        <ToastHost />
      </BottomSheetModalProvider>
    </QueryClientProvider>,
  );

/** A phone that holds this key and has verified this economy. */
export async function setUp(key: KeyPair, economy: { id: string; server: string }) {
  setSetting('backup-at', '1');
  await importMainKey(exportPkcs8(key.privateKey));
  await addEconomy(await findEconomy(economy.id, economy.server), economy.server);
}

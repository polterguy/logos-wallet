import NetInfo from '@react-native-community/netinfo';
import { focusManager } from '@tanstack/react-query';
import { AppState } from 'react-native';
import { create } from 'zustand';
import { OfflineError } from './errors';

export const useOnline = create<{ online: boolean }>(() => ({ online: true }));
export const assertOnline = () => {
  if (!useOnline.getState().online) throw new OfflineError();
};

/** Follows the network and the app state, so polling stops offline and in the background. */
export function watchConnection() {
  const net = NetInfo.addEventListener((s) => useOnline.setState({ online: s.isConnected !== false }));
  const app = AppState.addEventListener('change', (s) => focusManager.setFocused(s === 'active'));
  return () => {
    net();
    app.remove();
  };
}

/** Poll every `ms` while online, easing off to a minute after three failures (frontend.md 7.4). */
export const pollEvery =
  (ms: number) =>
  (query: { state: { fetchFailureCount: number; errorUpdateCount: number; status: string } }) =>
    !useOnline.getState().online
      ? false
      : query.state.status === 'error' && query.state.errorUpdateCount >= 3
        ? 60_000
        : ms;

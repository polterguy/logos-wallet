import { router } from 'expo-router';
import { errorText, LogosError } from '@/shared/api/errors';
import type { EconomyRow } from '@/shared/db/economies';
import { hostOf } from '@/shared/lib/format';
import { UnknownOutcomeError, type Submitted } from '@/shared/sync';

/** Where every transfer ends: the Sent or Not sent screen (frontend.md 11.3). */
export const showSent = (r: Submitted) =>
  router.replace(`/wallet/sent?economy=${r.economy.id}&op=${r.entry.operation}`);

export function showNotSent(e: unknown, t: { economy: EconomyRow; to: string; amount: string }) {
  const params: Record<string, string> = {
    economy: t.economy.id,
    to: t.to,
    amount: t.amount,
    reason: errorText(e),
    // A refusal is certain. After silence, the app may not promise that nothing left.
    certain: e instanceof UnknownOutcomeError ? 'no' : 'yes',
  };
  if (e instanceof LogosError && e.status)
    params.said = `${e.status} · ${e.detail || hostOf(t.economy.home)}`;
  router.replace({ pathname: '/wallet/sent', params });
}

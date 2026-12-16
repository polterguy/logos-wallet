import { EconomySwitcher } from '@/features/economies';
import { LiveLedgerScreen } from '@/features/ledger';

export default function Route() {
  return <LiveLedgerScreen switcher={<EconomySwitcher />} />;
}

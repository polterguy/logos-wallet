import { EconomySwitcher } from '@/features/economies';
import { VerifyScreen } from '@/features/ledger';

export default function Route() {
  return <VerifyScreen switcher={<EconomySwitcher />} />;
}

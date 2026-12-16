import { EconomySwitcher } from '@/features/economies';
import { ReceiveScreen } from '@/features/wallet';

export default function Route() {
  return <ReceiveScreen switcher={<EconomySwitcher />} />;
}

import { EconomySwitcher } from '@/features/economies';
import { HistoryScreen } from '@/features/wallet';

export default function Route() {
  return <HistoryScreen switcher={<EconomySwitcher />} />;
}

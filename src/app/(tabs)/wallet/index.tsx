import { EconomySwitcher } from '@/features/economies';
import { HomeScreen } from '@/features/wallet';

export default function Route() {
  return <HomeScreen switcher={<EconomySwitcher />} />;
}

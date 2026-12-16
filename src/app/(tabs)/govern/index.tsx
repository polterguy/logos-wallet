import { EconomySwitcher } from '@/features/economies';
import { ProposalsScreen } from '@/features/governance';

export default function Route() {
  return <ProposalsScreen switcher={<EconomySwitcher />} />;
}

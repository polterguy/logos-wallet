import { EconomySwitcher } from '@/features/economies';
import { TradeScreen } from '@/features/exchange';
import { HistoryScreen, HomeScreen } from '@/features/wallet';
import { useTrades } from '@/shared/db/hooks';
import { isOpen } from '@/shared/db/trades';
import { useLayout } from '@/shared/lib/layout';
import { Panes } from '@/shared/ui';

/** Home, with an open trade (or the history) beside it when there is room or a second screen. */
export default function Route() {
  const { size, dual } = useLayout();
  const open = useTrades().find(isOpen);
  const home = <HomeScreen switcher={<EconomySwitcher />} />;
  if (size !== 'expanded' && !dual) return home;
  return (
    <Panes>
      {home}
      {open ? (
        <TradeScreen key={open.hashlock} hashlock={open.hashlock} embedded />
      ) : (
        <HistoryScreen embedded />
      )}
    </Panes>
  );
}

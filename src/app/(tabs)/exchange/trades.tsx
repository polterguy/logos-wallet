import { useState } from 'react';
import { TradeScreen, TradesScreen } from '@/features/exchange';
import { useLayout } from '@/shared/lib/layout';
import { EmptyState, Panes, Screen } from '@/shared/ui';

export default function Route() {
  const { size } = useLayout();
  const [hashlock, setHashlock] = useState<string>();
  if (size === 'compact') return <TradesScreen />;
  return (
    <Panes>
      <TradesScreen onOpen={setHashlock} />
      {hashlock ? (
        <TradeScreen key={hashlock} hashlock={hashlock} embedded />
      ) : (
        <Screen>
          <EmptyState icon="swap" title="Pick a trade to see its steps" />
        </Screen>
      )}
    </Panes>
  );
}

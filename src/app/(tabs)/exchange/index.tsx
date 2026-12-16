import { useState } from 'react';
import { MarketsScreen, PairScreen } from '@/features/exchange';
import { LiveLedgerScreen } from '@/features/ledger';
import { useLayout } from '@/shared/lib/layout';
import { usePairs, type PairSummary } from '@/shared/sync';
import { Panes } from '@/shared/ui';

/** Below this, a third column leaves none of them room to read. */
const THREE_PANES = 1200;

/** Phones show the markets. Wider windows add the pair's chart, then the live ledger. */
export default function Route() {
  const { size, width } = useLayout();
  const { pairs } = usePairs();
  const [picked, setPicked] = useState<PairSummary>();
  const pair = picked ?? pairs[0];
  if (size === 'compact') return <MarketsScreen />;
  const markets = <MarketsScreen onOpen={setPicked} />;
  if (!pair) return markets;
  const chart = <PairScreen key={pair.a.id + pair.b.id} a={pair.a.id} b={pair.b.id} embedded />;
  return width < THREE_PANES ? (
    <Panes>
      {markets}
      {chart}
    </Panes>
  ) : (
    <Panes flex={[3, 5, 3]}>
      {markets}
      {chart}
      <LiveLedgerScreen embedded />
    </Panes>
  );
}

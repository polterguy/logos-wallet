import { useState } from 'react';
import { EconomySwitcher } from '@/features/economies';
import { EldersScreen, ProposalDetailScreen, ProposalsScreen } from '@/features/governance';
import { useLayout } from '@/shared/lib/layout';
import { Panes } from '@/shared/ui';

export default function Route() {
  const { size } = useLayout();
  const [id, setId] = useState<string>();
  if (size === 'compact') return <ProposalsScreen switcher={<EconomySwitcher />} />;
  return (
    <Panes>
      <ProposalsScreen switcher={<EconomySwitcher />} onOpen={setId} />
      {id ? <ProposalDetailScreen key={id} id={id} embedded /> : <EldersScreen embedded />}
    </Panes>
  );
}

import { EmptyState, Screen } from '@/shared/ui';

export default function Route() {
  return (
    <Screen title="Soon">
      <EmptyState icon="clock" title="Not built yet" />
    </Screen>
  );
}

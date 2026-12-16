import { useLocalSearchParams } from 'expo-router';
import { ProposalDetailScreen } from '@/features/governance';

export default function Route() {
  return <ProposalDetailScreen id={useLocalSearchParams<{ id: string }>().id} />;
}

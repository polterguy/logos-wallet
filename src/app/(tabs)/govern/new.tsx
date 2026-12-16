import { useLocalSearchParams } from 'expo-router';
import { NewProposalScreen } from '@/features/governance';

export default function Route() {
  return <NewProposalScreen type={useLocalSearchParams<{ type?: 'mint' | 'elder.add' }>().type} />;
}

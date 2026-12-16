import { useLocalSearchParams } from 'expo-router';
import { AddEconomyScreen } from '@/features/economies';

export default function Route() {
  const p = useLocalSearchParams<{ id?: string; server?: string }>();
  return <AddEconomyScreen key={`${p.id}${p.server}`} id={p.id} server={p.server} />;
}

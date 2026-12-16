import { Redirect } from 'expo-router';
import { hasMainKey } from '@/shared/keys';

export default function Index() {
  return <Redirect href={hasMainKey() ? '/wallet' : '/welcome'} />;
}

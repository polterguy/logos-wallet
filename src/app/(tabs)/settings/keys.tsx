import { shareCurrentBackup } from '@/features/onboarding';
import { KeysScreen } from '@/features/settings';

export default function Route() {
  return <KeysScreen onShareBackup={shareCurrentBackup} />;
}

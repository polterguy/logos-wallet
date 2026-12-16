import * as Haptics from 'expo-haptics';
import { usePreferences } from '@/shared/stores/preferences';

const run = (f: () => Promise<void>) => {
  if (usePreferences.getState().haptics) f().catch(() => undefined);
};
export const haptic = {
  tap: () => run(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)),
  success: () => run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
  error: () => run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)),
};

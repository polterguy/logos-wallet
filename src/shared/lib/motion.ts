import { useReducedMotion } from 'react-native-reanimated';
import { usePreferences } from '@/shared/stores/preferences';

/** True when the phone or the app's own switch asks for less motion. */
export function useLessMotion(): boolean {
  const system = useReducedMotion();
  return usePreferences((s) => s.reduceMotion) || system;
}

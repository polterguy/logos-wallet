import type { ReactNode } from 'react';
import { useWindowDimensions, View } from 'react-native';

/**
 * One part of a wrapping row. Its smallest width grows with the system text size, so large text moves a part to the
 * next line instead of breaking its words (frontend.md 11.7).
 */
export function Grow({ base, children }: { base: number; children: ReactNode }) {
  const { fontScale, width } = useWindowDimensions();
  const basis = Math.min(base * Math.max(1, fontScale), width - 48);
  return <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: basis, minWidth: basis }}>{children}</View>;
}

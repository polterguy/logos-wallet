import type { ReactNode } from 'react';
import { View, type ViewProps } from 'react-native';

export const Glass = () => null;
export const GlassBackdrop = (p: ViewProps) => <View {...p} />;
export const GlassProvider = ({ children }: { children: ReactNode }) => <>{children}</>;
export const supportsSystemGlass = () => false;

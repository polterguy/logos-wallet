import {
  Glass as LibraryGlass,
  GlassBackdrop as LibraryBackdrop,
  GlassProvider as LibraryProvider,
  supportsSystemGlass,
} from '@minalranjit/react-native-liquidglass';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState, type ReactNode } from 'react';
import { AccessibilityInfo, StyleSheet, View, type ViewProps } from 'react-native';
import { cn } from '@/shared/lib/cn';
import { alpha, useTheme, type ColorToken } from '@/shared/ui/theme';

/** The only file that knows the glass library (frontend.md 11.1). */
export type GlassVariant = 'card' | 'bar' | 'sheet' | 'control';
export type GlassProps = ViewProps & {
  variant?: GlassVariant;
  radius?: number;
  tint?: ColorToken;
  /** The backdrop to bend, when the glass floats outside its screen (the tab bar). */
  backdropId?: string;
  children?: ReactNode;
};

const RADIUS: Record<GlassVariant, number> = { card: 20, bar: 32, sheet: 28, control: 12 };
const FILL: Record<GlassVariant, string> = {
  card: 'bg-glass-card',
  bar: 'bg-glass-bar',
  sheet: 'bg-sheet',
  control: 'bg-glass-card',
};
const BLUR: Record<GlassVariant, number> = { card: 26, bar: 30, sheet: 40, control: 20 };
const EDGES = { start: { x: 0.05, y: 0 }, end: { x: 0.4, y: 1 } };

function useReduceTransparency() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceTransparencyEnabled().then(setReduced, () => undefined);
    const sub = AccessibilityInfo.addEventListener('reduceTransparencyChanged', setReduced);
    return () => sub.remove();
  }, []);
  return reduced;
}

/** The glass itself, behind a component's own content. Give the same radius to the component. */
export function GlassFill({
  variant = 'card',
  radius = RADIUS[variant],
  tint,
  backdropId,
}: Pick<GlassProps, 'variant' | 'radius' | 'tint' | 'backdropId'>) {
  const solid = useReduceTransparency();
  const { colors, scheme } = useTheme();
  const shape = [StyleSheet.absoluteFill, { borderRadius: radius }, styles.clip];
  if (solid) return <View pointerEvents="none" className="bg-card" style={shape} />;
  return (
    <View pointerEvents="none" style={shape}>
      <LibraryGlass
        style={StyleSheet.absoluteFill}
        radius={radius}
        intensity={BLUR[variant]}
        tint={tint ? colors[tint] : undefined}
        highlight={scheme === 'dark' ? 0.5 : 0.8}
        tone={scheme}
        backdropId={backdropId}
      />
      <View className={cn('absolute inset-0', FILL[variant])} />
      <LinearGradient
        colors={[alpha('#FFFFFF', 0.05), alpha('#FFFFFF', 0)]}
        locations={[0, 0.45]}
        {...EDGES}
        style={StyleSheet.absoluteFill}
      />
      <View className="absolute inset-x-0 top-0 h-px bg-glass-hi" />
    </View>
  );
}

export function Glass({
  variant = 'card',
  radius = RADIUS[variant],
  tint,
  backdropId,
  className,
  style,
  children,
  ...rest
}: GlassProps) {
  return (
    <View
      className={cn('border border-border', className)}
      style={[{ borderRadius: radius }, style]}
      {...rest}
    >
      <GlassFill variant={variant} radius={radius} tint={tint} backdropId={backdropId} />
      {children}
    </View>
  );
}

export function GlassProvider({ backdropId, children }: { backdropId?: string; children: ReactNode }) {
  const { colors } = useTheme();
  return (
    <LibraryProvider backdropId={backdropId} theme={{ accent: colors.accent, danger: colors.danger }}>
      {children}
    </LibraryProvider>
  );
}

/** The screen's content: what floating glass beside it looks through. */
export function GlassBackdrop({ className, ...rest }: ViewProps) {
  return (
    <View className={cn('flex-1 bg-bg', className)}>
      <LibraryBackdrop style={styles.fill} {...rest} />
    </View>
  );
}

export { supportsSystemGlass };

const styles = StyleSheet.create({ clip: { overflow: 'hidden' }, fill: { flex: 1 } });

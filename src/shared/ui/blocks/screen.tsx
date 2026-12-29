import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useId, useState, type ReactElement, type ReactNode } from 'react';
import { KeyboardAvoidingView, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { queryClient } from '@/shared/api/query-client';
import { cn } from '@/shared/lib/cn';
import { useLayout } from '@/shared/lib/layout';
import { useChrome } from '@/shared/stores/chrome';
import { IconButton } from './action-button';
import { GlassBackdrop, GlassProvider } from '@/shared/ui/glass';
import { Text } from '@/shared/ui/text';
import { alpha, useTheme } from '@/shared/ui/theme';

export type ScreenProps = {
  title?: string;
  subtitle?: string;
  /** Replaces the title: the economy switcher, or Home's profile button. */
  header?: ReactNode;
  back?: boolean | (() => void);
  right?: ReactNode;
  /** Fixed at the bottom, under a line. A screen with a footer hides the tab bar. */
  footer?: ReactNode;
  tabBar?: boolean;
  /** forms and details 560, lists 720 (frontend.md 11.6). */
  width?: 'form' | 'list';
  banner?: ReactNode;
  children?: ReactNode;
  /** For screens whose content scrolls itself (FlashList). */
  scroll?: boolean;
  onRefresh?: () => Promise<unknown>;
  testID?: string;
};

export const goBack = () => (router.canGoBack() ? router.back() : router.dismissTo('/wallet'));

/** Space the floating tab bubble covers. */
export function useTabSpace() {
  const insets = useSafeAreaInsets();
  return useLayout().rail ? 24 + insets.bottom : 64 + 26 + 16 + insets.bottom;
}

/** Every screen: the faint tint, the header, scrolling content inside the glass backdrop, and the footer. */
export function Screen({
  title,
  subtitle,
  header,
  back,
  right,
  footer,
  tabBar = !footer,
  width = 'form',
  banner,
  children,
  scroll = true,
  onRefresh,
  testID,
}: ScreenProps) {
  const id = useId();
  const backdropId = `page-${id}`;
  const insets = useSafeAreaInsets();
  const tabSpace = useTabSpace();
  const { colors } = useTheme();
  const [scrolled, setScrolled] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  useFocusEffect(
    useCallback(() => {
      useChrome.getState().set({ backdropId, tabBar });
      // Coming back to a screen refreshes what may have changed meanwhile (frontend.md 7.4).
      void queryClient.refetchQueries({ type: 'active', stale: true });
    }, [backdropId, tabBar]),
  );

  const edge = useAnimatedStyle(() => ({ opacity: withTiming(scrolled ? 1 : 0, { duration: 160 }) }));
  const column = cn('w-full self-center', width === 'form' ? 'max-w-form' : 'max-w-list');
  const bottom = tabBar ? tabSpace : 24;

  const refresh: ReactElement<React.ComponentProps<typeof RefreshControl>> | undefined = onRefresh && (
    <RefreshControl
      refreshing={refreshing}
      tintColor={colors.accent}
      onRefresh={() => {
        setRefreshing(true);
        void onRefresh().finally(() => setRefreshing(false));
      }}
    />
  );

  return (
    <GlassProvider backdropId={backdropId}>
      <GlassBackdrop testID={testID}>
        <LinearGradient
          pointerEvents="none"
          colors={[colors.amb, 'transparent']}
          locations={[0, 0.38]}
          style={StyleSheet.absoluteFill}
        />
        <View style={{ paddingTop: insets.top }}>
          {header || title || right ? (
            <View
              className={cn(
                'min-h-header flex-row flex-wrap content-center items-center gap-2 px-4 py-1',
                column,
              )}
            >
              {back ? (
                <IconButton icon="back" label="Back" onPress={typeof back === 'function' ? back : goBack} />
              ) : null}
              {/* In a narrow pane the buttons move to a second line rather than squeeze the switcher. */}
              <View className={cn('shrink grow', header ? 'min-w-40' : null)}>
                {header ?? (
                  <>
                    <Text variant="heading" accessibilityRole="header">
                      {title}
                    </Text>
                    {subtitle ? <Text variant="small">{subtitle}</Text> : null}
                  </>
                )}
              </View>
              {right ? <View className="ml-auto flex-row items-center gap-2">{right}</View> : null}
            </View>
          ) : null}
        </View>
        <KeyboardAvoidingView className="flex-1" behavior="padding">
          <View className="flex-1">
            {scroll ? (
              <ScrollView
                className="flex-1"
                keyboardShouldPersistTaps="handled"
                scrollEventThrottle={32}
                onScroll={(e) => setScrolled(e.nativeEvent.contentOffset.y > 4)}
                contentContainerStyle={{ paddingBottom: bottom }}
                refreshControl={refresh}
              >
                <View className={cn('gap-4 px-5 pt-1', column)}>
                  {banner}
                  {children}
                </View>
              </ScrollView>
            ) : (
              <View className={cn('flex-1 px-5', column)}>
                {banner}
                {children}
              </View>
            )}
            <Animated.View pointerEvents="none" style={[styles.edge, edge]}>
              <LinearGradient colors={[colors.bg, alpha(colors.bg, 0)]} style={StyleSheet.absoluteFill} />
            </Animated.View>
          </View>
          {footer ? (
            <View className="border-t border-line" style={{ paddingBottom: Math.max(insets.bottom, 16) }}>
              <View className={cn('gap-2.5 px-5 pt-3', column)}>{footer}</View>
            </View>
          ) : null}
        </KeyboardAvoidingView>
      </GlassBackdrop>
    </GlassProvider>
  );
}

const styles = StyleSheet.create({ edge: { position: 'absolute', top: 0, left: 0, right: 0, height: 30 } });

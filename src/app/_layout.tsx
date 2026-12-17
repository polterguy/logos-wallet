import '../../global.css';
import { BottomSheetModalProvider } from '@gorhom/bottom-sheet';
import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold } from '@expo-google-fonts/inter';
import { JetBrainsMono_400Regular, JetBrainsMono_500Medium } from '@expo-google-fonts/jetbrains-mono';
import {
  SpaceGrotesk_500Medium,
  SpaceGrotesk_600SemiBold,
  SpaceGrotesk_700Bold,
} from '@expo-google-fonts/space-grotesk';
import { QueryClientProvider } from '@tanstack/react-query';
import { PortalHost } from '@rn-primitives/portal';
import { useFonts } from 'expo-font';
import { colorScheme } from 'nativewind';
import { useEffect } from 'react';
import { Stack } from 'expo-router/stack';
import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useTradeWatcher } from '@/features/exchange';
import { hydrateOperator } from '@/features/operator';
import { queryClient } from '@/shared/api/query-client';
import { useEconomyStore } from '@/shared/stores/economy';
import { usePreferences } from '@/shared/stores/preferences';
import { useStartup } from '@/shared/sync';
import { GlassProvider } from '@/shared/ui/glass';
import { LockGate } from '@/shared/ui/blocks/lock-gate';
import { themeVariables, useTheme } from '@/shared/ui/theme';
import { ToastHost } from '@/shared/ui/toast';

usePreferences.getState().hydrate();
useEconomyStore.getState().hydrate();
void hydrateOperator();

export default function RootLayout() {
  const { scheme, colors } = useTheme();
  const [fonts] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    SpaceGrotesk_500Medium,
    SpaceGrotesk_600SemiBold,
    SpaceGrotesk_700Bold,
    JetBrainsMono_400Regular,
    JetBrainsMono_500Medium,
  });
  // For what the system draws: the keyboard, menus and glass.
  const theme = usePreferences((s) => s.theme);
  useEffect(() => colorScheme.set(theme), [theme]);
  useStartup();
  useTradeWatcher();
  if (!fonts) return null;
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <View style={[{ flex: 1 }, themeVariables[scheme]]}>
        <SafeAreaProvider>
          <QueryClientProvider client={queryClient}>
            <GlassProvider>
              <BottomSheetModalProvider>
                <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
                <LockGate>
                  <Stack
                    screenOptions={{
                      headerShown: false,
                      contentStyle: { backgroundColor: colors.bg },
                      statusBarStyle: scheme === 'dark' ? 'light' : 'dark',
                    }}
                  />
                </LockGate>
                <ToastHost />
                <PortalHost />
              </BottomSheetModalProvider>
            </GlassProvider>
          </QueryClientProvider>
        </SafeAreaProvider>
      </View>
    </GestureHandlerRootView>
  );
}

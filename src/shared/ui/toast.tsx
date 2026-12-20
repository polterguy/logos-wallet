import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { FadeIn, FadeInUp, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLayout } from '@/shared/lib/layout';
import { useLessMotion } from '@/shared/lib/motion';
import { useChrome } from '@/shared/stores/chrome';
import { useToast, type ToastTone } from '@/shared/stores/toast';
import { Glass } from '@/shared/ui/glass';
import { AppIcon, type IconName } from '@/shared/ui/blocks/app-icon';
import { Text } from '@/shared/ui/text';

const LOOK: Record<ToastTone, { icon: IconName; color: 'up' | 'info' | 'warn' | 'danger'; badge: string }> = {
  ok: { icon: 'check', color: 'up', badge: 'bg-up-glass' },
  info: { icon: 'info', color: 'info', badge: 'bg-info-glass' },
  warn: { icon: 'alert', color: 'warn', badge: 'bg-warn-glass' },
  err: { icon: 'x', color: 'danger', badge: 'bg-down-glass' },
};

/** One glass pill under the header, gone after 2.6 s. */
export function ToastHost() {
  const { toast, hide } = useToast();
  const insets = useSafeAreaInsets();
  const less = useLessMotion();
  const { dual, width } = useLayout();
  const backdropId = useChrome((s) => s.backdropId);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => hide(toast.id), 2600);
    return () => clearTimeout(t);
  }, [toast, hide]);

  if (!toast) return null;
  const look = LOOK[toast.tone];
  return (
    <View
      pointerEvents="none"
      className="absolute inset-x-0 items-center px-5"
      style={{ top: Math.max(insets.top + 8, 62), right: dual ? width / 2 : 0 }}
    >
      <Animated.View
        key={toast.id}
        entering={less ? FadeIn.duration(200) : FadeInUp.duration(380)}
        exiting={FadeOut.duration(300)}
        accessibilityLiveRegion="polite"
        accessibilityRole="alert"
      >
        <Glass
          variant="bar"
          radius={16}
          backdropId={backdropId}
          className="max-w-sm flex-row items-center gap-2.5 py-2.5 pl-2.5 pr-3.5"
        >
          <View className={`size-7 items-center justify-center rounded-full ${look.badge}`}>
            <AppIcon name={look.icon} size={16} color={look.color} strokeWidth={2} />
          </View>
          <Text className="shrink font-sans-semibold text-toast">{toast.text}</Text>
        </Glass>
      </Animated.View>
    </View>
  );
}

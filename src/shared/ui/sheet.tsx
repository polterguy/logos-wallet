import {
  BottomSheetBackdrop,
  BottomSheetModal,
  BottomSheetScrollView,
  type BottomSheetBackdropProps,
  type BottomSheetBackgroundProps,
} from '@gorhom/bottom-sheet';
import { useEffect, useRef, type ReactNode } from 'react';
import { useWindowDimensions, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useKeyboardHeight } from '@/shared/lib/keyboard';
import { useLayout } from '@/shared/lib/layout';
import { haptic } from '@/shared/lib/haptics';
import { Glass } from '@/shared/ui/glass';
import { Text } from '@/shared/ui/text';

const Backdrop = (p: BottomSheetBackdropProps) => (
  <BottomSheetBackdrop {...p} appearsOnIndex={0} disappearsOnIndex={-1} opacity={0.45} />
);
const Background = ({ style, pointerEvents }: BottomSheetBackgroundProps) => (
  <Glass variant="sheet" style={style} pointerEvents={pointerEvents} />
);
const Handle = () => (
  <View className="items-center pb-1 pt-2.5" accessibilityLabel="Drag down to close">
    <View className="h-1 w-11 rounded-full bg-line" />
  </View>
);

export type SheetProps = {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  /** Change it to shake the sheet once. */ shake?: number;
};

export function Sheet({ open, onClose, title, children, shake = 0 }: SheetProps) {
  const ref = useRef<BottomSheetModal>(null);
  const insets = useSafeAreaInsets();
  const { height, width } = useWindowDimensions();
  const { dual } = useLayout();
  const keyboard = useKeyboardHeight();
  const x = useSharedValue(0);

  // Dismissing a sheet that never opened leaves it unable to open later.
  const presented = useRef(false);
  useEffect(() => {
    if (open) ref.current?.present();
    else if (presented.current) ref.current?.dismiss();
    presented.current = open;
  }, [open]);
  useEffect(() => {
    if (!shake) return;
    haptic.error();
    x.set(withSequence(...[-8, 8, -5, 5, 0].map((v) => withTiming(v, { duration: 60 }))));
  }, [shake, x]);
  const moved = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));

  return (
    <BottomSheetModal
      ref={ref}
      onDismiss={onClose}
      backdropComponent={Backdrop}
      backgroundComponent={Background}
      handleComponent={Handle}
      maxDynamicContentSize={height * 0.86}
      keyboardBehavior="interactive"
      keyboardBlurBehavior="restore"
      style={
        dual
          ? { marginRight: width / 2 + 20, marginLeft: 12 }
          : width > 640
            ? { marginHorizontal: (width - 560) / 2 }
            : undefined
      }
      accessible={false}
    >
      <BottomSheetScrollView
        keyboardShouldPersistTaps="handled"
        // The sheet grows by what the keyboard covers, so its fields and button stay in view.
        contentContainerStyle={{
          paddingBottom: Math.max(insets.bottom, 20) + (keyboard ? keyboard + 12 : 0),
        }}
      >
        <Animated.View style={moved}>
          <View className="gap-4 px-5 pt-2">
            {title ? (
              <Text variant="sheet-title" accessibilityRole="header">
                {title}
              </Text>
            ) : null}
            {children}
          </View>
        </Animated.View>
      </BottomSheetScrollView>
    </BottomSheetModal>
  );
}

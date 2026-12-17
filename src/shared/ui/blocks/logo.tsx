import { View } from 'react-native';
import { Text } from '@/shared/ui/text';

export const Logo = ({ large }: { large?: boolean }) => (
  <View
    className={`items-center justify-center rounded-card border border-accent-edge bg-accent ${large ? 'size-22' : 'size-16'}`}
    accessible
    accessibilityRole="image"
    accessibilityLabel="Logos"
  >
    <Text
      className={`font-display-bold text-accent-ink ${large ? 'text-display' : 'text-hero'}`}
      maxFontSizeMultiplier={1}
    >
      λ
    </Text>
  </View>
);

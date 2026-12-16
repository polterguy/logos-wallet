import { View } from 'react-native';
import { Card, Skeleton, SkeletonRows, Text } from '@/shared/ui';

/** Home in grey while the ledgers load. */
export const HomeSkeleton = ({ label }: { label: string }) => (
  <View className="gap-4" testID="home-loading">
    <Skeleton className="h-3 w-32" />
    <Skeleton className="h-10 w-52" />
    <Card>
      <Skeleton className="h-36 rounded-card" />
    </Card>
    <View className="flex-row gap-2.5">
      {[0, 1, 2].map((i) => (
        <View key={i} className="flex-1">
          <Skeleton className="h-12 rounded-control" />
        </View>
      ))}
    </View>
    <Card>
      <SkeletonRows />
    </Card>
    <Text variant="sub" align="center" accessibilityLiveRegion="polite">
      {label}
    </Text>
  </View>
);

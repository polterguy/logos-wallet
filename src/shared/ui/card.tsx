import { View } from 'react-native';
import { cn } from '@/shared/lib/cn';
import { GlassFill } from '@/shared/ui/glass';
import { Text, TextClassContext, type TextProps } from '@/shared/ui/text';

type ViewProps = React.ComponentProps<typeof View> & React.RefAttributes<View>;

/** React Native Reusables' Card on glass (design.md 4). */
function Card({ className, children, ...props }: ViewProps) {
  return (
    <TextClassContext.Provider value={undefined}>
      <View className={cn('gap-3 rounded-card border border-border p-4', className)} {...props}>
        <GlassFill variant="card" />
        {children}
      </View>
    </TextClassContext.Provider>
  );
}

const CardHeader = ({ className, ...props }: ViewProps) => (
  <View className={cn('flex-row flex-wrap items-center justify-between gap-2', className)} {...props} />
);
const CardTitle = ({ className, ...props }: TextProps) => (
  <Text role="heading" aria-level={3} variant="heading" className={cn('shrink', className)} {...props} />
);
const CardDescription = (props: TextProps) => <Text variant="sub" {...props} />;
const CardContent = ({ className, ...props }: ViewProps) => (
  <View className={cn('gap-3', className)} {...props} />
);
const CardFooter = ({ className, ...props }: ViewProps) => (
  <View className={cn('flex-row flex-wrap gap-2.5', className)} {...props} />
);

export { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle };

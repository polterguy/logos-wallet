import { useWindowDimensions } from 'react-native';
import * as TabsPrimitive from '@rn-primitives/tabs';
import { cn } from '@/shared/lib/cn';
import { TextClassContext } from '@/shared/ui/text';

/** React Native Reusables' Tabs as the segmented bar of the mockups. */
const Tabs = ({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.Root>) => (
  <TabsPrimitive.Root className={cn('gap-2', className)} {...props} />
);

function TabsList({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.List>) {
  return (
    <TabsPrimitive.List
      className={cn(
        'flex-row flex-wrap items-stretch rounded-control border border-border bg-muted p-1',
        className,
      )}
      {...props}
    />
  );
}

function TabsTrigger({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.Trigger>) {
  const { value } = TabsPrimitive.useRootContext();
  const on = value === props.value;
  // With large text a part is as wide as its words and moves to the next line, instead of breaking them.
  const large = useWindowDimensions().fontScale > 1.3;
  return (
    <TextClassContext.Provider
      value={cn(
        'text-center font-sans-semibold text-small',
        on ? 'text-foreground' : 'text-muted-foreground',
      )}
    >
      <TabsPrimitive.Trigger
        className={cn(
          'min-h-9 flex-row items-center justify-center gap-1.5 rounded-lg px-1 py-1.5',
          large ? 'grow px-3' : 'flex-1',
          props.disabled && 'opacity-50',
          on && 'bg-background',
          className,
        )}
        {...props}
      />
    </TextClassContext.Provider>
  );
}

const TabsContent = (props: React.ComponentProps<typeof TabsPrimitive.Content>) => (
  <TabsPrimitive.Content {...props} />
);

export { Tabs, TabsContent, TabsList, TabsTrigger };

import * as ToggleGroupPrimitive from '@rn-primitives/toggle-group';
import * as React from 'react';
import { cn } from '@/shared/lib/cn';
import { GlassFill } from '@/shared/ui/glass';
import { TextClassContext } from '@/shared/ui/text';
import { toggleTextVariants, toggleVariants, type ToggleVariant } from '@/shared/ui/toggle';

const VariantContext = React.createContext<ToggleVariant['variant']>('default');

/** React Native Reusables' ToggleGroup: filters, quick amounts and chart ranges. */
function ToggleGroup({
  className,
  variant,
  children,
  ...props
}: React.ComponentProps<typeof ToggleGroupPrimitive.Root> & ToggleVariant) {
  return (
    <ToggleGroupPrimitive.Root
      className={cn('flex-row items-center', variant === 'outline' && 'gap-2', className)}
      {...props}
    >
      <VariantContext.Provider value={variant}>{children}</VariantContext.Provider>
    </ToggleGroupPrimitive.Root>
  );
}

function ToggleGroupItem({
  className,
  children,
  ...props
}: Omit<React.ComponentProps<typeof ToggleGroupPrimitive.Item>, 'children'> & {
  children?: React.ReactNode;
}) {
  const variant = React.useContext(VariantContext);
  const { value } = ToggleGroupPrimitive.useRootContext();
  const pressed = ToggleGroupPrimitive.utils.getIsSelected(value, props.value);
  return (
    <TextClassContext.Provider value={toggleTextVariants({ variant, pressed })}>
      <ToggleGroupPrimitive.Item
        className={cn(
          toggleVariants({ variant, pressed }),
          variant !== 'outline' && 'flex-1',
          props.disabled && 'opacity-50',
          className,
        )}
        hitSlop={6}
        {...props}
      >
        {variant === 'outline' && !pressed ? <GlassFill variant="control" radius={999} /> : null}
        {children}
      </ToggleGroupPrimitive.Item>
    </TextClassContext.Provider>
  );
}

export { ToggleGroup, ToggleGroupItem };

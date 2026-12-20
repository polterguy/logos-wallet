import * as AvatarPrimitive from '@rn-primitives/avatar';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/shared/lib/cn';
import { TextClassContext } from '@/shared/ui/text';

// React Native Reusables' Avatar. People and economies have no pictures here, so the fallback, in a tone, is what shows.
const avatarVariants = cva('relative flex shrink-0 overflow-hidden rounded-full', {
  variants: { size: { sm: 'size-8', default: 'size-10', lg: 'size-14' } },
  defaultVariants: { size: 'default' },
});
const fallbackVariants = cva('flex size-full flex-row items-center justify-center rounded-full', {
  variants: {
    tone: {
      accent: 'bg-accent-soft',
      info: 'bg-info-soft',
      warn: 'bg-warn-soft',
      up: 'bg-up-soft',
      down: 'bg-down-soft',
      danger: 'bg-destructive-soft',
    },
  },
  defaultVariants: { tone: 'accent' },
});
const fallbackTextVariants = cva('', {
  variants: {
    tone: {
      accent: 'text-primary',
      info: 'text-info',
      warn: 'text-warn',
      up: 'text-up',
      down: 'text-down',
      danger: 'text-destructive',
    },
  },
  defaultVariants: { tone: 'accent' },
});

function Avatar({
  className,
  size,
  ...props
}: React.ComponentProps<typeof AvatarPrimitive.Root> & VariantProps<typeof avatarVariants>) {
  return <AvatarPrimitive.Root className={cn(avatarVariants({ size }), className)} {...props} />;
}

function AvatarImage({ className, ...props }: React.ComponentProps<typeof AvatarPrimitive.Image>) {
  return <AvatarPrimitive.Image className={cn('aspect-square size-full', className)} {...props} />;
}

function AvatarFallback({
  className,
  tone,
  ...props
}: React.ComponentProps<typeof AvatarPrimitive.Fallback> & VariantProps<typeof fallbackVariants>) {
  return (
    <TextClassContext.Provider value={fallbackTextVariants({ tone })}>
      <AvatarPrimitive.Fallback className={cn(fallbackVariants({ tone }), className)} {...props} />
    </TextClassContext.Provider>
  );
}

export { Avatar, AvatarFallback, AvatarImage };

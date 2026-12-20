import type { LucideIcon, LucideProps } from 'lucide-react-native';
import { cssInterop } from 'nativewind';
import * as React from 'react';
import { cn } from '@/shared/lib/cn';
import { TextClassContext } from '@/shared/ui/text';

type IconProps = LucideProps & { as: LucideIcon } & React.RefAttributes<LucideIcon>;

function IconImpl({ as: IconComponent, ...props }: IconProps) {
  return <IconComponent {...props} />;
}

cssInterop(IconImpl, {
  className: { target: 'style', nativeStyleToProp: { height: 'size', width: 'size', color: 'color' } },
});

/** React Native Reusables' Icon: any Lucide icon, coloured with classes. Round caps and a 1.75 stroke come from design.md 7. */
function Icon({ as: IconComponent, className, size = 20, strokeWidth = 1.75, ...props }: IconProps) {
  const textClass = React.useContext(TextClassContext);
  return (
    <IconImpl
      as={IconComponent}
      className={cn('text-foreground', textClass, className)}
      size={size}
      strokeWidth={strokeWidth}
      accessible={false}
      {...props}
    />
  );
}

export { Icon };
export type { IconProps };

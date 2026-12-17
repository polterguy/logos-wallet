import { TextInput } from 'react-native';
import { cn } from '@/shared/lib/cn';
import { useTheme } from '@/shared/ui/theme';

type InputProps = React.ComponentProps<typeof TextInput> & React.RefAttributes<TextInput>;

/**
 * React Native Reusables' Input, without its own box: a native text field can't hold glass, so the frame around it
 * (`Control` in shared/forms) draws the glass, the border and its states.
 */
function Input({ className, ...props }: InputProps) {
  const { colors } = useTheme();
  return (
    <TextInput
      className={cn(
        'min-h-10 min-w-0 shrink grow basis-10 py-2 font-inter text-field text-foreground',
        props.editable === false && 'opacity-50',
        className,
      )}
      placeholderTextColor={colors.ink3}
      selectionColor={colors.accent}
      autoCorrect={false}
      {...props}
    />
  );
}

export { Input };
export type { InputProps };

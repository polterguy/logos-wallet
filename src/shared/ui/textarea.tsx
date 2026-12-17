import { cn } from '@/shared/lib/cn';
import { Input, type InputProps } from '@/shared/ui/input';

/** React Native Reusables' Textarea: an Input with several lines, framed by `Control` in the same way. */
function Textarea({ className, multiline = true, ...props }: InputProps) {
  return (
    <Input className={cn('min-h-20', className)} multiline={multiline} textAlignVertical="top" {...props} />
  );
}

export { Textarea };

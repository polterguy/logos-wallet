import { initials as initialsOf, toneFor, type Tone } from '@/shared/lib/format';
import { Avatar, AvatarFallback } from '@/shared/ui/avatar';
import { Badge } from '@/shared/ui/badge';
import { Text } from '@/shared/ui/text';
import { AppIcon, type IconName } from './app-icon';

export type BadgeTone = Tone | 'danger';

export const StatusBadge = ({
  label,
  tone = 'accent',
  icon,
}: {
  label: string;
  tone?: BadgeTone;
  icon?: IconName;
}) => (
  <Badge variant={tone}>
    {icon ? <AppIcon name={icon} size={13} strokeWidth={2} /> : null}
    <Text className="shrink">{label}</Text>
  </Badge>
);

/** A gain or a loss: always an arrow and a sign, never colour alone. */
export function ChangeBadge({ value, text, plain }: { value: number; text: string; plain?: boolean }) {
  const up = value >= 0;
  const label = `${up ? '▲' : '▼'} ${text}`;
  const spoken = `${up ? 'Up' : 'Down'} ${text}`;
  if (plain)
    return (
      <Text variant="chip" tone={up ? 'up' : 'down'} accessibilityLabel={spoken}>
        {label}
      </Text>
    );
  return (
    <Badge variant={up ? 'gain' : 'loss'} accessible accessibilityLabel={spoken}>
      <Text>{label}</Text>
    </Badge>
  );
}

/** A person or economy as initials, or an icon, in a colour that stays the same for the same key. */
export function NameAvatar({
  name,
  id,
  icon,
  tone,
  size = 'default',
}: {
  name?: string;
  id?: string;
  icon?: IconName;
  tone?: BadgeTone;
  size?: 'sm' | 'default' | 'lg';
}) {
  // Every key starts with the same letters, so an unnamed one gets a person instead of initials.
  if (!icon && name?.startsWith('MFkwEw')) icon = 'user';
  return (
    <Avatar
      alt={name ?? ''}
      size={size}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <AvatarFallback tone={tone ?? toneFor(id ?? name ?? '')}>
        {icon ? (
          <AppIcon name={icon} size={size === 'lg' ? 26 : 18} />
        ) : (
          <Text
            variant={size === 'lg' ? 'title' : size === 'sm' ? 'chip' : 'button'}
            maxFontSizeMultiplier={1}
          >
            {initialsOf(name ?? '?')}
          </Text>
        )}
      </AvatarFallback>
    </Avatar>
  );
}

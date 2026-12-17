import type { ReactNode } from 'react';
import { Alert, AlertDescription, AlertTitle } from '@/shared/ui/alert';
import { ICONS, type IconName } from './app-icon';
import type { BadgeTone } from './badges';

type NoticeProps = {
  tone: BadgeTone;
  icon: IconName;
  title?: string;
  children?: ReactNode;
  action?: ReactNode;
};

export const Notice = ({ tone, icon, title, children, action }: NoticeProps) => (
  <Alert variant={tone} icon={ICONS[icon]}>
    {title ? <AlertTitle>{title}</AlertTitle> : null}
    {typeof children === 'string' ? <AlertDescription>{children}</AlertDescription> : children}
    {action}
  </Alert>
);

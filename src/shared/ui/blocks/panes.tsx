import { Children, Fragment, isValidElement, type ReactNode } from 'react';
import { View } from 'react-native';
import { useLayout } from '@/shared/lib/layout';

/**
 * Side-by-side screens with a thin line between them, or an empty gap where a hinge is (frontend.md 11.6). Each child
 * is one pane, and `flex` gives their shares.
 */
export function Panes({ children, flex }: { children: ReactNode; flex?: number[] }) {
  const { dual, hingeWidth } = useLayout();
  const panes = Children.toArray(children).filter(isValidElement);
  return (
    <View className="flex-1 flex-row bg-bg">
      {panes.map((p, i) => (
        <Fragment key={p.key ?? i}>
          {i ? dual ? <View style={{ width: hingeWidth }} /> : <View className="w-px bg-line" /> : null}
          <View style={{ flex: dual ? 1 : (flex?.[i] ?? 1) }}>{p}</View>
        </Fragment>
      ))}
    </View>
  );
}

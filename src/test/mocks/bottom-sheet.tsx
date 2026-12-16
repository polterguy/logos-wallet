import { useImperativeHandle, useState, type ReactNode, type Ref } from 'react';
import { View } from 'react-native';

export type Handle = { present: () => void; dismiss: () => void };
export function BottomSheetModal({ ref, children }: { ref: Ref<Handle>; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  useImperativeHandle(ref, () => ({ present: () => setOpen(true), dismiss: () => setOpen(false) }));
  return open ? <View>{children}</View> : null;
}
export const BottomSheetModalProvider = ({ children }: { children: ReactNode }) => <>{children}</>;
export const BottomSheetScrollView = ({ children }: { children: ReactNode }) => <View>{children}</View>;
export const BottomSheetBackdrop = () => null;

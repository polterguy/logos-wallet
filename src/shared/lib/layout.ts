import * as Hinge from 'expo-hinge';
import { useWindowDimensions } from 'react-native';

export type WidthClass = 'compact' | 'medium' | 'expanded';
export const widthClass = (width: number): WidthClass =>
  width < 600 ? 'compact' : width < 840 ? 'medium' : 'expanded';

export type Layout = {
  width: number;
  height: number;
  size: WidthClass;
  /** The window covers both halves of a folded or dual-screen device: one pane on each half. */
  dual: boolean;
  /** Space to keep clear between the two panes. */
  hingeWidth: number;
  /** The tab bar is a rail on the left instead of a bubble. */
  rail: boolean;
  /** Text is large enough that side-by-side content should stack. */
  largeText: boolean;
};

const HINGE_WIDTH = 28;

/**
 * Dual means a half-open hinge with a wide window. expo-hinge has no hinge position, so the window is split in the
 * middle, where every current foldable has its hinge.
 */
export function layoutFor(
  width: number,
  height: number,
  fontScale: number,
  hinge: Pick<Hinge.Hinge, 'status'> | null,
): Layout {
  const size = widthClass(width);
  const dual = hinge?.status === 'partiallyOpen' && width >= 600 && width > height;
  return {
    width,
    height,
    size,
    dual,
    hingeWidth: dual ? HINGE_WIDTH : 0,
    rail: size !== 'compact' && !dual,
    largeText: fontScale >= 1.3,
  };
}

export function useLayout(): Layout {
  const { width, height, fontScale } = useWindowDimensions();
  return layoutFor(width, height, fontScale, Hinge.useHinge());
}

import { useRef } from 'react';
import { ScrollView, Text, View } from 'react-native';

/** Just the parts of Reanimated the app uses, with every animation finished at once. */
type Shared<T> = { value: T; get: () => T; set: (v: T | ((v: T) => T)) => void };
const shared = <T,>(initial: T): Shared<T> => {
  const s: Shared<T> = {
    value: initial,
    get: () => s.value,
    set: (v) => void (s.value = typeof v === 'function' ? (v as (x: T) => T)(s.value) : v),
  };
  return s;
};
export const useSharedValue = <T,>(initial: T) => {
  const ref = useRef<Shared<T> | null>(null);
  return (ref.current ??= shared(initial));
};
export const useAnimatedStyle = (f: () => object) => f();
export const useReducedMotion = () => true;
export const withTiming = <T,>(v: T) => v;
export const withSpring = <T,>(v: T) => v;
export const withRepeat = <T,>(v: T) => v;
export const withSequence = <T,>(...v: T[]) => v[v.length - 1];
export const cancelAnimation = () => undefined;
export const Easing = { bezier: () => (t: number) => t };
const step = { duration: () => step, delay: () => step };
export const FadeIn = step;
export const FadeInUp = step;
export const FadeInDown = step;
export const FadeOut = step;
export default { View, Text, ScrollView, createAnimatedComponent: <T,>(c: T) => c };

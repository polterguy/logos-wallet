import { View } from 'react-native';

/** Skia draws on the GPU; tests read each chart's text summary instead. */
const Chart = ({ label }: { label?: string }) => (
  <View accessible accessibilityRole="image" accessibilityLabel={label} />
);
export const LineChart = Chart;
export const BarChart = Chart;
export const CandleChart = Chart;
export const Sparkline = () => null;
export const directionOf = (p: { y: number }[]) =>
  p.length > 1 && p[p.length - 1].y < p[0].y ? 'down' : 'up';

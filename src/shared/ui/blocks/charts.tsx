import { Canvas, Circle, Line as SkLine, Path, Rect, Skia, vec } from '@shopify/react-native-skia';
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { CartesianChart, Line } from 'victory-native';
import { alpha, useTheme } from '@/shared/ui/theme';

export type Point = { x: number; y: number };
export type Direction = 'up' | 'down' | 'accent';
export const directionOf = (points: Point[]): 'up' | 'down' =>
  points.length > 1 && points[points.length - 1].y < points[0].y ? 'down' : 'up';

/** Charts need two points. One value draws as a flat line. */
const atLeastTwo = (points: Point[]): Point[] =>
  points.length === 1 ? [{ x: points[0].x - 1, y: points[0].y }, points[0]] : points;

function range(points: Point[]): [number, number] {
  const ys = points.map((p) => p.y);
  const lo = Math.min(...ys);
  const hi = Math.max(...ys);
  const pad = hi === lo ? Math.abs(hi) * 0.1 || 1 : (hi - lo) * 0.12;
  return [lo - pad, hi + pad];
}

type Summary = { label: string };

/** A 2 px line over a soft halo, with a dot on the last point (design.md 5). */
export function LineChart({
  points,
  tone = 'accent',
  step,
  label,
  dots,
}: { points: Point[]; tone?: Direction; step?: boolean; dots?: number[] } & Summary) {
  const { colors } = useTheme();
  const data = atLeastTwo(points) as (Point & Record<string, number>)[];
  const color = colors[tone];
  const curve = step ? 'stepAfter' : 'linear';
  return (
    <View className="h-36" accessible accessibilityRole="image" accessibilityLabel={label}>
      {data.length ? (
        <CartesianChart
          data={data}
          xKey="x"
          yKeys={['y']}
          domain={{ y: range(data) }}
          domainPadding={{ left: 8, right: 12 }}
          // No axes or grid: the headline number and the range say what the line shows.
          xAxis={{ lineWidth: 0 }}
          yAxis={[{ lineWidth: 0 }]}
          frame={{ lineWidth: 0 }}
        >
          {({ points: p }) => {
            const last = p.y[p.y.length - 1];
            return (
              <>
                <Line
                  points={p.y}
                  color={alpha(color, 0.18)}
                  strokeWidth={6}
                  strokeCap="round"
                  strokeJoin="round"
                  curveType={curve}
                />
                <Line
                  points={p.y}
                  color={color}
                  strokeWidth={2}
                  strokeCap="round"
                  strokeJoin="round"
                  curveType={curve}
                />
                {dots?.map((i) =>
                  typeof p.y[i]?.y === 'number' ? (
                    <Circle
                      key={i}
                      cx={p.y[i].x}
                      cy={p.y[i].y as number}
                      r={4}
                      color={color}
                      style="stroke"
                      strokeWidth={2}
                    />
                  ) : null,
                )}
                {!dots && typeof last?.y === 'number' ? (
                  <>
                    <Circle cx={last.x} cy={last.y} r={9} color={alpha(color, 0.22)} />
                    <Circle cx={last.x} cy={last.y} r={4.5} color={color} />
                  </>
                ) : null}
              </>
            );
          }}
        </CartesianChart>
      ) : null}
    </View>
  );
}

/** Small and drawn many times in lists, so it is one Skia path instead of a whole chart. */
export function Sparkline({ points, tone }: { points: Point[]; tone?: Direction }) {
  const { colors } = useTheme();
  const path = useMemo(() => {
    const data = atLeastTwo(points);
    const out = Skia.PathBuilder ? Skia.PathBuilder.Make() : undefined;
    if (!out || !data.length) return undefined;
    const [lo, hi] = range(data);
    const x0 = data[0].x;
    const dx = data[data.length - 1].x - x0 || 1;
    data.forEach((p, i) => {
      const x = 2 + ((p.x - x0) / dx) * 52;
      const y = 18 - ((p.y - lo) / (hi - lo)) * 16;
      if (i) out.lineTo(x, y);
      else out.moveTo(x, y);
    });
    return out.build();
  }, [points]);
  const color = colors[tone ?? directionOf(points)];
  return (
    <View className="h-5 w-14" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {path ? (
        <Canvas style={{ flex: 1 }}>
          <Path
            path={path}
            color={alpha(color, 0.18)}
            style="stroke"
            strokeWidth={4}
            strokeJoin="round"
            strokeCap="round"
          />
          <Path
            path={path}
            color={color}
            style="stroke"
            strokeWidth={1.5}
            strokeJoin="round"
            strokeCap="round"
          />
        </Canvas>
      ) : null}
    </View>
  );
}

/** Translucent bars with a solid cap. */
export function BarChart({
  values,
  tone = 'accent',
  label,
}: { values: number[]; tone?: Direction } & Summary) {
  const { colors } = useTheme();
  const [box, setBox] = useState({ width: 0, height: 0 });
  const max = Math.max(...values, 1);
  const slot = values.length ? box.width / values.length : 0;
  const color = colors[tone];
  return (
    <View
      className="h-14"
      accessible
      accessibilityRole="image"
      accessibilityLabel={label}
      onLayout={(e) => setBox(e.nativeEvent.layout)}
    >
      <Canvas style={{ flex: 1 }}>
        {values.map((v, i) => {
          const h = v ? Math.max(4, (v / max) * box.height) : 1;
          return (
            <Rect
              key={i}
              x={i * slot + 1}
              y={box.height - h}
              width={Math.max(1, slot - 2)}
              height={h}
              color={alpha(color, 0.35)}
            />
          );
        })}
        {values.map((v, i) => {
          const h = v ? Math.max(4, (v / max) * box.height) : 1;
          return (
            <Rect
              key={i}
              x={i * slot + 1}
              y={box.height - h}
              width={Math.max(1, slot - 2)}
              height={v ? 2 : 1}
              color={color}
            />
          );
        })}
      </Canvas>
    </View>
  );
}

export type Candle = { open: number; close: number; low: number; high: number; volume: number };

/** Daily candles above their volume bars. */
export function CandleChart({ candles, label }: { candles: Candle[] } & Summary) {
  const { colors } = useTheme();
  const [box, setBox] = useState({ width: 0, height: 0 });
  const lo = Math.min(...candles.map((c) => c.low));
  const hi = Math.max(...candles.map((c) => c.high));
  const span = hi - lo || hi || 1;
  const top = box.height * 0.76;
  const y = (v: number) => 6 + (1 - (v - lo) / span) * (top - 12);
  const slot = candles.length ? Math.min(box.width / candles.length, 28) : 0;
  const left = box.width - slot * candles.length;
  const volume = Math.max(...candles.map((c) => c.volume), 1);
  const body = Math.max(2, slot * 0.62);
  return (
    <View
      className="h-56"
      accessible
      accessibilityRole="image"
      accessibilityLabel={label}
      onLayout={(e) => setBox(e.nativeEvent.layout)}
    >
      <Canvas style={{ flex: 1 }}>
        {[0.1, 0.5, 0.9].map((g) => (
          <SkLine
            key={g}
            p1={vec(0, top * g)}
            p2={vec(box.width, top * g)}
            color={colors.line}
            strokeWidth={1}
          />
        ))}
        {candles.map((c, i) => {
          const color = c.close >= c.open ? colors.up : colors.down;
          const x = left + i * slot + slot / 2;
          const a = y(Math.max(c.open, c.close));
          const h = Math.max(2, y(Math.min(c.open, c.close)) - a);
          const v = (c.volume / volume) * (box.height - top - 8);
          return [
            <SkLine
              key={`w${i}`}
              p1={vec(x, y(c.high))}
              p2={vec(x, y(c.low))}
              color={color}
              strokeWidth={1}
            />,
            <Rect key={`b${i}`} x={x - body / 2} y={a} width={body} height={h} color={alpha(color, 0.35)} />,
            <Rect
              key={`s${i}`}
              x={x - body / 2}
              y={a}
              width={body}
              height={h}
              color={color}
              style="stroke"
              strokeWidth={1}
            />,
            <Rect
              key={`v${i}`}
              x={x - body / 2}
              y={box.height - v}
              width={body}
              height={v}
              color={alpha(colors.ink3, 0.35)}
            />,
          ];
        })}
      </Canvas>
    </View>
  );
}

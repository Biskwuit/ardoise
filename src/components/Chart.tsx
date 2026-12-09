import * as Haptics from 'expo-haptics';
import { useRef, useState } from 'react';
import { PanResponder, View } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Stop, Text as SvgText } from 'react-native-svg';

import { useTheme } from '@/theme';

/** Smooth line + area chart for averages over time. Drag on it to scrub through the history. */
export function LineChart({
  data,
  width,
  height = 160,
  color,
  reference,
  onScrub,
}: {
  data: { x: number; y: number }[];
  width: number;
  height?: number;
  color?: string;
  reference?: number;
  /** called with the index of the point under the finger, or null when released */
  onScrub?: (index: number | null) => void;
}) {
  const { c } = useTheme();
  const col = color ?? c.primary;
  const [active, setActive] = useState<number | null>(null);
  const horizontal = useRef(false);

  const pad = { l: 28, r: 12, t: 12, b: 20 };
  const xs = data.map((d) => d.x);
  const ys = data.map((d) => d.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const lo = Math.max(0, Math.floor(Math.min(...ys, reference ?? 20) - 1));
  const hi = Math.min(20, Math.ceil(Math.max(...ys, reference ?? 0) + 1));
  const sx = (x: number) => pad.l + ((x - minX) / Math.max(1, maxX - minX)) * (width - pad.l - pad.r);
  const sy = (y: number) => pad.t + (1 - (y - lo) / Math.max(1, hi - lo)) * (height - pad.t - pad.b);
  const pts = data.map((d) => [sx(d.x), sy(d.y)] as const);

  const pick = (x: number) => {
    let best = 0;
    for (let i = 1; i < pts.length; i++) if (Math.abs(pts[i][0] - x) < Math.abs(pts[best][0] - x)) best = i;
    return best;
  };
  const update = (x: number) => {
    const i = pick(x);
    setActive((prev) => {
      if (prev !== i) {
        Haptics.selectionAsync().catch(() => {});
        onScrub?.(i);
      }
      return i;
    });
  };
  const release = () => {
    horizontal.current = false;
    setActive(null);
    onScrub?.(null);
  };
  const responder = PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponderCapture: (_, g) => Math.abs(g.dx) > Math.abs(g.dy) && Math.abs(g.dx) > 4,
    onPanResponderGrant: (e) => update(e.nativeEvent.locationX),
    onPanResponderMove: (e, g) => {
      if (Math.abs(g.dx) > 6) horizontal.current = true;
      update(e.nativeEvent.locationX);
    },
    // let the page scroll vertically unless the user is clearly dragging along the curve
    onPanResponderTerminationRequest: () => !horizontal.current,
    onPanResponderRelease: release,
    onPanResponderTerminate: release,
  });

  if (data.length < 2) return <View style={{ height }} />;
  let line = `M ${pts[0][0]} ${pts[0][1]}`;
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1];
    const [x1, y1] = pts[i];
    const cx = (x0 + x1) / 2;
    line += ` C ${cx} ${y0}, ${cx} ${y1}, ${x1} ${y1}`;
  }
  const area = `${line} L ${pts[pts.length - 1][0]} ${height - pad.b} L ${pts[0][0]} ${height - pad.b} Z`;
  const ticks = [...new Set([lo, (lo + hi) / 2, hi].map((v) => Math.round(v)))];
  const dot = pts[active ?? pts.length - 1];
  return (
    <View {...(onScrub ? responder.panHandlers : {})} style={{ width, height }}>
      <Svg width={width} height={height}>
        <Defs>
          <LinearGradient id="g" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={col} stopOpacity={0.35} />
            <Stop offset="1" stopColor={col} stopOpacity={0} />
          </LinearGradient>
        </Defs>
        {ticks.map((v) => (
          <SvgText key={v} x={4} y={sy(v) + 4} fontSize={10} fill={c.onSurfaceVariant}>
            {v}
          </SvgText>
        ))}
        {ticks.map((v) => (
          <Line key={`l${v}`} x1={pad.l} x2={width - pad.r} y1={sy(v)} y2={sy(v)} stroke={c.outlineVariant} strokeDasharray="3 5" strokeWidth={1} />
        ))}
        {reference !== undefined ? (
          <Line x1={pad.l} x2={width - pad.r} y1={sy(reference)} y2={sy(reference)} stroke={c.tertiary} strokeDasharray="6 4" strokeWidth={1.5} />
        ) : null}
        <Path d={area} fill="url(#g)" />
        <Path d={line} stroke={col} strokeWidth={3.5} fill="none" strokeLinecap="round" />
        {active !== null ? <Line x1={dot[0]} x2={dot[0]} y1={pad.t - 4} y2={height - pad.b} stroke={col} strokeWidth={1.5} strokeOpacity={0.6} /> : null}
        <Circle cx={dot[0]} cy={dot[1]} r={7} fill={c.surface} stroke={col} strokeWidth={3.5} />
      </Svg>
    </View>
  );
}

/** Horizontal min–max range with class average & student markers. */
export function RangeBar({ min, max, avg, value, width }: { min?: number; max?: number; avg?: number; value?: number; width: number }) {
  const { c } = useTheme();
  const x = (v: number) => (Math.max(0, Math.min(20, v)) / 20) * width;
  return (
    <View style={{ width, height: 14, justifyContent: 'center' }}>
      <View style={{ height: 4, borderRadius: 2, backgroundColor: c.surfaceContainerHighest }} />
      {min !== undefined && max !== undefined ? (
        <View style={{ position: 'absolute', left: x(min), width: Math.max(4, x(max) - x(min)), height: 4, borderRadius: 2, backgroundColor: c.outlineVariant }} />
      ) : null}
      {avg !== undefined ? <View style={{ position: 'absolute', left: x(avg) - 1, width: 2, height: 12, borderRadius: 1, backgroundColor: c.tertiary }} /> : null}
      {value !== undefined ? <View style={{ position: 'absolute', left: x(value) - 6, width: 12, height: 12, borderRadius: 6, backgroundColor: c.primary, borderWidth: 2, borderColor: c.surface }} /> : null}
    </View>
  );
}

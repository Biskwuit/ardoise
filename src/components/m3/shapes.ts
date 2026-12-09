/**
 * M3 Expressive shape library, generated as radial functions so any two shapes
 * can be morphed point-by-point (used by LoadingIndicator & Shape).
 */
export type ShapeParams = { lobes: number; amp: number; rot?: number; sharp?: number };

export const SHAPES = {
  circle: { lobes: 0, amp: 0 },
  cookie4: { lobes: 4, amp: 0.1, rot: Math.PI / 4 },
  cookie6: { lobes: 6, amp: 0.07 },
  cookie7: { lobes: 7, amp: 0.07 },
  cookie9: { lobes: 9, amp: 0.06 },
  cookie12: { lobes: 12, amp: 0.045 },
  clover4: { lobes: 4, amp: 0.28, sharp: 0.6 },
  clover8: { lobes: 8, amp: 0.14, sharp: 0.6 },
  sunny: { lobes: 8, amp: 0.08, sharp: -0.6 },
  softBurst: { lobes: 10, amp: 0.1, sharp: -0.4 },
  pentagon: { lobes: 5, amp: 0.09, rot: -Math.PI / 2, sharp: -0.2 },
  pill: { lobes: 2, amp: 0.22 },
  flower: { lobes: 6, amp: 0.2, sharp: 0.5 },
  puffy: { lobes: 5, amp: 0.12, sharp: 0.7 },
} satisfies Record<string, ShapeParams>;

export type ShapeName = keyof typeof SHAPES;

export function radius(p: ShapeParams, theta: number) {
  'worklet';
  if (!p.lobes) return 1;
  const c = Math.cos(p.lobes * (theta - (p.rot ?? 0)));
  const sharp = p.sharp ?? 0;
  // sharp > 0: rounder lobes / sharper valleys (clover); < 0: sharper points (burst)
  const shaped = sharp >= 0 ? Math.sign(c) * Math.pow(Math.abs(c), 1 - sharp * 0.7) : Math.sign(c) * Math.pow(Math.abs(c), 1 - sharp * 1.5);
  return (1 + p.amp * shaped) / (1 + p.amp);
}

const STEPS = 96;

export function shapePath(a: ShapeParams, size: number, b?: ShapeParams, t = 0, rotation = 0) {
  'worklet';
  const r0 = size / 2;
  let d = '';
  for (let i = 0; i <= STEPS; i++) {
    const th = (i / STEPS) * Math.PI * 2;
    const ra = radius(a, th);
    const rr = b ? ra + (radius(b, th) - ra) * t : ra;
    const x = r0 + Math.cos(th + rotation) * rr * r0;
    const y = r0 + Math.sin(th + rotation) * rr * r0;
    d += (i === 0 ? 'M' : 'L') + x.toFixed(2) + ' ' + y.toFixed(2);
  }
  return d + 'Z';
}

import { Batch } from "@/world/gfx";
import type { Ctx } from "@/world/view";

/*
  Round things that move. The world's own batches are boxes and tubes, so this is one more batch with a
  turned shape, for the same shader. One draw call per shape. In the view: batch.reset() first in step(),
  then put things; draw: () => shape.batch.draw(); free() in dispose().
*/

export function solids(c: Ctx, geometry: [number[], number[]], max: number) {
  const batch = new Batch(c.g, geometry, max);
  return { batch, free: () => batch.free() };
}

/** Turns a profile of [radius, height] around the upright axis, bottom to top. */
export function turned(
  profile: [number, number][],
  seg = 14,
): [number[], number[]] {
  const p: number[] = [],
    n: number[] = [];
  const slope = profile.map((_, i) => {
    const a = profile[Math.max(0, i - 1)],
      b = profile[Math.min(profile.length - 1, i + 1)],
      l = Math.hypot(b[1] - a[1], b[0] - a[0]) || 1;
    return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l];
  });
  const put = (i: number, s: number) => {
    const a = (s / seg) * Math.PI * 2,
      c = Math.cos(a),
      d = Math.sin(a);
    p.push(profile[i][0] * c, profile[i][0] * d, profile[i][1]);
    n.push(slope[i][0] * c, slope[i][0] * d, slope[i][1]);
  };
  for (let s = 0; s < seg; s++)
    for (let i = 0; i < profile.length - 1; i++) {
      put(i, s);
      put(i, s + 1);
      put(i + 1, s + 1);
      put(i, s);
      put(i + 1, s + 1);
      put(i + 1, s);
    }
  return [p, n];
}

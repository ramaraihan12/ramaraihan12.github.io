import type { Ctx, PlaceView, ViewModule } from "@/world/view";
export const view: ViewModule = {
  stop: {
    eye: [2.9, 80.0, 1.5],
    at: [-4.3, 82.1, 2.12],
    w: 6.9,
    h: 4.9,
    phone: { eye: [2.95, 80.0, 1.5], at: [-4.3, 82.1, 2.12], w: 6.5, h: 4.9 },
  },
  tint: { A: [1.8, 1.42, 0.95], B: [2.2, 1.35, 0.6] },
  create(c: Ctx): PlaceView {
    return { step() {}, light: (ch) => (ch === "A" && c.power().on ? 1 : 0), hits: () => [], dispose() {} };
  },
};

import { house, stops } from "@/places/paint";
import type { PlaceId } from "@/places/types";
/** scripts/world/layout.py says the same to the bakes: change both. */
export const STOPS: PlaceId[] = [...stops];
export const PROJECTS: PlaceId[] = stops.slice(1, -1);
export const PLOT = 8.4,
  Y0 = 3.4,
  END = Y0 + PLOT * 9.5;
export const plot = (i: number) => ({ side: house[PROJECTS[i]] === "right" ? 1 : -1, y: Y0 + PLOT * Math.floor(i / 2) + (i % 2 ? PLOT / 2 : 0) });
export function poles() {
  const out: { x: number; y: number; lamp: boolean }[] = [
    { x: 3.62, y: -8.2, lamp: false },
    { x: -3.62, y: 3, lamp: true },
  ];
  let y = 12,
    s = -1;
  while (y < END + 4) {
    out.push({ x: s * 3.62, y, lamp: out.length % 2 === 1 });
    s = -s;
    y += 10.3;
  }
  // this one stands between two shops, clear of the fruit stall's front
  out[5] = { ...out[5], y: 41.25 };
  // the last one stands aside, so nothing cuts the hill in two
  out[out.length - 1] = { ...out[out.length - 1], x: 5.5, y: 85.8 };
  return out;
}

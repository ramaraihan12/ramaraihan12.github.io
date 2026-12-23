import type { CreateWorld } from "@/lib/world-api";
import { paint, stops, wallSide } from "@/places/paint";

/**
 * A flat stand-in for the 3D street, drawn on a 2D canvas: the road, a house in each place's paint
 * where the real one is framed, its name, the position on the path, and dots for the 51 houses.
 */
export const createWorld: CreateWorld = ({ canvas, portrait, reduced }) => {
  const g = canvas.getContext("2d");
  if (!g) throw new Error("no canvas");
  const fns = new Map<string, Set<(e: unknown) => void>>();
  const say = (type: string, e?: unknown) => fns.get(type)?.forEach((fn) => fn(e));
  let pos = 0;
  let power = true;
  let lit: number[] | null = null;
  let frame = 0;
  let ready = false;

  const draw = () => {
    frame = 0;
    const dpr = Math.min(2, devicePixelRatio);
    const [w, h] = [canvas.clientWidth, canvas.clientHeight];
    if (!w || !h) return;
    if (canvas.width !== Math.round(w * dpr)) canvas.width = Math.round(w * dpr);
    if (canvas.height !== Math.round(h * dpr)) canvas.height = Math.round(h * dpr);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const at = Math.min(stops.length - 1, Math.round(pos));
    const off = pos - at;
    const place = stops[at];
    const side = wallSide(place) === "left" ? 1 : -1;
    // The middle of the free part of the picture.
    const cx = portrait ? w / 2 : w / 2 + side * w * 0.18;
    const hy = h * 0.46;

    const sky = g.createLinearGradient(0, 0, 0, hy);
    sky.addColorStop(0, power ? "#27324a" : "#10141d");
    sky.addColorStop(1, power ? "#b07a68" : "#2a2a36");
    g.fillStyle = sky;
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#1d3a30";
    g.beginPath();
    g.ellipse(w / 2, hy + h * 0.1, w * 0.8, h * 0.24, 0, 0, 7);
    g.fill();
    for (let i = 0; i < 51; i++) {
      const s = lit ? Math.max(0, ((lit[i] ?? 0) - 0.2) / 0.5) : 0.35;
      g.fillStyle = `rgb(255 214 130 / ${power || lit ? 0.12 + s * 0.88 : 0.1})`;
      const d = 3 + s * 4;
      g.fillRect(w * (0.06 + 0.88 * ((i * 0.618) % 1)), hy - h * (0.02 + 0.09 * ((i * 0.371) % 1)), d, d);
    }
    g.fillStyle = "#1b2027";
    g.fillRect(0, hy + h * 0.06, w, h);

    const size = (portrait ? 0.62 : 0.36) * w * (1 - Math.abs(off) * 0.5);
    const x = cx - side * off * w * 1.1;
    g.globalAlpha = reduced ? 1 : 1 - Math.abs(off) * 0.6;
    g.fillStyle = paint[place].ground;
    g.fillRect(x - size / 2, h * 0.74 - size * 0.62, size, size * 0.62);
    g.fillStyle = "#8d3a22";
    g.fillRect(x - size * 0.55, h * 0.74 - size * 0.7, size * 1.1, size * 0.1);
    g.fillStyle = paint[place].ink;
    g.textAlign = "center";
    g.font = `900 ${size * 0.085}px Overpass, sans-serif`;
    g.fillText(place === "gate" ? "RAMA RAIHAN" : place, x, h * 0.74 - size * 0.34);
    g.font = `700 ${Math.max(11, size * 0.03)}px Overpass, sans-serif`;
    g.fillText(`placeholder, path ${pos.toFixed(2)}`, x, h * 0.74 - size * 0.2);
    g.globalAlpha = 1;
    const block = w / 9;
    for (let i = -2; i < 12; i++) {
      g.fillStyle = (i + 2) % 2 ? "#e9e4d5" : "#c32a1e";
      g.fillRect(i * block - ((((pos * 6) % 2) + 2) % 2) * block, h * 0.76, block, h * 0.022);
    }
    if (!ready) {
      ready = true;
      say("ready");
    }
  };
  const later = () => (frame ||= requestAnimationFrame(draw));
  later();

  return {
    stops,
    setPath: (p) => ((pos = p), void later()),
    setAmbient: (o) => ((power = o.power ?? power), void later()),
    ask: (s) => ((lit = s), void later()),
    resize: () => void later(),
    dispose: () => cancelAnimationFrame(frame),
    on(type, fn) {
      if (!fns.has(type)) fns.set(type, new Set());
      fns.get(type)!.add(fn);
      return () => void fns.get(type)!.delete(fn);
    },
  };
};

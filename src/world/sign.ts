/** Signs are painted when the place loads, so they stay sharp and cost nothing to download. */
export type SignSpec = { title: string; line?: string; bg: string; ink: string; edge?: string };
/** The page's own Overpass, which next/font gives a name of its own. */
export const signFont = () =>
  `${getComputedStyle(document.documentElement).getPropertyValue("--font-overpass").trim() || "Overpass"}, sans-serif`;
export function paintSign(s: SignSpec, aspect: number, px: number) {
  const c = document.createElement("canvas");
  c.width = px;
  c.height = Math.max(64, Math.round(px / aspect));
  const x = c.getContext("2d")!,
    W = c.width,
    H = c.height;
  x.fillStyle = s.bg;
  x.fillRect(0, 0, W, H);
  let sd = 7;
  for (const ch of s.title) sd = (sd * 31 + ch.charCodeAt(0)) % 9973;
  const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  // two coats of paint, brushed sideways
  for (let i = 0; i < 70; i++) {
    x.globalAlpha = 0.035;
    x.fillStyle = r() > 0.5 ? "#fff" : "#000";
    x.fillRect(r() * W - W * 0.2, r() * H, W * (0.2 + r() * 0.7), 1 + r() * H * 0.02);
  }
  x.globalAlpha = 1;
  const m = H * 0.075;
  if (s.edge) {
    x.strokeStyle = s.edge;
    x.lineWidth = H * 0.022;
    x.strokeRect(m * 0.7, m * 0.7, W - m * 1.4, H - m * 1.4);
  }
  const face = signFont(),
    // a letter's width grows with its size, so one look at it is enough. (Measuring is slow the first time at every size.)
    fit = (t: string, w: number, size: number, weight: number) => {
      x.font = `${weight} 100px ${face}`;
      const z = Math.min(size, (w / x.measureText(t).width) * 100);
      x.font = `${weight} ${z}px ${face}`;
      return z;
    };
  x.textAlign = "center";
  x.textBaseline = "alphabetic";
  const two = !!s.line,
    size = fit(s.title, W - m * 5, H * (two ? 0.6 : 0.62), 900),
    y = two ? H * 0.575 : H * 0.5 + size * 0.34;
  x.fillStyle = "rgba(0,0,0,.42)";
  x.fillText(s.title, W / 2 + size * 0.045, y + size * 0.05);
  x.fillStyle = s.ink;
  x.fillText(s.title, W / 2, y);
  if (s.line) {
    const z = fit(s.line, W - m * 6, H * 0.185, 700);
    x.fillStyle = s.edge || s.ink;
    x.fillText(s.line, W / 2, H * 0.845 + z * 0.04);
  }
  // rain runs, chips and a little rust at the screws
  for (let i = 0; i < 26; i++) {
    const a = r() * W,
      g = x.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, `rgba(12,14,10,${0.05 + r() * 0.13})`);
    g.addColorStop(1, "rgba(12,14,10,0)");
    x.fillStyle = g;
    x.fillRect(a, 0, 1 + r() * W * 0.008, H * (0.2 + r() * 0.8));
  }
  for (let i = 0; i < 40; i++) {
    x.fillStyle = `rgba(190,185,170,${0.15 + r() * 0.3})`;
    const e = r() > 0.5;
    x.beginPath();
    x.ellipse(
      e ? r() * W : r() > 0.5 ? r() * m : W - r() * m,
      e ? (r() > 0.5 ? r() * m * 0.6 : H - r() * m * 0.6) : r() * H,
      r() * H * 0.014,
      r() * H * 0.009,
      r() * 3,
      0,
      7,
    );
    x.fill();
  }
  for (const [a, b] of [
    [m * 1.6, m * 1.6],
    [W - m * 1.6, m * 1.6],
    [m * 1.6, H - m * 1.6],
    [W - m * 1.6, H - m * 1.6],
  ]) {
    x.fillStyle = "rgba(96,48,22,.8)";
    x.beginPath();
    x.arc(a, b, H * 0.013, 0, 7);
    x.fill();
  }
  return c;
}

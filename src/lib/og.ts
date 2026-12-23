import { ogCopy } from "@/content/copy";
import { paint } from "@/places/paint";

/** The link preview card. app/og.png/route.tsx renders it to a PNG at build time. */
export const ogImage = {
  url: "/og.png",
  width: 1200,
  height: 630,
  type: "image/png",
  alt: `${ogCopy.title.join(" ")}. ${ogCopy.kicker}. ${ogCopy.tagline}`,
};

const W = ogImage.width;
const H = ogImage.height;

/**
 * The card's picture: the street at dusk seen from the gate, the houses as plain painted fronts in
 * the order they stand. Everything is a flat quad towards one vanishing point.
 */
export function ogArt(): string {
  const [vx, vy] = [905, 372];
  const fronts = Object.entries(paint).slice(1, 15);
  const wall = (side: -1 | 1, from: number, to: number, fill: string, trim: string) => {
    // t is the distance: 1 is at the lens, bigger is further away.
    const x = (t: number) => vx + (side * 460) / t;
    const top = (t: number) => vy - 300 / t;
    const foot = (t: number) => vy + 235 / t;
    const quad = (a: number, b: number, u0: number, u1: number) => {
      const y = (t: number, u: number) => top(t) + (foot(t) - top(t)) * u;
      return `${x(a)},${y(a, u0)} ${x(b)},${y(b, u0)} ${x(b)},${y(b, u1)} ${x(a)},${y(a, u1)}`;
    };
    const mid = (f: number) => from + (to - from) * f;
    return [
      `<polygon points="${quad(from, to, 0.18, 1)}" fill="${fill}"/>`,
      `<polygon points="${quad(from * 0.97, to * 1.01, 0.08, 0.22)}" fill="#8d3a22"/>`,
      `<polygon points="${quad(mid(0.18), mid(0.5), 0.46, 0.78)}" fill="#ffd98a"/>`,
      `<polygon points="${quad(mid(0.62), mid(0.84), 0.44, 1)}" fill="${trim}"/>`,
    ].join("");
  };
  const houses: string[] = [];
  for (let i = fronts.length - 1; i >= 0; i--) {
    const row = Math.floor(i / 2);
    const from = 0.95 * 1.42 ** row;
    houses.push(wall(i % 2 ? 1 : -1, from, from * 1.4, fronts[i][1].ground, fronts[i][1].accent));
  }
  const kerb = [-1, 1].flatMap((side) =>
    Array.from({ length: 16 }, (_, i) => {
      const [a, b] = [0.8 * 1.17 ** i, 0.8 * 1.17 ** (i + 1)];
      const p = (t: number, w: number, y: number) => `${vx + (side * w) / t},${vy + y / t}`;
      return `<polygon points="${p(a, 380, 236)} ${p(b, 380, 236)} ${p(b, 345, 252)} ${p(a, 345, 252)}" fill="${i % 2 ? "#e9e4d5" : "#c32a1e"}"/>`;
    }),
  );
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`,
    `<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#26324c"/><stop offset=".62" stop-color="#b9785f"/></linearGradient></defs>`,
    `<rect width="${W}" height="${H}" fill="url(#sky)"/>`,
    `<path d="M500 ${vy}Q700 ${vy - 70} 905 ${vy - 46}T1200 ${vy - 80}V${H}H500z" fill="#1d3a30"/>`,
    `<rect y="${vy + 4}" width="${W}" height="${H}" fill="#1b2027"/>`,
    ...kerb,
    ...houses,
    `<rect width="596" height="${H}" fill="${paint.gate.ground}"/>`,
    "</svg>",
  ].join("");
}

/** The art as a data URI for an <img>. */
export const ogArtUri = () => `data:image/svg+xml;base64,${Buffer.from(ogArt()).toString("base64")}`;

/**
 * Overpass cut down to the letters it has to draw, as a TTF the renderer can read. The build already
 * needs Google Fonts for next/font, but if the fetch fails anyway the card falls back to the default
 * face rather than failing the build.
 */
export async function loadFont(weight: number, text: string): Promise<ArrayBuffer | null> {
  try {
    const css = await fetch(
      `https://fonts.googleapis.com/css2?family=Overpass:wght@${weight}&text=${encodeURIComponent(text)}`,
    ).then((r) => r.text());
    const url = css.match(/src: url\((.+?)\) format\('(?:opentype|truetype)'\)/)?.[1];
    if (!url) return null;
    const font = await fetch(url);
    return font.ok ? font.arrayBuffer() : null;
  } catch {
    return null;
  }
}

/*
  A sign painter measures the wall first. These are Overpass's letter widths at weight 900, in
  thousandths of the font size, so each line of a name can be set to the width of the wall in CSS,
  on the server, with nothing to measure or move once the page is up.
*/
const WIDTHS: Record<string, number> = {
  a: 578, b: 587, c: 569, d: 587, e: 570, f: 381, g: 587, h: 611, i: 302, j: 302, k: 578, l: 310, m: 895, n: 611, o: 572, p: 587,
  q: 587, r: 435, s: 508, t: 402, u: 611, v: 588, w: 770, x: 617, y: 594, z: 569, "-": 425, " ": 260,
  A: 742, B: 713, C: 633, D: 729, E: 641, F: 583, G: 677, H: 735, I: 304, J: 565, K: 740, L: 571, M: 813, N: 725, O: 717, P: 644,
  Q: 718, R: 706, S: 623, T: 615, U: 727, V: 702, W: 853, X: 728, Y: 712, Z: 632,
};
/**
 * What each letter gives up to the letter-spacing in .sign (wall.css, -0.035em). A little less than
 * that, measured against the page: the browser's own rounding and kerning take some of it back.
 */
const TRACKING = -0.015;

/** How many em wide a line of a sign is. */
export function ems(text: string): number {
  let w = 0;
  for (const ch of text) w += (WIDTHS[ch] ?? 600) / 1000 + TRACKING;
  return Math.round((w - TRACKING + 0.04) * 100) / 100;
}

import drawn from "@/content/gate-name.json";
import { PORTRAIT } from "@/lib/street";

/** Where the picture goes: scene.css turns these into pixels. */
const fit = ({ a, b, at }: { a: number; b: number; at: number[] }) => `--a:${a};--b:${b};--ax:${at[0]};--ay:${at[1]};`;
const size = ([l, t, w, h]: number[]) => `--l:${l};--t:${t};--w:${w};--h:${h};`;
const { wide, tall } = drawn;
const placed =
  `.gate-still{${fit(wide)}${size(wide.still)}}` +
  `@media (max-height: 32rem){.gate-still{${fit(wide.low)}}}` +
  `@media ${PORTRAIT}{.gate-still{${fit(tall)}${size(tall.still)}}}`;

/**
 * What stands in for the street until it's up: a picture of the gate with its tubes still dark, and
 * the name drawn over them in lines. Both are placed by the rule the scene's camera follows
 * (gate-name.json, made by scripts/world/stills.py), so when the canvas fades in, every tube comes on
 * where its line was. If there's never a canvas, the lines are the name.
 */
export function GateStill() {
  return (
    <div className="gate-still">
      <style>{placed}</style>
      <picture>
        <source media={PORTRAIT} srcSet="/world/still-tall.webp" />
        <img className="scene-still" src="/world/still-wide.webp" alt="" fetchPriority="high" decoding="async" />
      </picture>
      {(["wide", "tall"] as const).map((k) => (
        <svg key={k} className={`gate-lines gate-lines-${k}`} viewBox="0 0 1000 1000">
          <path d={drawn[k].d} strokeWidth={drawn[k].r} />
        </svg>
      ))}
    </div>
  );
}

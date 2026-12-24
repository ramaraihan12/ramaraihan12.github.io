// npx tsx src/world/sharp.check.ts : made-up devices, a few minutes each
import assert from "node:assert";
import { Sharp } from "./sharp";

const SIZE = [1, 1.69, 2.6];
/** base: what the card needs for a frame at the first size. Returns what happened, and when. */
function run(s: Sharp, base: number, secs: number, { hz = 60, still = true, clock = true, js = 4, noise = 0 } = {}) {
  const out: [number, number][] = [];
  for (let t = 0, i = 0; t < secs * 1000; i++) {
    const card = base * SIZE[s.step] * (1 + 0.1 * Math.sin(i)),
      beat = 1000 / hz,
      raw = beat * Math.ceil(Math.max(card, js) / beat) + (noise && i % noise === 0 ? 2 * beat : 0);
    if (clock && i % 3 === 0) s.took(card);
    const d = s.frame(raw, still, SIZE[s.step + 1] / SIZE[s.step]);
    if (d) out.push([Math.round(t), d]);
    t += raw;
  }
  return out;
}
const at = (top: number) => Object.assign(new Sharp(), { top });

let s = at(2);
let log = run(s, 1.5, 60);
assert.equal(s.step, 2, "a strong card gets to the top");
assert.ok(log.length === 2 && log[0][0] > 2400 && log[1][0] - log[0][0] > 2400, "one step at a time, with a pause between");

s = at(2);
run(s, 9, 60);
assert.equal(s.step, 0, "60 frames a second is not enough: the card is more than half full");

s = at(2);
run(s, 1.5, 60, { hz: 120, js: 2 });
assert.equal(s.step, 2, "120 Hz, strong");
s = at(2);
run(s, 3.5, 60, { hz: 120, js: 2 });
assert.equal(s.step, 0, "120 Hz: the same card has half the time");

s = at(2);
run(s, 1.5, 60, { clock: false });
assert.equal(s.step, 0, "nothing measured, nothing tried");
s = at(2);
run(s, 1.5, 60, { still: false });
assert.equal(s.step, 0, "never while the camera moves");
s = at(2);
run(s, 1.5, 60, { noise: 20 });
assert.equal(s.step, 0, "not while frames come late");

// the room warms up: it gives way, once per step, and stays there
s = at(2);
run(s, 1.5, 20);
log = run(s, 9, 60);
assert.deepEqual([s.step, s.top], [0, 0], "too slow: back to the first size");
assert.equal(log.filter(([, d]) => d > 0).length, 0);
log = run(s, 1.5, 120);
assert.equal(log.length, 0, "and it isn't tried again");
s = at(2);
run(s, 1.5, 20);
run(s, 6, 60);
assert.equal(s.step, 1, "one step back when that is enough");
console.log("sharp: ok");

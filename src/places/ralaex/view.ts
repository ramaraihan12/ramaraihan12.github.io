import { solids, turned } from "@/places/pg-backup/solids";
import type { Ctx, Hit, PlaceView, ViewModule } from "@/world/view";
import type { Move, Person } from "@/world/rig";
import { clamp, ease, mix, V, type V3 } from "@/world/math";
import type { State } from "./sim";
/**
 * What you see is the sim's state and nothing else:
 *   the glass jar = the month's groceries, filled to what has been spent; its yellow ring is 80%, the red one the whole budget
 *   a slip from a phone to the book = one spend being logged, its coins drop into the jar when it counts
 *   the two lamps on the rings = the two warnings, coins on the floor = what went over
 */
const GOLD: V3 = [0.8, 0.36, 0.035],
  DARK: V3 = [0.3, 0.11, 0.01],
  PAPER: V3 = [0.9, 0.86, 0.74],
  AMBER: V3 = [1, 0.55, 0.08],
  RED: V3 = [1, 0.05, 0.03];
const LAYER = 0.052;

export const view: ViewModule = {
  stop: {
    eye: [3.0, 74.3, 1.62],
    at: [-4.6, 75.1, 2.25],
    w: 9.2,
    h: 5.3,
    phone: { eye: [3.2, 74.3, 1.6], at: [-4.6, 75.05, 2.25], w: 8.6, h: 5.5 },
  },
  tint: { A: [1.75, 1.35, 0.98], B: [2.2, 1.45, 0.7] },
  create(c: Ctx): PlaceView {
    const a = c.anchors,
      st = () => c.sim()?.state as State | undefined,
      { table, book, jar, front, lantern } = a as Record<string, V3>,
      R = a.jarR as number,
      TALL = a.jarH as number,
      lamps = a.lamps as V3[],
      cal = a.cal as [V3, V3],
      few = c.small;
    // coins are thin discs with a rim; the pile is a stack of wide ones, so its edge looks like edges of coins
    const coin = solids(
        c,
        turned(
          [
            [0, 0.01],
            [0.82, 0],
            [1, 0.02],
            [1, 0.98],
            [0.82, 1],
            [0, 0.99],
          ],
          few ? 10 : 14,
        ),
        few ? 150 : 230,
      ),
      disc = (
        p: V3,
        r: number,
        h: number,
        col: V3,
        glow = 0.05,
        lean = 0,
        turn = 0,
      ) => {
        const s = Math.sin(lean),
          k = Math.cos(lean),
          x = Math.cos(turn),
          y = Math.sin(turn),
          up: V3 = [s * x, s * y, k];
        coin.batch.put(
          [r * k * x, r * k * y, -r * s],
          [-r * y, r * x, 0],
          V.mul(up, h),
          p,
          col,
          glow,
        );
      };
    const rnd = (i: number, k: number) => {
      const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
      return v - Math.floor(v);
    };
    const SPILL = few ? 34 : 56,
      floor = a.floor as number;
    /** where coin i comes to lie: round the foot of the jar first, then down the step and out on the pavement */
    const lies = Array.from({ length: SPILL }, (_, i): V3 => {
      const far = i / SPILL,
        w = -1.15 + 2.3 * rnd(i, 1),
        out = 0.62 + rnd(i, 2) * 0.32 + far * 0.75,
        x = jar[0] + Math.cos(w) * out,
        y = jar[1] + Math.sin(w) * out;
      return [
        x,
        y,
        x < front[0] - 0.05 ? floor + 0.004 + rnd(i, 3) * 0.02 : 0.13,
      ];
    });
    const born: number[] = [];

    // ---- the two of them
    const me = c.person("me"),
      wife = c.person("wife"),
      tapping = (p: Person, n: number): Move[] => [
        ...Array.from({ length: n }, (_, i) => ({
          to: () => V.add(p.hand("R"), [0.02, 0, 0.045 + (i % 2) * 0.03]),
          side: "L" as const,
          hold: 0.06,
          pace: 2,
          look: () => p.hand("R"),
        })),
        { to: null, side: "L" },
      ],
      ahead = (p: Person, o: Person): V3 => {
        const d = V.sub(o.mouth(), p.mouth());
        return V.norm([d[0], d[1], 0]);
      },
      // the book is too far off to touch from a chair, so they show each other what's on their phone
      show = (p: Person, o: Person): Move[] => [
        {
          to: V.add(p.hand("R"), V.add(V.mul(ahead(p, o), 0.16), [0, 0, 0.05])),
          side: "R",
          look: () => o.mouth(),
          hold: 1.7,
          then: () => {
            if (o.idle)
              o.do([
                {
                  to: null,
                  side: "L",
                  look: () => p.hand("R"),
                  hold: 1.3,
                  then: () => o.nod(),
                },
              ]);
          },
        },
        { to: null, side: "R" },
      ],
      think = (p: Person, o: Person): Move[] => [
        {
          to: () =>
            V.add(p.mouth(), V.add(V.mul(ahead(p, o), 0.02), [0, 0, -0.08])),
          side: "L",
          look: [jar[0], jar[1], jar[2] + TALL * 0.6],
          hold: 1.4,
        },
        { to: null, side: "L" },
      ],
      rest = new Map([me, wife].map((p) => [p, p.hand("R")]));
    me.habits([() => show(me, wife), () => tapping(me, 4), () => think(me, wife)]);
    wife.habits([
      () => tapping(wife, 5),
      () => show(wife, me),
      () => think(wife, me),
    ]);

    let shown = -1,
      drain = 1,
      B = 0,
      month = 0,
      lastId = 0,
      warned = 0,
      full = 0;
    const pour: { from: V3; t: number; n: number }[] = [],
      seen = new Set<number>();
    const bez = (p: V3, m: V3, q: V3, t: number): V3 =>
      V.mix(V.mix(p, m, t), V.mix(m, q, t), t);
    /** a phone in the right hand: a dark slab, its lit side toward the face, or round to the other one when it's held out */
    const phone = (p: Person, lit: number) => {
      const h = p.hand("R"),
        o2 = p === me ? wife : me,
        f = ahead(p, o2),
        out = V.sub(h, rest.get(p)!),
        q = ease(clamp((out[0] * f[0] + out[1] * f[1] - 0.03) / 0.1)),
        to = V.norm(
          V.add(
            V.mix(V.norm(V.sub(p.mouth(), h)), V.norm(V.sub(o2.mouth(), h)), q),
            [2 * q * (1 - q), 0, 0],
          ),
        ),
        side = V.norm(V.cross([0, 0, 1], to)),
        up = V.cross(to, side),
        o = V.add(V.add(h, V.mul(up, 0.05)), V.mul(to, 0.02));
      c.boxes.put(
        V.mul(side, 0.078),
        V.mul(up, 0.155),
        V.mul(to, 0.012),
        o,
        [0.03, 0.03, 0.04],
        0.03,
      );
      c.boxes.put(
        V.mul(side, 0.068),
        V.mul(up, 0.138),
        V.mul(to, 0.003),
        V.add(o, V.mul(to, 0.008)),
        [0.7, 0.9, 1],
        1 + lit * 1.4,
      );
      c.sprites.put(
        V.add(o, V.mul(to, 0.06)),
        0.2 + lit * 0.06,
        [0.6, 0.85, 1],
        0.18 + lit * 0.2,
      );
    };

    const lights = (): [V3, V3][] =>
      c.power().on
        ? [
            [
              [jar[0] + 0.55, jar[1], 2.5],
              [2.2, 1.7, 1.15],
            ],
            [a.pendant as V3, [2.0, 1.55, 1.05]],
          ]
        : [[V.add(table, [0.2, 0, 0.5]), [2.4 * B, 1.6 * B, 0.8 * B]]];

    return {
      step(dt, t) {
        coin.batch.reset();
        const s = st(),
          S = c.boxes,
          pw = c.power();
        B += ((pw.on || pw.since < 1.1 ? 0 : 1) - B) * Math.min(1, dt * 2.4);
        // the lantern: always on the table, lit when the street goes dark
        S.box(
          [lantern[0], lantern[1], lantern[2] + 0.02],
          [0.11, 0.11, 0.04],
          [0.05, 0.2, 0.2],
        );
        S.box(
          [lantern[0], lantern[1], lantern[2] + 0.1],
          [0.075, 0.075, 0.12],
          B > 0.05 ? [1, 0.75, 0.35] : [0.5, 0.5, 0.42],
          B * 4,
        );
        S.box(
          [lantern[0], lantern[1], lantern[2] + 0.18],
          [0.1, 0.1, 0.03],
          [0.05, 0.2, 0.2],
        );
        if (B > 0.05)
          c.sprites.put(
            [lantern[0] + 0.05, lantern[1], lantern[2] + 0.11],
            0.5,
            [1, 0.65, 0.25],
            0.7 * B,
          );
        if (!s) return;

        const part = s.budget.spent / s.budget.limit;
        if (shown < 0) shown = part;
        // ---- a new month: the page comes off the calendar and the jar runs empty
        if (
          part === 0 &&
          shown > 0 &&
          drain >= 1 &&
          !s.spends.length &&
          shown > 0.001
        ) {
          drain = c.reduced ? 1 : 0;
          month = t;
          full = shown;
          if (c.reduced) shown = 0;
          c.sound.play("till");
          pour.length = 0;
          seen.clear();
        }
        if (drain < 1) {
          drain = Math.min(1, drain + dt / 1.1);
          shown = full * (1 - ease(drain));
          if (drain >= 1) shown = 0;
        } else if (shown < part)
          shown = c.reduced
            ? part
            : Math.min(part, shown + Math.max(0.05, (part - shown) * 5) * dt);

        // ---- spends on their way: a slip to the book, then coins into the jar
        for (const x of s.spends) {
          const p = x.who === "me" ? me : wife,
            h = p.hand("R");
          if (x.id !== lastId && !seen.has(x.id)) {
            seen.add(x.id);
            lastId = x.id;
            if (s.t < 0.2 || x.p < 0.5) {
              if (p.idle) p.do(tapping(p, 3));
              c.sound.play("plug");
              pour.push({
                from: [...h],
                t: -0.35,
                n: Math.round(6 + x.amount / 14000),
              });
            }
          }
          if (x.at === "book" && x.p < 1) {
            const q = ease(x.p),
              o = bez(
                h,
                V.add(V.mix(h, book, 0.5), [0.15, 0, 0.5]),
                V.add(book, [0, 0, 0.03]),
                q,
              ),
              tip = (1 - q) * 1.1;
            S.put(
              [0.13 * Math.cos(tip), 0, 0.13 * Math.sin(tip)],
              [0, 0.2, 0],
              [-0.004 * Math.sin(tip), 0, 0.004],
              o,
              PAPER,
              0.35,
            );
          }
        }
        // the lines in the book
        const rows = Math.min(12, 4 + s.spends.filter((x) => x.counted).length);
        if (part > 0 || s.spends.length)
          for (let i = 0; i < rows; i++)
            S.box(
              [
                book[0] + 0.1 - (i % 6) * 0.038,
                book[1] + (i < 6 ? -0.1 : 0.1),
                book[2] + 0.002,
              ],
              [0.012, 0.13, 0.002],
              i % 2 ? [0.25, 0.05, 0.03] : [0.08, 0.06, 0.06],
            );

        const mouth: V3 = [jar[0], jar[1], jar[2] + TALL + 0.3];
        for (const f of pour) {
          f.t += dt;
          for (let i = 0; i < f.n; i++) {
            const q = (f.t - i * 0.035) / 0.62;
            if (q <= 0 || q >= 1.3 || c.reduced) continue;
            const m: V3 = [
                mix(f.from[0], mouth[0], 0.5) + 0.35,
                mix(f.from[1], mouth[1], 0.55),
                2.62,
              ],
              o =
                q < 1
                  ? bez(
                      f.from,
                      m,
                      V.add(mouth, [
                        (rnd(i, 5) - 0.5) * 0.3,
                        (rnd(i, 6) - 0.5) * 0.3,
                        0,
                      ]),
                      q,
                    )
                  : V.add(mouth, [
                      (rnd(i, 5) - 0.5) * 0.3,
                      (rnd(i, 6) - 0.5) * 0.3,
                      -((q - 1) / 0.3) *
                        Math.max(0.1, TALL + 0.3 - Math.min(1, shown) * TALL),
                    ]);
            disc(o, 0.062, 0.016, GOLD, 0.45, q * 9 + i, i);
          }
        }
        while (pour.length && pour[0].t > 2) pour.shift();

        // ---- the pile
        const top = Math.min(1.045, shown) * TALL,
          n = Math.floor(top / LAYER);
        for (let i = 0; i <= n && top > 0.005; i++) {
          const h = i === n ? top - n * LAYER : LAYER;
          if (h < 0.004) break;
          const k = rnd(i, 9);
          disc(
            [
              jar[0] + (k - 0.5) * 0.012,
              jar[1] + (rnd(i, 8) - 0.5) * 0.012,
              jar[2] + i * LAYER,
            ],
            R - 0.02 - k * 0.016,
            h * 0.97,
            V.mix(DARK, GOLD, i % 2 ? 0.75 + 0.25 * k : 0.1 + 0.5 * k),
            0.03,
          );
        }
        // loose ones leaning on the glass and lying on top
        const lean = few ? 34 : 70;
        for (let i = 0; i < lean; i++) {
          const z = ((i + rnd(i, 1)) / lean) * TALL * 1.04;
          if (z > top - 0.05) continue;
          const w = -1.7 + 3.4 * rnd(i, 2);
          disc(
            [
              jar[0] + Math.cos(w) * (R - 0.012),
              jar[1] + Math.sin(w) * (R - 0.012),
              jar[2] + z + 0.02,
            ],
            0.055 + rnd(i, 4) * 0.02,
            0.012,
            V.mix(GOLD, [1, 0.6, 0.12], rnd(i, 5)),
            0.1,
            1.25 + rnd(i, 3) * 0.5,
            w,
          );
        }
        if (top > 0.03)
          for (let i = 0; i < (few ? 12 : 22); i++) {
            const w = i * 2.4,
              r = (R - 0.08) * Math.sqrt((i + 0.5) / 22);
            disc(
              [
                jar[0] + Math.cos(w) * r,
                jar[1] + Math.sin(w) * r,
                jar[2] +
                  top +
                  0.005 +
                  (0.04 + 0.13 * clamp((shown - 0.95) * 6)) * (1 - r / R),
              ],
              0.07,
              0.016,
              V.mix(GOLD, [1, 0.6, 0.12], rnd(i, 5)),
              0.14,
              0.15 + rnd(i, 3) * 0.55,
              w,
            );
          }
        // what doesn't fit any more
        const over = Math.round(clamp((shown - 1) / 0.4) ** 0.6 * SPILL);
        for (let i = 0; i < SPILL; i++) {
          if (i >= over) {
            if (born[i] === undefined) continue;
            // swept away with the old month
            if (drain < 1 && drain > 0 && !c.reduced)
              disc(
                V.add(lies[i], [0, 0, 0]),
                0.08 * (1 - drain),
                0.016,
                GOLD,
                0.1,
              );
            else delete born[i];
            continue;
          }
          born[i] ??= t + (i % 9) * 0.05;
          const q = c.reduced ? 1 : clamp((t - born[i]) / 0.75),
            e = lies[i],
            w = Math.atan2(e[1] - jar[1], e[0] - jar[0]),
            rim: V3 = [
              jar[0] + Math.cos(w) * (R + 0.08),
              jar[1] + Math.sin(w) * (R + 0.08),
              jar[2] + TALL + 0.24,
            ];
          if (q <= 0) continue;
          if (q < 0.6) {
            const f = q / 0.6;
            disc(
              [
                mix(rim[0], e[0], f * 0.6),
                mix(rim[1], e[1], f * 0.6),
                mix(rim[2], e[2], f * f),
              ],
              0.08,
              0.018,
              GOLD,
              0.35,
              f * 8 + i,
              w,
            );
          } else {
            const f = (q - 0.6) / 0.4;
            disc(
              [
                mix(rim[0], e[0], 0.6 + 0.4 * f),
                mix(rim[1], e[1], 0.6 + 0.4 * f),
                e[2] + Math.abs(Math.sin(f * Math.PI * 2)) * 0.09 * (1 - f),
              ],
              0.08,
              0.018,
              GOLD,
              0.15,
              (1 - f) * 1.4 + 0.06,
              w,
            );
          }
        }
        // the glass: a few long highlights, and a sheen where the light catches it
        for (const [w, wd, g] of [
          [-0.62, 0.022, 0.9],
          [-0.5, 0.008, 0.6],
          [0.78, 0.012, 0.5],
        ])
          S.put(
            [-Math.sin(w) * wd, Math.cos(w) * wd, 0],
            [Math.cos(w) * 0.004, Math.sin(w) * 0.004, 0],
            [0, 0, TALL + 0.1],
            [
              jar[0] + Math.cos(w) * (R + 0.02),
              jar[1] + Math.sin(w) * (R + 0.02),
              jar[2] + TALL / 2 + 0.07,
            ],
            [0.8, 0.95, 0.95],
            g * (pw.on ? 0.55 : 0.12),
          );

        // ---- the warnings
        for (const [i, at] of ([80, 100] as const).entries()) {
          const w = s.warnings.find((x) => x.at === at),
            col = i ? RED : AMBER,
            age = w ? s.t - w.since : 0,
            on = w
              ? age < 3.2 && !c.reduced
                ? age % 0.45 < 0.27
                  ? 1
                  : 0.15
                : 1
              : 0,
            p = lamps[i],
            // once the red one is on, the yellow one steps back
            soft = !i && s.warnings.length > 1 ? 0.25 : 1;
          S.box(
            [p[0] - 0.02, p[1], p[2]],
            [0.07, 0.15, 0.17],
            [0.08, 0.05, 0.04],
          );
          S.box(
            [p[0] + 0.03, p[1], p[2]],
            [0.07, 0.12, 0.13],
            on ? col : [0.22, 0.09, 0.05],
            // brighter than this, red turns orange
            on * (i ? 0.9 : 3),
          );
          if (on) {
            // behind the lamp, so its own colour stays
            c.sprites.put(
              [p[0] - 0.12, p[1], p[2]],
              0.6 + (i ? 0.25 : 0),
              col,
              (i ? 0.6 : 0.95) * on * soft,
            );
            c.sprites.put(
              [jar[0] + R + 0.1, jar[1], jar[2] + TALL * 0.75],
              i ? 2 : 1.2,
              col,
              (i ? 0.42 : 0.17) * on * soft,
            );
          }
        }
        if (s.warnings.length !== warned) {
          if (s.warnings.length > warned) {
            c.sound.play("known");
            // they both look at the jar, then at each other
            const j: V3 = [jar[0], jar[1], jar[2] + TALL];
            me.do([
              { to: null, side: "L", look: j, hold: 1.6 },
              { to: null, side: "L", look: () => wife.mouth(), hold: 1.2 },
            ]);
            wife.do([
              {
                to: () => V.add(wife.mouth(), [0.02, -0.02, -0.03]),
                side: "L",
                look: j,
                hold: 1.7,
              },
              { to: null, side: "L", look: () => me.mouth(), hold: 1.2 },
            ]);
          }
          warned = s.warnings.length;
        }
        const last = s.spends[s.spends.length - 1],
          busy = last && !last.counted;
        phone(me, busy && last.who === "me" ? 1 : 0);
        phone(wife, busy && last.who === "my wife" ? 1 : 0);

        // ---- the calendar: last month's page flutters down
        const since = t - month;
        if (month && since < 1.6 && !c.reduced) {
          const q = since / 1.6,
            mid = V.mix(cal[0], cal[1], 0.5),
            w = Math.sin(q * 9) * 0.5,
            tip = q * 1.9 + Math.sin(q * 11) * 0.3;
          S.put(
            [0, cal[1][1] - cal[0][1], 0],
            [
              Math.sin(tip) * (cal[1][2] - cal[0][2]),
              0,
              Math.cos(tip) * (cal[1][2] - cal[0][2]),
            ],
            [0.004, 0, 0.002],
            [
              mid[0] + 0.08 + q * 0.9,
              mid[1] + w * 0.35 * q,
              mix(mid[2], floor + 0.05, q * q),
            ],
            [0.6, 0.55, 0.45],
            0.02,
          );
        }
        if (pw.on) c.sprites.put(a.pendant as V3, 0.55, [1, 0.72, 0.42], 0.4);
      },
      light(ch) {
        if (ch === "B") return B < 0.01 ? 0 : B;
        const p = c.power();
        if (p.on)
          return p.since < 0.7 && p.since > 0 && !c.reduced
            ? Math.sin(p.since * 40) > 0
              ? 0.7
              : 0.1
            : 1;
        return 0.0001;
      },
      lamps: lights,
      hits(): Hit[] {
        const mid = V.mix(cal[0], cal[1], 0.5);
        return [
          { id: "spend", p: [jar[0], jar[1], jar[2] + TALL * 0.6], r: 0.75 },
          { id: "month", p: mid, r: 0.42 },
          { id: "spend", p: a.me as V3, r: 0.4 },
          { id: "spend", p: a.wife as V3, r: 0.36 },
          { id: "spend", p: book, r: 0.35 },
        ];
      },
      draw() {
        coin.batch.draw();
      },
      dispose() {
        coin.free();
      },
    };
  },
};

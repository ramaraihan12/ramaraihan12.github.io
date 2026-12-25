import type { Ctx, Hit, PlaceView, ViewModule } from "@/world/view";
import { clamp, ease, mix, V, type V3 } from "@/world/math";
import { signFont } from "@/world/sign";
import type { Backup, Part, State } from "./sim";
import { solids, turned } from "./solids";
/**
 * What you see is the sim's state and nothing else:
 *   the tall cylinder outside = the database, the belt = the stream, one shelf of the safe = one backup
 *   a pressed cylinder is compressed, a banded one with a padlock is encrypted, the card on the shelf is the manifest
 *   the board that swings up from the kerb = the scratch database, its white outlines = the row counts to match
 */
const LIME: V3 = [0.4, 0.62, 0.05],
  DEEP: V3 = [0.015, 0.09, 0.045],
  BRASS: V3 = [0.62, 0.4, 0.08],
  WHITE: V3 = [0.85, 0.87, 0.78],
  RED: V3 = [1, 0.1, 0.05],
  GREEN: V3 = [0.2, 1, 0.35],
  AMBER: V3 = [1, 0.62, 0.12];
const SHAPE: [number, number][] = [
  [0, 0.01],
  [0.115, 0],
  [0.12, 0.035],
  [0.148, 0.045],
  [0.171, 0.11],
  [0.175, 0.2],
  [0.168, 0.28],
  [0.135, 0.345],
  [0.1, 0.362],
  [0.104, 0.45],
  [0.088, 0.452],
  [0.084, 0.375],
  [0, 0.38],
];
/** how far along the board, and how big each table's cylinder is */
const TABLES = [
    { u: 0.34, r: 0.95, z: 1.15 },
    { u: 0.93, r: 1.5, z: 1.55 },
    { u: 1.5, r: 1.22, z: 1.36 },
    { u: 1.93, r: 0.6, z: 0.66 },
  ],
  RACK_H = 1.18,
  LEDGE = 0.16,
  HURT = 3;
const bay = (id: number) => [1, 2, 0][(id - 1) % 3];

export const view: ViewModule = {
  stop: {
    eye: [3.05, 39.25, 1.62],
    at: [-4.4, 40.95, 1.98],
    w: 9.0,
    h: 4.9,
    phone: { eye: [3.1, 38.9, 1.6], at: [-4.4, 41.1, 1.95], w: 9.0, h: 5.0 },
  },
  tint: { A: [1.08, 1.2, 0.86], B: [2.3, 2.7, 3.0] },
  create(c: Ctx): PlaceView {
    const a = c.anchors,
      st = () => c.sim()?.state as State | undefined,
      cyl = solids(c, turned(SHAPE, c.small ? 10 : 14), 80),
      { spout, press, lock, end } = a as Record<string, V3>,
      shelves = a.shelves as V3[][],
      [r0, r1] = a.rack as [V3, V3];
    const gas = (p: V3, s: number, h: number, col: V3, tilt = 0, glow = 0) => {
      const q = Math.cos(tilt),
        w = Math.sin(tilt);
      cyl.batch.put(
        [s, 0, 0],
        [0, s * q, -s * w],
        [0, h * w, h * q],
        p,
        col,
        glow,
      );
    };
    /** pressed and locked the further it has come */
    const sealed = (
      p: V3,
      pressed: number,
      locked: number,
      o: { tilt?: number; col?: V3; s?: number; open?: number } = {},
    ) => {
      const s = o.s ?? 1,
        h = mix(1, 0.72, pressed) * s,
        fat = mix(1, 1.06, pressed) * s;
      gas(p, fat, h, o.col ?? LIME, o.tilt);
      if (locked <= 0) return;
      const drop = (1 - locked) * 0.55;
      gas([p[0], p[1], p[2] + 0.085 * s + drop], fat * 1.045, 0.27 * s, DEEP);
      const z = p[2] + 0.115 * s + drop - (o.open ? 0.045 : 0),
        x = p[0] + 0.2 * s;
      c.boxes.box(
        [x, p[1], z],
        [0.045 * s, 0.1 * s, 0.085 * s],
        BRASS,
        0.06,
        o.open ? 0.5 : 0,
      );
      c.boxes.box(
        [x, p[1] - 0.032 * s, z + 0.06 * s],
        [0.016, 0.014, 0.05],
        [0.5, 0.5, 0.5],
      );
      if (!o.open)
        c.boxes.box(
          [x, p[1] + 0.032 * s, z + 0.06 * s],
          [0.016, 0.014, 0.05],
          [0.5, 0.5, 0.5],
        );
      c.boxes.box(
        [x, p[1] - (o.open ? 0.02 : 0), z + 0.085 * s],
        [0.016, 0.076, 0.014],
        [0.5, 0.5, 0.5],
      );
    };
    const puff = (
      p: V3,
      n: number,
      t: number,
      o: {
        up: number;
        size: number;
        a: number;
        col?: V3;
        out?: number;
        rate?: number;
      },
    ) => {
      if (c.reduced) {
        c.sprites.put(
          [p[0] + 0.1, p[1], p[2] + o.up * 0.4],
          o.size,
          o.col ?? [0.85, 0.92, 0.85],
          o.a,
          1,
          0.3,
        );
        return;
      }
      for (let i = 0; i < n; i++) {
        const q = (t * (o.rate ?? 0.9) + i / n) % 1;
        c.sprites.put(
          [
            p[0] + (o.out ?? 0.25) * q,
            p[1] + Math.sin(i * 2.4 + t) * 0.12 * q,
            p[2] + o.up * q,
          ],
          o.size * (0.25 + q),
          o.col ?? [0.85, 0.92, 0.85],
          o.a * (1 - q) * Math.min(1, q * 8),
          1,
          i * 0.37,
        );
        // the body of the cloud: the noise alone is too thin to see against a lit shelf
        c.sprites.put(
          [
            p[0] + (o.out ?? 0.25) * q + 0.02,
            p[1] + Math.sin(i * 2.4 + t) * 0.16 * q,
            p[2] + o.up * q,
          ],
          o.size * (0.2 + q * 0.7),
          o.col ?? [0.85, 0.92, 0.85],
          o.a * 0.16 * (1 - q) ** 1.5 * Math.min(1, q * 8),
          2,
        );
      }
    };
    const bez = (p: V3, m: V3, q: V3, t: number): V3 =>
      V.mix(V.mix(p, m, t), V.mix(m, q, t), t);

    // ---- the board of the drill, painted once and shown while it stands
    const x0 = r0[0],
      y0 = r0[1],
      wide = r1[1] - y0,
      rack = c.board(
        [
          [x0 + 0.03, y0, LEDGE],
          [x0 + 0.03, y0 + wide, LEDGE],
          [x0 + 0.03, y0 + wide, LEDGE + RACK_H],
          [x0 + 0.03, y0, LEDGE + RACK_H],
        ],
        0.8,
      ),
      cv = document.createElement("canvas");
    cv.width = c.small ? 768 : 1200;
    cv.height = Math.round((cv.width * RACK_H) / wide);
    const paintRack = (s: State) => {
      const x = cv.getContext("2d")!,
        k = cv.width / wide,
        H = cv.height,
        d = s.drill!;
      x.setTransform(1, 0, 0, 1, 0, 0);
      x.fillStyle = "#0d3a26";
      x.fillRect(0, 0, cv.width, H);
      x.strokeStyle = "#a8c93c";
      x.lineWidth = 0.02 * k;
      x.strokeRect(0.02 * k, 0.02 * k, cv.width - 0.04 * k, H - 0.04 * k);
      TABLES.forEach((tb, i) => {
        const X = tb.u * k;
        x.beginPath();
        SHAPE.slice(1, 10).forEach(([r, z], j) =>
          x[j ? "lineTo" : "moveTo"](
            X + r * tb.r * 1.1 * k,
            H - z * tb.z * 1.04 * k,
          ),
        );
        SHAPE.slice(1, 10)
          .reverse()
          .forEach(([r, z]) =>
            x.lineTo(X - r * tb.r * 1.1 * k, H - z * tb.z * 1.04 * k),
          );
        x.closePath();
        x.fillStyle = "#082a1b";
        x.fill();
        x.setLineDash([0.035 * k, 0.022 * k]);
        x.strokeStyle = "#f4f7dc";
        x.lineWidth = 0.014 * k;
        x.stroke();
        x.setLineDash([]);
        x.textAlign = "center";
        x.fillStyle = "#f4f7dc";
        x.font = `800 ${0.074 * k}px ${signFont()}`;
        x.fillText(d.tables[i].name, X, 0.27 * k, (i === 3 ? 0.36 : 0.5) * k);
        x.font = `700 ${0.062 * k}px ${signFont()}`;
        x.fillStyle = d.tables[i].restored === null ? "#8fae74" : "#7dff9a";
        x.fillText(
          d.tables[i].expected.toLocaleString("en-US"),
          X,
          0.345 * k,
          (i === 3 ? 0.36 : 0.5) * k,
        );
      });
      rack.paint(cv);
    };
    const hide = () => {
      if (!rack.t) return;
      c.g.gl.deleteTexture(rack.t);
      rack.t = null;
    };
    const lampAt = (p: V3, col: V3, on: number, size = 0.05) => {
      c.boxes.box(
        p,
        [size, size * 1.5, size * 1.5],
        on ? col : [0.05, 0.06, 0.05],
        on * 5,
      );
      if (on)
        c.sprites.put([p[0] + 0.04, p[1], p[2]], size * 4.6, col, 0.55 * on);
    };

    // he ticks things off on his board, and follows whatever is moving
    const man = c.person("keeper"),
      pen = V.sub(man.hand("R"), man.hand("L")),
      tick = (n: number) =>
        Array.from({ length: n }, (_, i) => ({
          // on the board, wherever he has carried it
          to: () =>
            V.add(man.hand("L"), [
              pen[0] + (i % 2 ? 0.02 : -0.01),
              pen[1] + (i % 2 ? 0.05 : -0.03),
              pen[2] + (i % 2 ? -0.01 : 0.03),
            ]),
          side: "R" as const,
          hold: 0.12,
          pace: 1.6,
        }));
    // idle, he moves the red one along on his trolley and counts it again
    const clip = c.part("clipboard"),
      red = c.part("red"),
      stand = a.trolley as [V3, V3],
      // by the ring on top
      GRIP = 0.37,
      // at the end of the trolley, clear of its deck
      by: V3 = [stand[1][0] - 0.14, stand[0][1] + 0.38, 0];
    let where = 0,
      held = false,
      had = false,
      slack: V3 = [0, 0, 0],
      redAt = stand[0];
    const grip = (i: number): V3 => V.add(stand[i], [0, 0, GRIP]);
    man.habits([
      () => [...tick(3), { to: null, side: "R" }],
      () => {
        const to = 1 - where;
        return [
          {
            to: grip(where),
            side: "R",
            go: by,
            look: grip(where),
            hold: 0.15,
            then: () => (held = true),
          },
          {
            to: V.add(V.mix(grip(where), grip(to), 0.4), [0.05, 0, 0.2]),
            side: "R",
            look: grip(to),
            pace: 0.8,
          },
          {
            to: grip(to),
            side: "R",
            look: grip(to),
            hold: 0.2,
            pace: 0.7,
            then: () => {
              held = false;
              where = to;
            },
          },
          { to: null, side: "R", go: null, pace: 0.6 },
          ...tick(2),
          { to: null, side: "R" },
        ];
      },
    ]);

    let B = 0,
      face = "",
      hop: number[] = [0, 0, 0, 0],
      drillId = -1,
      heard = "";
    const drips = Array.from(
      { length: c.reduced ? 0 : c.small ? 8 : 18 },
      (_, i) => ({
        u: (i + Math.sin(i * 7.3) * 0.4) / 18,
        t: (i * 0.377) % 1,
        v: 0.8 + ((i * 0.61) % 0.5),
      }),
    );

    /** where a cylinder is on its way, and what has been done to it by then */
    const travel = (part: Part, b: Backup, i: number) => {
      const slot = shelves[bay(b.id)][i],
        e = clamp(part.p);
      if (part.at === "database") return null;
      if (part.at === "zstd") {
        const q = ease(e);
        return {
          p: V.mix(spout, press, q),
          pressed: clamp((q - 0.86) / 0.14),
          locked: 0,
          s: clamp(0.35 + q * 3),
        };
      }
      if (part.at === "age") {
        const q = ease(e);
        return {
          p: V.mix(press, lock, q),
          pressed: 1,
          locked: clamp((q - 0.8) / 0.2),
          s: 1,
        };
      }
      if (e >= 1) return { p: slot, pressed: 1, locked: 1, s: 0.93 };
      const f = 0.4;
      if (e < f)
        return { p: V.mix(lock, end, e / f), pressed: 1, locked: 1, s: 1 };
      const q = ease((e - f) / (1 - f)),
        m: V3 = [
          slot[0] + 1.25,
          mix(end[1], slot[1], 0.55),
          Math.max(slot[2], end[2]) + 0.42,
        ];
      return {
        p: bez(end, m, slot, q),
        pressed: 1,
        locked: 1,
        s: mix(1, 0.93, q),
      };
    };

    const lamps = (): [V3, V3][] =>
      c.power().on
        ? [
            [
              [-4.3, 40.6, 2.4],
              [2.3, 2.5, 1.8],
            ],
            [
              [-3.7, 43.7, 1.7],
              [1.9, 2.0, 1.5],
            ],
          ]
        : [
            [
              [-3.7, 43.6, 2.5],
              [0.9 * B, 1.05 * B, 1.15 * B],
            ],
            [
              [-3.0, 41.2, 2.6],
              [0.7 * B, 0.85 * B, 0.95 * B],
            ],
          ];

    return {
      step(dt, t) {
        cyl.batch.reset();
        const s = st(),
          S = c.boxes,
          pw = c.power();
        B += ((pw.on || pw.since < 1.2 ? 0 : 1) - B) * Math.min(1, dt * 2.4);
        // the relief valve on the big one, and rain off the arch
        if (!c.reduced && t % 7 < 2.2)
          puff([a.tank[0], a.tank[1], 3.0], 4, t, {
            up: 0.9,
            size: 0.4,
            a: 0.4,
            out: 0.3,
          });
        for (const d of drips) {
          d.t += dt * d.v * 1.35;
          if (d.t > 1) d.t -= 1;
          S.box(
            [-3.66, 38.95 + d.u * 6.1, 2.3 - 2.2 * d.t * d.t],
            [0.0035, 0.0035, 0.03 + d.t * 0.05],
            [0.55, 0.62, 0.6],
            0.03,
          );
        }
        // his board is in his left hand, and goes where that goes
        clip.bones.set(man.bones.subarray(80, 96));
        const palm = held ? man.hand("R") : null;
        const spot: V3 = palm
          ? [palm[0], palm[1], Math.max(palm[2] - GRIP, stand[0][2])]
          : stand[where];
        // taken and let go without a jump: what's left between the two runs out in a moment
        if (held !== had) slack = V.sub(redAt, spot);
        had = held;
        slack = V.mul(slack, Math.exp(-dt * 9));
        redAt = V.add(spot, slack);
        red.put(redAt);
        if (!s) return;
        let plate = 0,
          clamped = 0;
        const d = s.drill,
          source = d && s.backups.find((b) => b.id === d.backup);

        // ---- the safe
        for (const b of s.backups) {
          const k = bay(b.id),
            hurt = b.damaged && b.damagedAt !== null ? s.t - b.damagedAt : -1;
          b.parts.forEach((part, i) => {
            const w = travel(part, b, i);
            if (!w) return;
            const near = (p: V3, m: V3) =>
              Math.exp(-(((p[1] - m[1]) / 0.16) ** 2)) *
              (Math.abs(p[2] - m[2]) < 0.05 ? 1 : 0);
            plate = Math.max(plate, near(w.p, press));
            clamped = Math.max(clamped, near(w.p, lock));
            if (hurt >= 0 && i === HURT) {
              const q = clamp(hurt / 0.5),
                shake = c.reduced ? 0 : (1 - q) * Math.sin(hurt * 70) * 0.03,
                p: V3 = [w.p[0] + 0.1 * ease(q), w.p[1] + shake, w.p[2]];
              sealed(p, 1, 1, {
                s: 0.93,
                tilt: 0.2 * ease(q),
                col: V.mix(LIME, [0.2, 0.075, 0.02], 0.85 * q),
                open: 1,
              });
              S.box(
                [p[0] + 0.165, p[1] + 0.05, p[2] + 0.245],
                [0.03, 0.09, 0.03],
                [0.01, 0.01, 0.01],
                0,
                0.6,
              );
              S.box(
                [p[0] + 0.17, p[1] + 0.02, p[2] + 0.215],
                [0.03, 0.05, 0.05],
                [0.01, 0.01, 0.01],
                0,
                -0.4,
              );
              puff([p[0] + 0.2, p[1] + 0.04, p[2] + 0.24], 6, t, {
                up: 0.42,
                size: 0.3,
                a: hurt < 1.2 ? 1.6 : 0.8,
                rate: 1.1,
              });
              if (hurt < 0.45 && !c.reduced)
                for (let j = 0; j < 7; j++) {
                  const g = j * 0.9;
                  c.sprites.put(
                    [
                      p[0] + 0.25 + hurt * 0.8,
                      p[1] + Math.cos(g) * hurt * 1.1,
                      p[2] + 0.25 + Math.sin(g) * hurt - hurt * hurt * 3,
                    ],
                    0.035,
                    [1, 0.7, 0.25],
                    3 * (1 - hurt / 0.45),
                    2,
                  );
                }
            } else sealed(w.p, w.pressed, w.locked, { s: w.s });
          });
          // the shelf's lamp: amber while nobody has tried it, green once it came back whole, red when it didn't
          const col =
              b.verified === "pass"
                ? GREEN
                : b.verified === "fail"
                  ? RED
                  : AMBER,
            blink =
              b.status === "streaming" && !c.reduced ? (t * 3) % 1 < 0.5 : true;
          lampAt(
            a.lamps[k],
            col,
            blink
              ? b.verified === "fail" && !c.reduced
                ? 0.7 + 0.3 * Math.sin(t * 9)
                : 1
              : 0,
            0.062,
          );
          if (b.manifest) {
            const [x, y, z] = a.tags[k] as V3;
            S.box([x + 0.03, y, z - 0.085], [0.006, 0.2, 0.15], WHITE, 0.12);
            for (let i = 0; i < 3; i++)
              S.box(
                [x + 0.036, y - 0.03, z - 0.05 - i * 0.034],
                [0.004, 0.1, 0.011],
                [0.05, 0.08, 0.05],
              );
            S.box(
              [x + 0.036, y + 0.06, z - 0.085],
              [0.004, 0.045, 0.045],
              b.verified === "never" ? [0.3, 0.3, 0.25] : col,
              b.verified === "never" ? 0 : 2,
            );
          }
          if (b.verified === "fail") {
            // taped off
            const p = shelves[k][0],
              q = shelves[k][5],
              x = p[0] + 0.36;
            for (const m of [1, -1]) {
              const A: V3 = [x, p[1] - 0.16, p[2] + (m > 0 ? 0.02 : 0.5)],
                E: V3 = [x, q[1] + 0.16, p[2] + (m > 0 ? 0.5 : 0.02)],
                L = V.sub(E, A),
                n = V.norm(L);
              S.put(
                L,
                [0.006, 0, 0],
                [0, -n[2] * 0.075, n[1] * 0.075],
                V.mix(A, E, 0.5),
                [0.75, 0.04, 0.02],
                0.35,
              );
            }
          }
        }
        // ---- press and lock
        const pz = press[2] + mix(0.72, 0.36, plate);
        S.box([press[0], press[1], pz], [0.5, 0.46, 0.06], [0.45, 0.47, 0.48]);
        S.box(
          [press[0], press[1], (pz + 1.98) / 2],
          [0.09, 0.09, 1.98 - pz],
          [0.6, 0.62, 0.64],
        );
        if (plate > 0.5)
          puff([press[0] + 0.25, press[1], press[2] + 0.2], 2, t, {
            up: 0.2,
            size: 0.24,
            a: 0.9 * plate,
          });
        const lz = lock[2] + mix(0.86, 0.5, clamped);
        for (const q of [-0.2, 0.2])
          S.box(
            [lock[0], lock[1] + q, lz],
            [0.3, 0.035, 0.24],
            [0.62, 0.2, 0.03],
          );
        S.box(
          [lock[0], lock[1], lz + 0.13],
          [0.3, 0.44, 0.05],
          [0.62, 0.2, 0.03],
        );
        S.box(
          [lock[0], lock[1], (lz + 2.05) / 2],
          [0.06, 0.06, 1.95 - lz],
          [0.6, 0.62, 0.64],
        );
        if (clamped > 0.6)
          c.sprites.put(
            [lock[0] + 0.24, lock[1], lock[2] + 0.12],
            0.16,
            [1, 0.75, 0.25],
            1.2 * clamped,
          );

        // ---- the drill
        const up = d
          ? d.scratch.at === "standing"
            ? ease(d.scratch.p)
            : d.scratch.at === "gone"
              ? 1 - ease(d.scratch.p)
              : 0
          : 0;
        if (d && d.id !== drillId) {
          drillId = d.id;
          hop = [0, 0, 0, 0];
          face = "";
        }
        if (d && up > 0.01) {
          const f = up * Math.PI * 0.5,
            U: V3 = [Math.cos(f), 0, Math.sin(f)],
            n: V3 = [Math.sin(f), 0, -Math.cos(f)],
            mid: V3 = [
              x0 + U[0] * RACK_H * 0.5,
              y0 + wide / 2,
              LEDGE + U[2] * RACK_H * 0.5,
            ];
          S.put(
            [0, wide + 0.06, 0],
            V.mul(n, 0.04),
            V.mul(U, RACK_H + 0.06),
            mid,
            [0.02, 0.1, 0.055],
          );
          S.box(
            [x0 + 0.3, y0 + wide / 2, LEDGE - 0.03],
            [0.62 * up, wide + 0.1, 0.05],
            [0.5, 0.32, 0.03],
          );
          for (const y of [y0 + 0.04, y0 + wide - 0.04])
            S.box(
              [x0 + 0.5 * up, y, LEDGE / 2 - 0.02],
              [0.05, 0.05, LEDGE - 0.02],
              [0.5, 0.32, 0.03],
            );
          if (up > 0.985) {
            const key = d.tables
              .map((x) => (x.restored === null ? 0 : 1))
              .join("");
            if (key !== face) {
              face = key;
              paintRack(s);
            }
          } else {
            hide();
            face = "";
          }
          const p = d.restore.p,
            bad = d.damaged && p > 0.62;
          // copies leave the shelf, still locked, and open over the board
          if (source && d.step !== "scratch")
            shelves[bay(source.id)].forEach((from, i) => {
              const q = clamp((p - 0.02 - i * 0.1) / 0.36);
              if (q <= 0 || q >= 1) {
                if (d.damaged && i === HURT && q >= 1) {
                  const g = V.add([x0 + 0.5, y0 + 1.22, LEDGE], [0, 0, 0]);
                  sealed(g, 1, 1, {
                    s: 0.95 * up,
                    tilt: 0.35,
                    col: [0.3, 0.08, 0.02],
                    open: 1,
                  });
                }
                return;
              }
              if (d.damaged && i > HURT && bad) return;
              const to: V3 = [x0 + 0.42, y0 + 0.3 + i * 0.32, LEDGE + 0.55],
                m: V3 = [from[0] + 1.6, mix(from[1], to[1], 0.45), 2.15];
              sealed(
                bez(from, m, to, ease(q)),
                1 - clamp((q - 0.6) / 0.4),
                1 - clamp((q - 0.55) / 0.3),
                {
                  s: 0.95,
                  col: d.damaged && i === HURT ? [0.3, 0.08, 0.02] : LIME,
                },
              );
            });
          TABLES.forEach((tb, i) => {
            const ok = d.tables[i].restored !== null;
            hop[i] = ok ? Math.min(1, hop[i] + dt * 3.4) : 0;
            let g =
              d.step === "scratch"
                ? 0
                : ease(clamp((p - 0.34 - i * 0.13) / 0.24));
            if (d.damaged && i > 1) g = 0;
            g *= up;
            const j = c.reduced ? 0 : Math.sin(Math.PI * hop[i]) * 0.1,
              sh = bad && !c.reduced ? Math.sin(t * 50 + i) * 0.012 : 0;
            if (g > 0.02)
              gas(
                [x0 + 0.06 + 0.178 * tb.r, y0 + tb.u + sh, LEDGE + j],
                tb.r * mix(0.5, 1, g),
                tb.z * g,
                bad
                  ? V.mix(
                      LIME,
                      [0.3, 0.08, 0.02],
                      0.6 * clamp((p - 0.62) / 0.2),
                    )
                  : LIME,
                bad ? (i ? 0.5 : -0.35) * ease(clamp((p - 0.62) / 0.25)) : 0,
              );
            const on =
              bad || d.result === "fail"
                ? c.reduced || t % 0.5 < 0.3
                  ? 1
                  : 0
                : ok
                  ? 1
                  : 0;
            if (up > 0.9)
              lampAt(
                [x0 + 0.06, y0 + tb.u, LEDGE + RACK_H - 0.09],
                bad || d.result === "fail" ? RED : GREEN,
                on,
                0.05,
              );
          });
          if (up > 0.9)
            d.checks.forEach((k, i) =>
              lampAt(
                [x0 + 0.06, y0 + 2.25, LEDGE + 0.62 - i * 0.24],
                bad ? RED : GREEN,
                k.ok ? 1 : bad ? 1 : 0,
                0.062,
              ),
            );
          if (bad) {
            const k = clamp((p - 0.62) / 0.12) * up;
            puff([x0 + 0.55, y0 + 1.22, LEDGE + 0.36], c.small ? 8 : 13, t, {
              up: 1.6,
              size: 0.75,
              a: 1.5 * k,
              out: 0.5,
              rate: 0.85,
            });
            c.sprites.put(
              [x0 + 0.7, y0 + 1.22, LEDGE + 0.45],
              0.9,
              RED,
              0.42 * k,
            );
          }
        } else {
          hide();
          face = "";
        }

        // ---- what it sounds like
        const now = `${s.backups[s.backups.length - 1].status}${s.backups[s.backups.length - 1].damaged}${d?.step ?? ""}${d?.result ?? ""}`;
        if (heard && now !== heard) {
          if (d?.result && !heard.includes(d.result))
            c.sound.play(d.result === "pass" ? "arrive" : "known");
          else if (now.includes("true") && !heard.includes("true"))
            c.sound.play("cut");
          else if (d?.step === "restore" || now.startsWith("stored"))
            c.sound.play("plug");
          if (d?.result === "pass" && !heard.includes("pass")) man.nod();
          const hurt =
            (now.includes("true") && !heard.includes("true")) ||
            (d?.result && d.result !== "pass" && !heard.includes(d.result));
          if (!held && (d?.step === "row counts" || (now.startsWith("stored") && !heard.startsWith("stored"))))
            man.do([...tick(8), { to: null, side: "R" }]);
          // round to the shelf, arm out: that one there
          else if (!held && hurt)
            man.do([
              { to: V.add(man.home(), [-0.12, 0.46, 1.22]), side: "R", look: shelves[bay(s.backups[s.backups.length - 1].id)][2], hold: 1.6 },
              { to: null, side: "R" },
            ]);
        }
        heard = now;
        const busy = s.backups[s.backups.length - 1];
        man.look(
          up > 0.3
            ? [x0, y0 + wide * 0.5, 0.7]
            : busy.status === "streaming"
              ? busy.parts[2].at === "bucket"
                ? shelves[bay(busy.id)][2]
                : lock
              : null,
        );
      },
      light(ch) {
        if (ch === "B") return B < 0.01 ? 0 : B;
        // never quite nothing, so the battery lamps still reach what moves
        const p = c.power();
        if (p.on)
          return p.since < 0.7 && p.since > 0 && !c.reduced
            ? Math.sin(p.since * 40) > 0
              ? 0.7
              : 0.1
            : 1;
        return 0.0001;
      },
      lamps,
      hits(): Hit[] {
        const s = st(),
          k = s ? bay(s.backups[s.backups.length - 1].id) : 1,
          m = V.mix(shelves[k][2], shelves[k][3], 0.5);
        return [
          { id: "damage", p: [m[0] + 0.3, m[1], m[2] + 0.2], r: 0.75 },
          { id: "backup", p: a.tank, r: 1.0 },
          { id: "drill", p: [-4.1, 42.0, 1.1], r: 0.55 },
          { id: "drill", p: [x0, y0 + wide / 2, 0.4], r: 0.7 },
        ];
      },
      draw() {
        cyl.batch.draw();
      },
      dispose() {
        cyl.free();
        rack.free();
      },
    };
  },
};

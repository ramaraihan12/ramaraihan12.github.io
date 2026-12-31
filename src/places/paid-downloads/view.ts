import type { Ctx, Hit, PlaceView, ViewModule } from "@/world/view";
import { clamp, ease, mix, V, type V3 } from "@/world/math";
import { signFont } from "@/world/sign";
import { PAPERS, type State } from "./sim";
/**
 * What you see is the sim's state and nothing else:
 *   the picked paper hangs a step in front of the others; buying it takes a copy, the original stays on the line
 *   the signed webhook = an envelope with a red seal from the payment box; only then does the seller's stamp come down
 *   the 60 seconds = twelve lamps round the mouth, one out every five seconds. At the end its shutter falls
 *   a file that is out folds itself into a plane and leaves: from there on it's yours
 * All the paper is one mesh with one painting: the rulings, the flaps of the price board, the envelope.
 */
const W = 0.5,
  H = 0.7,
  /** the size a copy has at the counter, next to the one on the line */
  DESK = 0.88,
  GLYPHS = "0123456789$€¥. ",
  RED: V3 = [0.62, 0.05, 0.035],
  WARM: V3 = [1, 0.72, 0.34];
type XY = [number, number];
type Pose = { o: V3; x: V3; y: V3; z: V3 };
const turn = (a: Pose, b: Pose, k: number): Pose => {
    const y = V.norm(V.mix(a.y, b.y, k)),
      z0 = V.mix(a.z, b.z, k),
      z = V.norm(V.sub(z0, V.mul(y, V.dot(z0, y))));
    return { o: V.mix(a.o, b.o, k), x: V.cross(y, z), y, z };
  },
  /** standing at o, its face to n, its head up */
  facing = (o: V3, n: V3, up: V3 = [0, 0, 1]): Pose => {
    const z = V.norm(n),
      x = V.norm(V.cross(up, z));
    return { o, x, y: V.cross(z, x), z };
  };

// ---- how a sheet becomes a plane: corners in, sides in, a keel down the middle. Each piece knows which folds move it.
type Fold = { n: XY; d: number };
type Piece = { q: XY[]; f1: boolean; f2: boolean; wing: boolean; s: number };
const KEEL = 0.026,
  fold = (deg: number): Fold => {
    const n: XY = [Math.cos(deg), Math.sin(deg)];
    return { n, d: (n[1] * H) / 2 };
  },
  F1 = fold(Math.PI / 4),
  F2 = fold(Math.PI / 8);
const PIECES = ((): Piece[] => {
  type P = { o: XY; q: XY };
  const off = (f: Fold, p: P) => p.q[0] * f.n[0] + p.q[1] * f.n[1] - f.d,
    cut = (ps: P[], f: Fold, side: number) =>
      ps.flatMap((p, i) => {
        const r = ps[(i + 1) % ps.length],
          a = off(f, p) * side,
          b = off(f, r) * side,
          k = a / (a - b || 1),
          at = (u: XY, v: XY): XY => [mix(u[0], v[0], k), mix(u[1], v[1], k)],
          x = { o: at(p.o, r.o), q: at(p.q, r.q) };
        return a >= -1e-9 ? (b < -1e-9 && a > 1e-9 ? [p, x] : [p]) : b > 1e-9 ? [x] : [];
      }),
    over = (ps: P[], f: Fold) =>
      ps.map((p) => {
        const t = 2 * off(f, p);
        return { o: p.o, q: [p.q[0] - t * f.n[0], p.q[1] - t * f.n[1]] as XY };
      }),
    half = ([[0, -H / 2], [W / 2, -H / 2], [W / 2, H / 2], [0, H / 2]] as XY[]).map((o) => ({ o, q: o })),
    keel: Fold = { n: [1, 0], d: KEEL },
    out: Piece[] = [];
  for (const f1 of [false, true])
    for (const f2 of [false, true])
      for (const wing of [false, true]) {
        let p = cut(half, F1, f1 ? 1 : -1);
        if (f1) p = over(p, F1);
        p = cut(p, F2, f2 ? 1 : -1);
        if (f2) p = over(p, F2);
        p = cut(p, keel, wing ? 1 : -1);
        if (p.length > 2) for (const s of [1, -1]) out.push({ q: p.map((x) => x.o), f1, f2, wing, s });
      }
  return out;
})();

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
    const a = c.anchors,
      S = c.boxes,
      st = () => c.sim()?.state as State | undefined,
      hung = a.sheets as V3[],
      way = a.way as V3[],
      [f0, f1] = a.flaps as V3[],
      lamps = a.lamps as V3[],
      bulbs = a.bulbs as V3[],
      mouth = a.mouth as V3,
      box = a.box as V3,
      flame = a.flame as V3,
      keeper = c.person("keeper"),
      stamp = c.part("stamp"),
      EYE = view.stop.eye,
      gl = c.g.gl;

    // ---- the painting: six rulings, the same six with PAID on them, the envelope, the back of a sheet, and the flaps
    const K = c.small ? 0.5 : 1,
      TW = 2048,
      TH = 1024,
      CW = 256,
      CH = 358,
      GW = 76,
      GH = 150,
      cv = document.createElement("canvas");
    cv.width = TW * K;
    cv.height = TH * K;
    const paint = () => {
      const x = cv.getContext("2d")!,
        line = (x0: number, y0: number, x1: number, y1: number, w: number) => {
          x.lineWidth = w;
          x.beginPath();
          x.moveTo(x0, y0);
          x.lineTo(x1, y1);
          x.stroke();
        };
      x.scale(K, K);
      x.fillStyle = "#fbf9f0";
      x.fillRect(0, 0, TW, TH);
      const rule = [
        () => {
          x.strokeStyle = "#2b7fd0";
          for (let i = -9; i < 10; i++) {
            line(CW / 2 + i * 52, 0, CW / 2 + i * 52, CH, 7);
            for (const s of [-1, 1]) line(0, 179 + i * 60 - s * 74, CW, 179 + i * 60 + s * 74, 7);
          }
        },
        () => {
          x.strokeStyle = "#8a3fb0";
          x.lineWidth = 8;
          const r = 43;
          for (let j = -1; j < 7; j++)
            for (let i = -1; i < 5; i++) {
              x.beginPath();
              for (let q = 0; q < 7; q++)
                x.lineTo((i + (j & 1) / 2) * r * 1.732 + r * Math.sin((q * Math.PI) / 3) + 20, j * r * 1.5 + r * Math.cos((q * Math.PI) / 3) + 20);
              x.stroke();
            }
        },
        () => {
          for (const [n, w, col] of [
            [4, 3, "#f3a55e"],
            [1, 9, "#e2660f"],
          ] as [number, number, string][]) {
            x.strokeStyle = col;
            const s = 64 / n;
            for (let i = 0; i * s < CH + 64; i++) {
              line(i * s, 0, i * s, CH, w);
              line(0, i * s - 13, CW, i * s - 13, w);
            }
          }
        },
        () => {
          for (let i = 0; i < 2; i++)
            for (let v = 1; v < 10; v++) {
              const k = (i + Math.log10(v)) / 2;
              x.strokeStyle = v === 1 ? "#0c7a42" : "#4bb27a";
              const w = v === 1 ? 10 : 5;
              line(k * CW, 0, k * CW, CH, w);
              line(0, CH - k * CH, CW, CH - k * CH, w);
            }
        },
        () => {
          x.strokeStyle = "#15181c";
          for (let r = 0; r < 3; r++) for (let i = 0; i < 5; i++) line(18, 34 + r * 112 + i * 17, CW - 18, 34 + r * 112 + i * 17, 5.5);
        },
        () => {
          x.fillStyle = "#33505f";
          for (let i = 0; i < 5; i++)
            for (let j = 0; j < 7; j++) {
              x.beginPath();
              x.arc(CW / 2 + (i - 2) * 51, CH / 2 + (j - 3) * 51, 10, 0, 7);
              x.fill();
            }
        },
      ];
      for (let i = 0; i < 6; i++)
        for (const paid of [0, 1]) {
          x.save();
          x.translate(i * CW, paid * CH);
          x.beginPath();
          x.rect(0, 0, CW, CH);
          x.clip();
          rule[i]();
          if (paid) {
            x.translate(CW / 2, CH * 0.78);
            x.rotate(-0.16);
            x.fillStyle = "#c81f18";
            x.fillRect(-117, -44, 221, 88);
            x.strokeStyle = "#fbf9f0";
            x.lineWidth = 5;
            x.strokeRect(-109, -36, 205, 72);
            x.fillStyle = "#fbf9f0";
            x.textAlign = "center";
            x.font = `900 58px ${signFont()}`;
            // spaced out from the middle, so the plane's keel falls between two letters
            for (const [side, two] of [[-1, "AP"], [1, "ID"]] as [number, string][]) {
              let X = 9;
              for (const ch of two) {
                const w = x.measureText(ch).width;
                x.fillText(ch, side * (X + w / 2), 20);
                X += w + 14;
              }
            }
          }
          x.restore();
        }
      // the envelope
      x.save();
      x.translate(6 * CW, 0);
      x.fillStyle = "#f4e3b8";
      x.fillRect(0, 0, 256, 170);
      x.strokeStyle = "#a98a4c";
      line(0, 0, 128, 96, 7);
      line(256, 0, 128, 96, 7);
      x.strokeStyle = "#8d713a";
      x.strokeRect(2, 2, 252, 166);
      x.fillStyle = "#c01a14";
      x.beginPath();
      x.arc(128, 94, 42, 0, 7);
      x.fill();
      x.strokeStyle = "#ffd9cc";
      x.lineWidth = 6;
      x.beginPath();
      x.moveTo(112, 94);
      x.lineTo(124, 107);
      x.lineTo(146, 81);
      x.stroke();
      x.restore();
      // the flaps
      x.textAlign = "center";
      [...GLYPHS].forEach((ch, i) => {
        const X = (i % 8) * GW,
          Y = 2 * CH + 6 + (i >> 3) * GH;
        x.fillStyle = "#18211e";
        x.fillRect(X, Y, GW, GH);
        x.fillStyle = "#fff3cf";
        x.font = `900 122px ${signFont()}`;
        x.fillText(ch, X + GW / 2, Y + GH / 2 + 43, GW - 8);
      });
    };
    paint();
    const tex = c.g.tex(cv, { an: c.small ? 4 : 8 }),
      // the sign program multiplies a picture by light from a map. This map is a plain ramp, so every corner brings its own light:
      // across it the sky's, down it the lamps'
      ramp = document.createElement("canvas");
    ramp.width = ramp.height = 2;
    const rx = ramp.getContext("2d")!;
    for (const i of [0, 1])
      for (const j of [0, 1]) {
        rx.fillStyle = `rgb(${i * 255},0,${j * 255})`;
        rx.fillRect(i, j, 1, 1);
      }
    const light = c.g.tex(ramp, { mip: false });

    // ---- one mesh for all of it, filled anew each frame
    const MAX = 3000,
      data = new Float32Array(MAX * 7),
      quad = new Float32Array(28),
      buf = c.g.vbo(data.byteLength, gl.DYNAMIC_DRAW),
      vao = c.g.vao(() => {
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        c.g.at(0, 3, null, false, 0, 28, 0);
        c.g.at(1, 2, null, false, 0, 28, 12);
        c.g.at(2, 2, null, false, 0, 28, 20);
      });
    let n = 0,
      sent = -1,
      /** the street's power: the bulbs are on */
      lit = 1;
    const TOP = 2.2; // the brightest the ramp goes
    /** corner i of the next quad. (nx, ny, nz) is the side that's seen; more: extra lamplight of its own */
    const corner = (i: number, x: number, y: number, z: number, u: number, v: number, nx: number, ny: number, nz: number, gain: number, more: number) => {
      let l = more;
      for (let q = 0; q < bulbs.length; q++) {
        const b = bulbs[q],
          // each bulb also lights what is before the stall: by way of the road and the giant sheet
          dx = b[0] + 1.1 - x,
          dy = b[1] - y,
          dz = b[2] - 0.2 - z,
          r = Math.hypot(dx, dy, dz) || 1,
          k = ((nx * dx + ny * dy + nz * dz) / r) * 0.6 + 0.4;
        if (k > 0) l += (0.62 * k) / (1 + r * r * 0.4);
      }
      const o = i * 7;
      quad[o] = x;
      quad[o + 1] = y;
      quad[o + 2] = z;
      quad[o + 3] = (u * K) / cv.width;
      quad[o + 4] = (v * K) / cv.height;
      quad[o + 5] = 0.25 + 0.5 * Math.sqrt(clamp((0.5 + 0.5 * nz) * 0.8 + 0.25));
      quad[o + 6] = 0.25 + 0.5 * Math.sqrt(clamp((l * gain) / TOP));
    };
    const tri = (i: number, j: number, k: number) => {
      if (n + 3 > MAX) return;
      for (const q of [i, j, k]) {
        for (let o = 0; o < 7; o++) data[n * 7 + o] = quad[q * 7 + o];
        n++;
      }
    };
    const both = () => {
      tri(0, 1, 2);
      tri(0, 2, 3);
    };
    /** a flat card: middle, half its width and half its height as vectors, and its picture */
    const card = (o: V3, x: V3, y: V3, u0: number, v0: number, u1: number, v1: number, gain = 1, more = 0) => {
      const m = V.norm(V.cross(x, y));
      for (let i = 0; i < 4; i++) {
        const p = i === 1 || i === 2 ? 1 : -1,
          q = i > 1 ? 1 : -1;
        corner(i, o[0] + x[0] * p + y[0] * q, o[1] + x[1] * p + y[1] * q, o[2] + x[2] * p + y[2] * q, p > 0 ? u1 : u0, q > 0 ? v0 : v1, m[0], m[1], m[2], gain, more);
      }
      both();
    };
    /** a sheet, row by row from its head down. row(b) gives the point in the middle and which way its face looks there. */
    const ROWS = 9,
      row = { p: [0, 0, 0] as V3, n: [0, 0, 1] as V3, on: true };
    const sheet = (at: (b: number) => void, x: V3, w: number, paper: number, paid: boolean, gain = 1, more = 0) => {
      let px = 0,
        py = 0,
        pz = 0,
        qx = 0,
        qy = 0,
        qz = 0,
        was = false;
      for (let i = 0; i <= ROWS; i++) {
        const b = i / ROWS;
        at(b);
        const [X, Y, Z] = row.p,
          s = (EYE[0] - X) * row.n[0] + (EYE[1] - Y) * row.n[1] + (EYE[2] - Z) * row.n[2] > 0 ? 1 : -1,
          [a1, a2, a3] = [row.n[0] * s, row.n[1] * s, row.n[2] * s];
        if (i && row.on && was) {
          const u0 = s > 0 ? paper * CW + 1 : 6 * CW + 20,
            u1 = s > 0 ? u0 + CW - 2 : u0 + 100,
            v = s > 0 ? (paid ? CH : 0) + 1 : 400,
            h = s > 0 ? CH - 2 : 100,
            c0 = v + (h * (i - 1)) / ROWS,
            c1 = v + h * b,
            k = w / 2;
          corner(0, X - x[0] * k, Y - x[1] * k, Z - x[2] * k, u0, c1, a1, a2, a3, gain, more);
          corner(1, X + x[0] * k, Y + x[1] * k, Z + x[2] * k, u1, c1, a1, a2, a3, gain, more);
          corner(2, px + x[0] * k, py + x[1] * k, pz + x[2] * k, u1, c0, qx * s, qy * s, qz * s, gain, more);
          corner(3, px - x[0] * k, py - x[1] * k, pz - x[2] * k, u0, c0, qx * s, qy * s, qz * s, gain, more);
          both();
        }
        [px, py, pz] = row.p;
        [qx, qy, qz] = row.n;
        was = row.on;
      }
    };
    /** a sheet in the air: P is its middle, curl how far its head and foot bend forward */
    const loose = (P: Pose, k: number, paper: number, paid: boolean, curl: number, gain = 1, more = 0) =>
      sheet(
        (b) => {
          const y = (0.5 - b) * H * k,
            f = curl * 4 * (b - 0.5) ** 2,
            t = (-8 * (b - 0.5) * curl) / (H * k);
          for (let i = 0; i < 3; i++) {
            row.p[i] = P.o[i] + P.y[i] * y + P.z[i] * f;
            row.n[i] = P.z[i] - P.y[i] * t;
          }
          row.on = true;
        },
        P.x,
        W * k,
        paper,
        paid,
        gain,
        more,
      );
    /** the same sheet, folded: how far each of the three folds is, 0..1 */
    const spot = [0, 0, 0],
      KEY = V.norm([0.45, -0.55, 0.7]);
    const folded = (P: Pose, k: number, paper: number, paid: boolean, a1: number, a2: number, a3: number, gain: number) => {
      const R = Math.PI - 0.07,
        about = (f: Fold, w: number) => {
          const d = spot[0] * f.n[0] + spot[1] * f.n[1] - f.d,
            t = d * Math.cos(w) - spot[2] * Math.sin(w);
          spot[2] = d * Math.sin(w) + spot[2] * Math.cos(w);
          spot[0] += f.n[0] * (t - d);
          spot[1] += f.n[1] * (t - d);
        },
        up = a3 * 1.36,
        out = up - a3 * 0.13,
        lift = KEEL * Math.sin(up);
      for (const g of PIECES) {
        const w: V3[] = g.q.map((q) => {
          spot[0] = q[0];
          spot[1] = q[1];
          spot[2] = 0;
          if (g.f1) about(F1, a1 * R);
          if (g.f2) about(F2, a2 * R);
          if (g.wing) {
            const d = spot[0] - KEEL,
              z = spot[2];
            spot[0] = KEEL + d * Math.cos(out) + z * Math.sin(out);
            spot[2] = -d * Math.sin(out) + z * Math.cos(out);
          }
          const x = spot[0] * Math.cos(up) - spot[2] * Math.sin(up),
            z = spot[0] * Math.sin(up) + spot[2] * Math.cos(up) - lift;
          return [0, 1, 2].map((i) => P.o[i] + k * (P.x[i] * x * g.s + P.y[i] * spot[1] + P.z[i] * z)) as V3;
        });
        let m = V.mul(V.norm(V.cross(V.sub(w[1], w[0]), V.sub(w[2], w[0]))), g.s);
        const front = V.dot(V.sub(EYE, w[0]), m) > 0;
        if (!front) m = V.mul(m, -1);
        // no lamp follows it over the hill, so it brings what makes its folds readable
        const own = 0.3 + 0.75 * Math.max(0, V.dot(m, KEY)),
          put = (i: number, j: number) => {
            const q = g.q[j],
              u = (q[0] * g.s) / W + 0.5,
              v = 0.5 - q[1] / H;
            corner(i, ...w[j], front ? paper * CW + 1 + u * (CW - 2) : 6 * CW + 20 + u * 100, front ? (paid ? CH : 0) + 1 + v * (CH - 2) : 400 + v * 100, ...m, gain, own);
          };
        put(0, 0);
        for (let j = 1; j + 1 < w.length; j++) {
          put(1, j);
          put(2, j + 1);
          tri(0, 1, 2);
        }
      }
    };

    // ---- the way over the counter, as a line with a length
    const len = [0];
    for (let i = 1; i < way.length; i++) len.push(len[i - 1] + V.len(V.sub(way[i], way[i - 1])));
    const END = len[way.length - 1],
      LONG = H * DESK,
      SLIT = len[1],
      MAT = SLIT - 0.012, // where its foot lies while it's worked on
      OUT = len[3] + 0.06,
      down = V.norm(V.sub(way[1], way[0])),
      desk: Pose = (() => {
        const y = V.mul(down, -1),
          x: V3 = [0, 1, 0];
        return { o: V.add(way[1], V.mul(y, LONG / 2 + 0.012)), x, y, z: V.cross(x, y) };
      })(),
      on = (u: number, v: number, off = 0): V3 => V.add(V.add(desk.o, V.mul(desk.y, v)), V.add([0, u, 0], V.mul(desk.z, off)));
    const along = (s: number) => {
      let i = 1;
      while (i < way.length - 1 && len[i] < s) i++;
      const k = (s - len[i - 1]) / (len[i] - len[i - 1]),
        d = V.norm(V.sub(way[i], way[i - 1])),
        // round the bends instead of over them
        e = V.norm(V.sub(way[Math.min(way.length - 1, i + 1)], way[Math.min(way.length - 2, i)])),
        f = V.norm(V.mix(d, e, ease(clamp((k - 0.5) * 2)) / 2));
      row.p = V.mix(way[i - 1], way[i], k);
      row.n = V.cross(f, [0, 1, 0]);
    };
    /** a sheet on that way with its foot at s. fresh: a new copy of a paid file starts inside the counter. */
    const through = (s: number, paper: number, paid: boolean, fresh: boolean, more: number) =>
      sheet(
        (b) => {
          const q = s - (1 - b) * LONG;
          along(q);
          row.on = !fresh || q > SLIT + 0.02;
        },
        [0, 1, 0],
        W * DESK,
        paper,
        paid,
        1,
        more,
      );

    // ---- from the chute into the air, and home over the valley. Where it is at which second after it lay down.
    const REST = 0.8,
      UP = 0.75,
      FOLD = 1.75,
      GO = REST + UP + FOLD,
      HOVER: V3 = [-2.05, 82.45, 1.24],
      fly: [number, V3][] = [
        [0, HOVER],
        [0.35, [-1.95, 82.42, 1.14]],
        [0.95, [-2.2, 82.75, 1.95]],
        [1.6, [-3.0, 83.9, 3.0]],
        [2.3, [-4.6, 85.3, 3.95]],
        [3.2, [-8.5, 87.6, 5.2]],
        [4.3, [-17, 92, 6.8]],
        [5.7, [-34, 101, 9.4]],
        [8, [-78, 124, 16]],
      ],
      OVER = fly[fly.length - 1][0];
    const flight = (t: number): V3 => {
      let i = 1;
      while (i < fly.length - 1 && fly[i][0] < t) i++;
      const slope = (j: number): V3 => {
          const p = fly[Math.max(0, j - 1)],
            q = fly[Math.min(fly.length - 1, j + 1)];
          return j ? V.mul(V.sub(q[1], p[1]), 1 / (q[0] - p[0])) : [0, 0, 0];
        },
        d = fly[i][0] - fly[i - 1][0],
        u = clamp((t - fly[i - 1][0]) / d),
        A = slope(i - 1),
        B = slope(i),
        u2 = u * u,
        u3 = u2 * u;
      return [0, 1, 2].map(
        (j) => fly[i - 1][1][j] * (2 * u3 - 3 * u2 + 1) + A[j] * d * (u3 - 2 * u2 + u) + fly[i][1][j] * (3 * u2 - 2 * u3) + B[j] * d * (u3 - u2),
      ) as V3;
    };
    const chute: Pose = (() => {
        const p = way[way.length - 1],
          y = V.norm(V.sub(way[way.length - 2], p)),
          x: V3 = [0, 1, 0];
        return { o: V.add(p, V.mul(y, LONG / 2)), x, y, z: V.cross(x, y) };
      })(),
      hover = facing(HOVER, V.sub(EYE, HOVER)),
      planes: { paper: number; t: number }[] = [];
    const plane = (g: { paper: number; t: number }, dt: number) => {
      const was = g.t;
      g.t += dt;
      const t = g.t - REST;
      if (t < 0) return through(END, g.paper, true, false, glowOut * 0.5);
      if (was < REST) c.sound.play("tube");
      const up = clamp(t / UP),
        P = turn(chute, hover, ease(up)),
        f = clamp((t - UP * 0.7) / FOLD);
      if (up < 1) {
        // off the chute first, then towards you
        P.o = V.add(V.mix(chute.o, HOVER, ease(up)), [0.12 * Math.sin(Math.PI * up), 0, 0.1 * Math.sin(Math.PI * up)]);
      } else P.o[2] += Math.sin((t - UP) * 2.4) * 0.012;
      const k = mix(DESK, 1.12, ease(up)),
        step = (from: number, to: number) => ease(clamp((f - from) / (to - from)));
      if (f <= 0) return loose(P, k, g.paper, true, 0.05 * Math.sin(Math.PI * up), 1, 0.35);
      for (const at of [0.02, 0.32, 0.64]) {
        const s = REST + UP * 0.7 + FOLD * at;
        if (was < s && g.t >= s) c.sound.play("tube");
      }
      const s = g.t - GO;
      if (s > 0) {
        const p = flight(s),
          q = flight(s + 0.06),
          v = V.sub(q, p),
          turned = V.sub(V.sub(flight(s + 0.3), q), V.mul(v, 4)),
          T = V.norm(V.mix([0, 0, 1], V.norm(V.len(v) > 1e-4 ? v : [0, 0, 1]), ease(clamp((s - 0.3) / 0.35)))),
          ref = V.norm(V.mix(hover.z, [0.5, 0, 0.85], ease(clamp((s - 0.35) / 0.6)))),
          side0 = V.norm(V.cross(T, ref)),
          // it leans into its turns
          lean = clamp(V.dot(turned, side0) * 1.5, -0.75, 0.75) * ease(clamp((s - 0.5) / 0.4)),
          z0 = V.cross(side0, T),
          z = V.add(V.mul(z0, Math.cos(lean)), V.mul(side0, Math.sin(lean)));
        P.o = p;
        P.y = T;
        P.z = z;
        P.x = V.cross(T, z);
        if (was - GO < 0.5 && s >= 0.5) c.sound.play("tube");
        // out over the valley there's nothing to measure it by: it gets smaller a little sooner than it would
        return folded(P, k * (1 - 0.55 * ease(clamp((s - 2.6) / 3.4))), g.paper, true, 1, 1, 1, 1);
      }
      folded(P, k, g.paper, true, step(0, 0.3), step(0.3, 0.62), step(0.62, 1), mix(1, 1.1, up));
    };

    // ---- the seller
    keeper.room = { x: [-0.05, 0.1], y: [-0.35, 0.35] };
    const grip: V3 = [0, 0, 0.105],
      home = stamp.home(),
      Zs = desk.z,
      held = (foot: V3): V3 => V.add(foot, V.mul(Zs, grip[2])),
      MARK = on(0, -0.16, 0.004),
      pat = (u: number, v: number): V3 => on(u, v, 0.022);
    keeper.habits([
      // smooths the mat, squares the ruler
      () => [
        { to: pat(-0.3, 0.02), side: "L", look: pat(-0.3, 0), hold: 0.1 },
        { to: pat(-0.44, -0.08), side: "L", look: pat(-0.44, -0.1), pace: 0.8, hold: 0.3 },
        { to: null, side: "L" },
      ],
      () => [{ to: null, side: "R", look: hung[4], hold: 1.8 }],
      // pushes a strand of hair back under the band
      () => [
        { to: () => V.add(keeper.mouth(), [-0.05, 0.12, 0.13]), side: "R", hold: 0.3, look: null },
        { to: null, side: "R" },
      ],
      () => [{ to: null, side: "L", look: hung[1], hold: 1.6 }],
    ]);

    // ---- what the view remembers between frames
    let phase: string | null = null, // null until the first look
      stamped: State["order"] = null, // the last order the stamp came down on
      working = false, // she's busy with a copy on the mat
      hold = 0, // how far the stamp is in her hand
      inHand = false,
      shut = 0, // the shutter: 0 open, 1 down
      fall = 0,
      glowOut = 0,
      waited: State["copy"] = null, // the copy as long as it wasn't out yet
      flown: State["copy"] = null,
      B = 0,
      dark = false,
      sparks = 0,
      letter = false, // the envelope is nearly there: the stamp is on its way down
      board = "",
      moving: V3 = desk.o; // the copy on its way to the counter
    const lead = PAPERS.map((_, i) => (i ? 0 : 1)),
      bright = lamps.map(() => 0);
    const seat = (o: V3) => stamp.set([0, 1, 0, ...V.mul(desk.y, -1), ...Zs], o);
    const back = () => {
      working = letter = false;
      keeper.reach(null, "L", 1.6);
      keeper.do([
        { to: held(home), side: "R", look: home, pace: 1.5, hold: 0.05, then: () => (inHand = false) },
        { to: null, side: "R", look: null },
      ]);
    };

    return {
      step(dt, t) {
        n = 0;
        const s = st(),
          pw = c.power();
        if (pw.on === dark) {
          dark = !pw.on;
          if (dark && pw.since < 1 && keeper.idle)
            keeper.do([
              { to: null, side: "L", look: bulbs[0], hold: 1 },
              { to: null, side: "L", look: flame, hold: 1.4 },
            ]);
        }
        B += ((pw.on || pw.since < 1.1 ? 0 : 1) - B) * Math.min(1, dt * 1.8);
        lit = pw.on ? 1 : 0;
        if (B > 0.05) c.sprites.put(flame, 0.36, WARM, 0.8 * B);
        if (!s) return;
        const calm = c.reduced,
          copy = s.copy;

        // ---- the six on the line
        PAPERS.forEach((_, i) => {
          lead[i] += ((s.paper === i ? 1 : 0) - lead[i]) * (calm ? 1 : Math.min(1, dt * 7));
          const k = lead[i],
            p = hung[i],
            sw = calm ? 0.01 : Math.sin(t * 0.9 + i * 1.9) * (0.012 + 0.03 * k) + Math.sin(t * 2.3 + i) * 0.006,
            z = 1 + 0.12 * k,
            fwd = 0.02 + 0.3 * k,
            roll = calm ? 0 : Math.sin(t * 0.7 + i * 2.3) * 0.02 * (1 - k);
          sheet(
            (b) => {
              row.p[0] = p[0] + 0.012 + fwd * Math.min(1, b * 3 + 0.25) + (sw + 0.03) * b * b * 1.6;
              row.p[1] = p[1] + roll * b;
              row.p[2] = p[2] + 0.02 * k - b * H * z;
              row.n[0] = 1;
              row.n[1] = 0;
              row.n[2] = (sw + 0.03) * b * 4;
              row.on = true;
            },
            [0, 1, 0],
            W * z,
            i,
            false,
            0.7 + 0.3 * k,
            0.05 + 0.2 * k,
          );
          for (const q of [-0.17, 0.17]) S.box([p[0] + 0.012 + fwd * 0.25, p[1] + q * z, p[2] + 0.02 * k], [0.026, 0.028, 0.1], RED, 0.25);
        });

        // ---- the price board
        if (s.price !== board) {
          if (board) c.sound.play("till");
          board = s.price;
        }
        const word = s.price.padStart(5),
          old = s.was.padStart(5),
          bw = (f1[1] - f0[1]) / 5,
          bh = f1[2] - f0[2];
        for (let i = 0; i < 5; i++) {
          const to = GLYPHS.indexOf(word[i]),
            from = GLYPHS.indexOf(old[i]),
            // each flap turns through two others on its way, a little after the one before it
            q = calm || to === from ? 3 : clamp(s.flip.p * 1.5 - i * 0.12) * 3,
            j = Math.min(2, Math.floor(q)),
            g = [from, (from + 4 + i) % 10, (to + 7) % 10, to],
            u = q - j,
            [g0, g1] = q >= 3 ? [to, to] : [g[j], g[j + 1]],
            mid: V3 = [f0[0], f0[1] + (i + 0.5) * bw, (f0[2] + f1[2]) / 2],
            hw = bw / 2 - 0.008,
            half = (k: number, top: boolean, w: number, gain: number) => {
              const U = (k % 8) * GW,
                Y = 2 * CH + 6 + (k >> 3) * GH + (top ? 0 : GH / 2),
                y: V3 = [Math.sin(w) * (bh / 4) * (top ? 1 : -1), 0, (Math.cos(w) * bh) / 4],
                o = V.add(mid, V.mul(y, top ? 1.02 : -1.02));
              o[0] += w ? 0.006 : 0;
              card(o, [0, hw, 0], y, U + 1, Y + 1, U + GW - 1, Y + GH / 2 - 1, gain, 0.42 * gain);
            };
          half(g1, true, 0, 1);
          half(g0, false, 0, 1);
          if (q < 3) {
            const w = u * Math.PI;
            if (u < 0.5) half(g0, true, w, 1 - u * 0.8);
            else half(g1, false, Math.PI - w, u);
          }
        }

        // ---- the order: what she does, and when
        const at = copy ? `${copy.id}${copy.at}` : "",
          first = phase === null,
          open = !!s.link?.open,
          goal = open || copy?.at === "slot" ? 0 : 1;
        if (first) shut = goal;
        if (copy?.at !== "out") waited = copy;
        // also when the page hid her while the copy went on without her
        if (working && copy?.at !== "mat") back();
        if (at !== phase) {
          phase = at;
          if (copy?.at === "mat" && !calm) {
            // a new order: her eyes go with the sheet, one hand gets ready to receive it
            inHand = letter = false;
            working = true;
            keeper.do([
              { to: null, side: "L", look: hung[copy.paper], hold: 0.12 },
              { to: pat(-0.13, 0.14), side: "L", look: () => moving, pace: 1.3, hold: 0.05, then: () => c.sound.play("plug") },
              { to: pat(-0.12, -0.02), side: "L", look: pat(0, 0), pace: 1.6, hold: 0.02 },
              { to: held(home), side: "R", look: home, pace: 1.9, then: () => (inHand = true) },
              { to: held(V.add(MARK, V.mul(Zs, 0.13))), side: "R", look: box, pace: 1.7, hold: 1.2 },
            ]);
          }
          // somebody who comes back later doesn't see an old sheet fly off
          if (first && !calm && copy?.at === "out" && copy.p >= 1) flown = copy;
        }
        if (s.event && s.event.p > 0.5 && !calm && inHand && !letter) {
          letter = true;
          keeper.do([{ to: held(MARK), side: "R", look: MARK, pace: 3, hold: 0.22 }]);
        }
        // the stamp stands on its pad, or is in her hand
        hold = clamp(hold + (inHand ? dt * 8 : -dt * 8));
        const foot = V.sub(keeper.hand("R"), V.mul(Zs, grip[2])),
          paid = !!s.order?.paid;
        // PAID is there from the moment the stamp touches the sheet, and at the latest when the sheet leaves the mat
        if (paid && s.order !== stamped && (first || calm || copy?.at !== "mat" || (inHand && V.len(V.sub(foot, MARK)) < 0.05))) {
          stamped = s.order;
          if (!first && copy && copy.at !== "out") {
            c.sound.play("breaker");
            sparks = 0.4;
          }
        }
        seat(inHand || hold > 0 ? V.mix(home, foot, inHand ? 1 : ease(hold)) : home);

        // ---- the copy
        if (copy && copy !== flown) {
          const p = copy.p;
          if (copy.at === "mat") {
            const from = hung[copy.paper],
              start = facing([from[0] + 0.2, from[1], from[2] - H / 2], [1, 0, 0]),
              u = calm ? 1 : clamp(p / 0.92),
              e = u * u * u * (u * (u * 6 - 15) + 10),
              P = turn(start, desk, ease(clamp((u - 0.35) / 0.65)));
            P.o = V.mix(start.o, desk.o, e);
            P.o[0] += Math.sin(Math.PI * e) * 0.62;
            P.o[2] += Math.sin(Math.PI * e) * 0.2;
            moving = P.o;
            if (p < 1 && u < 1) {
              loose(P, mix(1.12, DESK, e), copy.paper, false, 0.09 * Math.sin(Math.PI * u) * Math.cos(u * 5), 1.05, 0.55 * (1 - e * 0.6));
              if (!calm) c.sprites.put(P.o, 0.75, WARM, 0.16 * Math.sin(Math.PI * e));
            } else {
              // flat but for its foot corner, until the hand has been over it
              through(MAT, copy.paper, paid && s.order === stamped, false, 0.3);
            }
          } else if (copy.at === "slot") through(mix(MAT, OUT, calm ? 1 : ease(p)), copy.paper, paid, false, 0.25);
          else {
            // the one just sold comes from the mat, one for a new link from inside the counter
            through(mix(OUT, END, calm ? 1 : 1 - (1 - p) ** 2.2), copy.paper, true, copy !== waited, 0.3 + glowOut * 0.3);
            if (p >= 1 && !calm) {
              flown = copy;
              planes.push({ paper: copy.paper, t: 0 });
              c.sound.play("arrive");
            }
          }
          // while it's new or on its way the one in the chute has nothing to wait for
          if (copy.at !== "out") for (const g of planes) g.t = Math.max(g.t, REST);
        }
        for (let i = planes.length; i--; ) {
          plane(planes[i], dt);
          if (planes[i].t > GO + OVER) planes.splice(i, 1);
        }

        // ---- the payment box and its lamp, and the signed envelope
        const waiting = !!s.order && !s.order.paid,
          tone: V3 = paid ? [0.15, 1, 0.35] : [1, 0.62, 0.08],
          e = waiting ? (calm ? 3 : 2.4 + 1.6 * Math.sin(t * 11)) : paid ? 2.6 : 0.12;
        S.box([box[0], box[1], box[2] + 0.034], [0.05, 0.05, 0.04], tone, e);
        if (waiting || paid) c.sprites.put([box[0] + 0.03, box[1], box[2] + 0.035], 0.26, tone, 0.12 * e);
        const lies = on(-0.36, 0.12, 0.008);
        if (s.event || (paid && copy && copy.at !== "out")) {
          const p = calm || !s.event ? 1 : s.event.p,
            q = ease(p),
            from: V3 = [box[0] + 0.17, box[1], box[2] - 0.12],
            o = V.mix(from, lies, q),
            P = turn(facing(o, [1, -0.25, 0.1]), { ...desk, o }, ease(clamp((p - 0.45) / 0.55))),
            k = (mix(0.6, 1, clamp(p * 5)) + 0.75 * Math.sin(Math.PI * q)) * (copy?.at === "slot" ? 1 - ease(copy.p) : 1);
          P.o[2] += Math.sin(Math.PI * q) * 0.42;
          P.o[0] += Math.sin(Math.PI * q) * 0.6;
          card(P.o, V.mul(P.x, 0.135 * k), V.mul(P.y, 0.09 * k), 6 * CW + 1, 1, 6 * CW + 255, 169, 1.1, 0.5);
          if (p < 1) c.sprites.put([P.o[0] - 0.12, P.o[1], P.o[2]], 0.5, [1, 0.3, 0.16], 0.2 * Math.sin(Math.PI * p));
        }
        sparks = Math.max(0, sparks - dt);
        if (sparks > 0 && !calm)
          for (let i = 0; i < 9; i++) {
            const w = i * 0.698,
              r = 0.12 + (0.4 - sparks) * 0.9;
            c.sprites.put(V.add(MARK, V.add([0, Math.cos(w) * r, 0], V.add(V.mul(desk.y, Math.sin(w) * r * 0.7), V.mul(Zs, 0.05)))), 0.016, [1, 0.35, 0.2], sparks * 5, 2);
          }

        // ---- the mouth: twelve lamps, five seconds each, and the shutter
        const left = open ? Math.ceil(s.link!.left / 5) : 0;
        lamps.forEach((p, i) => {
          const goal = i < left ? 1 : 0;
          bright[i] += (goal - bright[i]) * (calm ? 1 : Math.min(1, dt * (goal ? 9 - i * 0.45 : 14)));
          const last = open && i === left - 1 && left < 3 && !calm ? 0.65 + 0.35 * Math.sin(t * 8) : 1,
            k = bright[i] * last,
            col: V3 = left < 3 && open ? [1, 0.34, 0.12] : WARM;
          S.box(p, [0.014, 0.036, 0.036], k > 0.03 ? col : [0.16, 0.15, 0.13], k * 5);
          if (k > 0.03) c.sprites.put([p[0] + 0.03, p[1], p[2]], 0.15, col, 0.7 * k);
        });
        glowOut += ((open ? 1 : 0) - glowOut) * (calm ? 1 : Math.min(1, dt * 6));
        if (goal) {
          // it drops, and bounces once
          if (shut < 1 || fall) {
            fall += dt * 26;
            shut += fall * dt;
            if (calm) [shut, fall] = [1, 0];
            if (shut >= 1) {
              if (fall > 2) c.sound.play("cut");
              shut = 1;
              fall = fall > 2 ? -fall * 0.28 : 0;
            }
          }
        } else {
          fall = 0;
          shut = calm ? 0 : Math.max(0, shut - dt * 6);
        }
        // it rolls up out of the way, so the lamps over it stay in sight
        const lid = 0.012 + 0.116 * shut,
          zl = mouth[2] + 0.062 - lid / 2;
        S.box([mouth[0] + 0.012, mouth[1], zl], [0.012, 0.53, lid], RED, 0.12);
        if (shut > 0.2) for (const q of [-0.18, -0.06, 0.06, 0.18]) S.box([mouth[0] + 0.02, mouth[1] + q, zl], [0.006, 0.05, lid * 0.55], [0.85, 0.8, 0.68], 0.12);
        if (glowOut > 0.02) S.box([mouth[0] - 0.006, mouth[1], mouth[2]], [0.004, 0.46, 0.09], WARM, 0.75 * glowOut);
      },
      light: (ch) =>
        ch === "B" ? B * (c.reduced ? 1 : 0.95 + 0.05 * Math.sin(performance.now() * 0.0083) * Math.sin(performance.now() * 0.0047)) : c.power().on ? 1 : 0,
      lamps: () => [
        [
          [-3.1, 82.1, 2.6],
          [1.7, 1.32, 0.88],
        ],
        [
          [-3.0, 80.2, 2.3],
          [0.9, 0.72, 0.5],
        ],
      ],
      hits: (): Hit[] => [
        { id: "buy", p: desk.o, r: 0.5 },
        { id: "currency", p: V.mix(f0, f1, 0.5), r: 0.6 },
        { id: "slot", p: [mouth[0] + 0.1, mouth[1], mouth[2] - 0.12], r: 0.42 },
        ...hung.map((p, i) => ({ id: `paper${i}`, p: [p[0], p[1], p[2] - H / 2] as V3, r: 0.36 })),
      ],
      tap(id) {
        const m = c.sim(),
          s = st();
        if (!m || !s) return;
        if (id.startsWith("paper")) for (let i = 0; i < PAPERS.length && s.paper !== +id[5]; i++) m.act("paper");
        else if (id === "slot") m.act(s.link && !s.link.open ? "renew" : "skip");
        else m.act(id);
      },
      draw(d) {
        if (!n) return;
        const p = d.use("sign"),
          k = view.tint;
        gl.uniform1i(p.u("tX"), 0);
        gl.uniform1i(p.u("tL"), 1);
        gl.uniform1f(p.u("uSelf"), 0);
        const col = V.mul(V.add(V.mul(k.A, lit * 0.62), V.mul(k.B, B * 0.24)), TOP);
        gl.uniform3fv(p.u("uLS"), [0.26, 0.3, 0.41, 0, 0, 0, ...col, 0, 0, 0]);
        c.g.bind(0, tex);
        c.g.bind(1, light);
        gl.bindVertexArray(vao);
        if (sent !== c.g.frameNo) {
          sent = c.g.frameNo;
          gl.bindBuffer(gl.ARRAY_BUFFER, buf);
          gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, n * 7);
        }
        gl.drawArrays(gl.TRIANGLES, 0, n);
      },
      dispose() {
        gl.deleteTexture(tex);
        gl.deleteTexture(light);
        gl.deleteBuffer(buf);
        gl.deleteVertexArray(vao);
      },
    };
  },
};

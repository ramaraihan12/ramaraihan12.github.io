import type { Ctx, Hit, PlaceView, ViewModule } from "@/world/view";
import { clamp, ease, mix, V, type V3 } from "@/world/math";
import type { Issue, Label, State } from "./sim";
/**
 * What you see is the sim's state and nothing else:
 *   the model is one glowing cube. It rides in once over the wire, drops into the machine, and stays there
 *   an issue is a slip from the keeper's hand: along the rails, past the cube, down one of four slides into its drawer
 *   offline = the plug is out of the gable and swings from the little pole. The cube still glows and the slips still land
 *   the 50 test issues = 50 thin tokens in two piles, the same as the maintainer or not
 */
const LABELS: Label[] = ["bug", "feature", "question", "docs"],
  C: V3[] = [
    [0.8, 0.09, 0.06],
    [0.9, 0.5, 0.06],
    [0.08, 0.28, 0.75],
    [0.1, 0.5, 0.16],
  ],
  PAPER: V3 = [0.88, 0.84, 0.72],
  INK: V3 = [0.1, 0.11, 0.13],
  AMBER: V3 = [1, 0.62, 0.2],
  NET: V3 = [0.25, 0.62, 1],
  GREEN: V3 = [0.12, 0.5, 0.2],
  RED: V3 = [0.72, 0.08, 0.06],
  N = 14,
  TOKEN = 0.0146,
  SHORT = 0.52;
export const view: ViewModule = {
  stop: {
    eye: [2.75, 49.15, 1.3],
    at: [-4.5, 49.52, 2.08],
    w: 6.75,
    h: 4.9,
    phone: { eye: [2.9, 49.2, 1.35], at: [-4.5, 49.5, 2.12], w: 6.5, h: 4.7 },
  },
  tint: { A: [1.75, 1.28, 0.8], B: [2.2, 1.35, 0.6] },
  create(c: Ctx): PlaceView {
    const a = c.anchors,
      S = c.boxes,
      st = () => c.sim()?.state as State | undefined,
      home = a.drawer as V3[],
      slides = a.slides as V3[][],
      rail = a.rail as V3[],
      core = a.core as V3,
      port = a.port as V3,
      socket = a.socket as V3,
      mast = a.mast as V3,
      pole = a.pole as V3,
      stacks = a.stacks as V3[],
      queue = a.queue as V3,
      keeper = c.person("keeper"),
      cat = c.person("cat"),
      drawers = LABELS.map((_, i) => c.part(`drawer${i}`)),
      open = [0, 0, 0, 0],
      glow = [0, 0, 0, 0];
    const seg = (p: V3, q: V3, r: number, col: V3, e = 0) => {
      const d = V.sub(q, p),
        x = V.norm(V.cross(Math.abs(d[2]) > Math.hypot(d[0], d[1]) * 3 ? [1, 0, 0] : [0, 0, 1], d));
      S.put(V.mul(x, r), V.mul(V.norm(V.cross(d, x)), r), V.mul(d, 1.03), V.mix(p, q, 0.5), col, e);
    };
    // ---- the wire: plugged in it is a shallow bow, unplugged it swings from the little pole
    const far = V.len(V.sub(mast, socket)) * 1.02,
      L = far / (N - 1),
      bow = (i: number): V3 => {
        const f = i / (N - 1),
          p = V.mix(mast, socket, f);
        p[2] -= 0.16 * 4 * f * (1 - f);
        return p;
      };
    let P = Array.from({ length: N }, (_, i) => bow(i)),
      O = P.map((p) => [...p] as V3),
      was = true,
      join = 1,
      pull = 1,
      popT = 0;
    const wire = (dt: number, on: boolean) => {
      if (on !== was) {
        was = on;
        c.sound.play(on ? "plug" : "cut");
        if (on) join = 0;
        else {
          popT = 0.5;
          pull = 0;
          P = Array.from({ length: N }, (_, i) => bow(i));
          O = P.map((p, i) => V.sub(p, V.mul([0.02, 0.012, 0.016], i / N)));
          // up at the plug, then over to the machine: still going
          keeper.do([
            { to: null, side: "R", look: socket, hold: 1.1 },
            { to: null, side: "R", look: core, hold: 1.4, then: () => keeper.nod() },
          ]);
          cat.glance(socket, 2.4);
        }
      }
      if (on) {
        join = Math.min(1, join + dt * 2);
        for (let i = 0; i < N; i++) P[i] = V.mix(P[i], bow(i), join >= 1 || c.reduced ? 1 : ease(join) * 0.35);
        return;
      }
      if (c.reduced) {
        for (let i = 0; i < N; i++) P[i] = [mast[0] + 0.05, mast[1], mast[2] - i * L * SHORT];
        return;
      }
      // let go, the wire springs back over the little pole: the plug comes along above the sign, then swings short and clear of it
      if (pull < 1) {
        pull = Math.min(1, pull + dt * 3.4);
        const e = ease(pull),
          end = V.mix(socket, V.add(mast, V.mul([0.12, Math.sign(socket[1] - mast[1]) * 0.6, -0.79], far * SHORT)), e);
        end[2] += 0.12 * 4 * e * (1 - e);
        O = P;
        P = P.map((_, k) => {
          const f = k / (N - 1),
            q = V.mix(mast, end, f);
          q[2] -= 0.12 * 4 * f * (1 - f);
          return q;
        });
        if (pull >= 1) O = P.map((q) => [...q] as V3);
        return;
      }
      const h = Math.min(dt, 0.033) / 3;
      for (let k = 0; k < 3; k++) {
        for (let i = 1; i < N; i++) {
          const v = V.mul(V.sub(P[i], O[i]), 0.9955);
          O[i] = [...P[i]];
          P[i] = V.add(P[i], v);
          P[i][2] -= 9.8 * h * h;
          // the half-open front and the little pole are in its way
          if (P[i][0] < mast[0] + 0.05) P[i][0] = mix(P[i][0], mast[0] + 0.05, 0.3);
        }
        for (let q = 0; q < 8; q++) {
          P[0] = [...mast];
          for (let i = 0; i < N - 1; i++) {
            const d = V.sub(P[i + 1], P[i]),
              l = V.len(d) || 1,
              m = V.mul(d, ((l - L * SHORT) / l) * 0.5);
            P[i] = V.add(P[i], m);
            P[i + 1] = V.sub(P[i + 1], m);
          }
        }
      }
    };
    /** the cube's ride: down the long wire, over the little pole, to the round window, and down behind the sign */
    const ride = (p: number): V3 => {
      if (p < 0.45) return V.mix(pole, mast, p / 0.45);
      if (p < 0.86) {
        const f = ((p - 0.45) / 0.41) * (N - 1),
          q = Math.min(N - 2, Math.floor(f));
        return V.mix(V.mix(P[q], P[q + 1], f - q), [port[0], port[1], port[2]], ease(clamp((p - 0.76) / 0.1)));
      }
      return V.mix([port[0] - 0.4, port[1], 1.86], core, ease((p - 0.86) / 0.14));
    };
    const along = (pts: V3[], t: number): V3 => {
      const f = clamp(t) * (pts.length - 1),
        q = Math.min(pts.length - 2, Math.floor(f));
      return V.mix(pts[q], pts[q + 1], f - q);
    };
    const slip = (p: V3, tilt: number, k: number, lean = 0) => {
      const cs = Math.cos(tilt),
        sn = Math.sin(tilt),
        w: V3 = [0, 0.17 * cs, 0.17 * sn],
        h: V3 = [lean * 0.12, -0.12 * sn, 0.12 * cs];
      S.put([0.008, 0, 0], w, h, p, PAPER, 0.3);
      S.put(
        [0.01, 0, 0],
        w,
        V.mul(h, 0.24),
        V.add(p, V.add(V.mul(h, 0.38), [0.002, 0, 0])),
        k < 0 ? [0.5, 0.48, 0.42] : C[k],
        k < 0 ? 0.1 : 0.7,
      );
      for (const z of [0.06, -0.16, -0.36])
        S.put(
          [0.01, 0, 0],
          V.mul(w, z < -0.3 ? 0.45 : 0.76),
          V.mul(h, 0.07),
          V.add(p, V.add(V.mul(h, z), [0.002, 0, 0])),
          INK,
          0,
        );
    };
    let think = 0,
      B = 0,
      turn = 0,
      wait = 0,
      tested = 0;
    const feed = a.feed as V3,
      PINCH: V3 = [0.05, 0.05, 0.06],
      // a step up to the chute, so nobody has to dive for it
      beside: V3 = [feed[0] + 0.33, feed[1] - 0.37, 0],
      GO = c.reduced ? 0 : 0.4;
    let testing = false,
      dark = false;
    const from = new Map<number, V3>(),
      landed = new Set<number>();
    /** the slips in the other hand, where the free one squares them */
    const pack = (z: number) => (): V3 => {
      const l = keeper.hand("L");
      return [l[0] + 0.05, l[1] + 0.06, l[2] + z];
    };
    keeper.habits([
      // squares the slips, pushes the loupe up
      () => [
        { to: pack(0.07), side: "R", hold: 0.15, look: pack(0.03) },
        { to: pack(0.12), side: "R", hold: 0.05 },
        { to: pack(0.07), side: "R", hold: 0.25 },
        { to: null, side: "R" },
      ],
      () => [
        { to: () => V.add(keeper.mouth(), [0.05, 0.02, 0.15]), side: "R", hold: 0.4 },
        { to: null, side: "R" },
      ],
    ]);
    return {
      step(dt, t) {
        const s = st(),
          on = s?.online !== false;
        wire(dt, on);
        const pw = c.power();
        // a power cut: up at the dead lamps, then over to the storm lamp as it comes on
        if (pw.on === dark) {
          dark = !pw.on;
          if (dark && pw.since < 1)
            keeper.do([
              { to: null, side: "R", look: V.add(core, [0.3, -0.3, 1.3]), hold: 1.1 },
              { to: null, side: "R", look: a.flame, hold: 1.6 },
            ]);
        }
        B += ((pw.on || pw.since < 1.2 ? 0 : 1) - B) * Math.min(1, dt * 1.8);
        // ---- the wire, its plug, and what travels on it
        for (let q = 0; q < 6; q++) {
          const w = (f: number): V3 => {
            const p = V.mix(pole, mast, f);
            p[2] -= 0.48 * f * (1 - f);
            return p;
          };
          seg(w(q / 6), w((q + 1) / 6), 0.032, [0.1, 0.34, 0.62], on ? 0.35 : 0.12);
        }
        for (let i = 0; i < N - 1; i++) seg(P[i], P[i + 1], 0.032, [0.1, 0.34, 0.62], on ? 0.35 : 0.12);
        const end = P[N - 1],
          dir = V.norm(V.sub(end, P[N - 2])),
          up = V.norm(V.cross(dir, [1, 0, 0]));
        const plug = (o: number, len: number, w: number, col: V3, e = 0) =>
          S.put(V.mul(V.cross(up, dir), w), V.mul(up, w), V.mul(dir, len), V.add(end, V.mul(dir, o)), col, e);
        plug(0.0, 0.17, 0.115, NET, on ? 0.7 : 0.25);
        plug(0.105, 0.05, 0.08, [0.8, 0.78, 0.7]);
        for (const q of [-0.018, 0.018])
          S.put(
            [0.012, 0, 0],
            V.mul(up, 0.01),
            V.mul(dir, 0.06),
            V.add(V.add(end, V.mul(dir, 0.155)), V.mul(up, q * 1.3)),
            [0.8, 0.6, 0.25],
            0.2,
          );
        const lit = on && c.light() > 0.5 ? 1 : 0;
        S.box(
          [socket[0] - 0.03, socket[1], socket[2] + 0.115],
          [0.05, 0.05, 0.05],
          lit ? NET : [0.05, 0.06, 0.08],
          lit ? 2.4 : 0,
        );
        // the round window: blue while there's a line out, dark without
        for (let i = 0; i < 3; i++)
          S.box(
            [port[0] - 0.012 + i * 0.001, port[1], port[2]],
            [0.006, 0.4 - i * 0.07, [0.2, 0.32, 0.385][i]],
            lit ? [0.12, 0.3, 0.52] : [0.012, 0.018, 0.03],
            lit * 0.9,
          );
        S.box([port[0], port[1], port[2]], [0.03, 0.022, 0.4], [0.85, 0.82, 0.72]);
        S.box([port[0], port[1], port[2]], [0.03, 0.4, 0.022], [0.85, 0.82, 0.72]);
        if (lit) {
          c.sprites.put([port[0] + 0.1, port[1], port[2]], 0.42, NET, 0.35);
          if (!c.reduced)
            for (let i = 0; i < 3; i++) {
              const p = along(P, (t * 0.35 + i / 3) % 1);
              S.box(p, [0.04, 0.04, 0.04], NET, 3);
              c.sprites.put(p, 0.11, NET, 0.7);
            }
        }
        popT = Math.max(0, popT - dt);
        if (popT > 0 && !c.reduced) {
          const q = 0.5 - popT;
          c.sprites.put(socket, 0.3, [0.7, 0.85, 1], popT * 3);
          for (let i = 0; i < 7; i++) {
            const w = i * 2.4;
            c.sprites.put(
              [
                socket[0] + q * (0.6 + (i % 3) * 0.3),
                socket[1] + Math.cos(w) * q * 0.7,
                socket[2] + Math.sin(w) * q * 0.6 - q * q * 5,
              ],
              0.012,
              [0.8, 0.9, 1],
              6 * popT,
              2,
            );
          }
        }
        if (!s) return;
        // ---- the model: one cube. Downloading it rides the wire; after that it lives in the machine
        const m = s.model.p,
          busy = s.issues.some((i) => i.at === "model") || s.test.running;
        think += ((busy ? 1 : 0) - think) * Math.min(1, dt * 9);
        turn += dt * (c.reduced ? 0 : m < 1 ? 1.4 : 0.35 + think * 7);
        const cp = ride(m),
          big = m < 0.86 ? 0.17 : 0.115,
          e = m < 1 ? 1.5 : 1.3 + think * 2.2;
        for (const [r, k] of [
          [turn, 1],
          [turn + 0.785, 0.96],
        ] as [number, number][]) {
          const cs = Math.cos(r) * big * k,
            sn = Math.sin(r) * big * k;
          if (m < 0.86) S.box(cp, [big * k, big * k, big * k], AMBER, e, r);
          else S.put([0.02, 0, 0], [0, cs, sn], [0, -sn, cs], V.add(cp, [k * 0.01, 0, 0]), AMBER, e);
        }
        if (m < 0.8) seg(cp, [cp[0], cp[1], cp[2] + 0.16], 0.012, [0.7, 0.68, 0.6]);
        c.sprites.put([cp[0] + 0.08, cp[1], cp[2]], (m < 0.86 ? 0.5 : 0.34) + think * 0.2, AMBER, 0.55 + think * 0.7);
        // little teeth round the window, turning while it thinks
        if (m >= 1)
          for (let q = 0; q < 10; q++) {
            const w = -turn * 0.5 + q * 0.6283,
              cs = Math.cos(w),
              sn = Math.sin(w);
            S.put(
              [0.012, 0, 0],
              [0, 0.03 * cs, 0.03 * sn],
              [0, -0.018 * sn, 0.018 * cs],
              [core[0] + 0.004, core[1] + 0.108 * cs, core[2] + 0.108 * sn],
              [0.75, 0.52, 0.2],
              0.25,
            );
          }
        // ---- slips
        const ids = new Set(s.issues.map((i) => i.id)),
          count = [0, 0, 0, 0];
        for (const id of from.keys()) if (!ids.has(id)) from.delete(id);
        for (const id of landed) if (!ids.has(id)) landed.delete(id);
        const want = [0, 0, 0, 0];
        let next: Issue | undefined;
        s.issues.forEach((i) => {
          const k = LABELS.indexOf(i.at as Label);
          if (i.at === "inbox") {
            if (!from.has(i.id)) {
              from.set(i.id, keeper.hand("R"));
              keeper.do([
                { to: feed, side: "R", pace: 1.7, hold: 0.2, look: feed, go: beside, then: () => c.sound.play("tube") },
                { to: null, side: "R", go: null },
              ]);
            }
            next ??= i;
            return slip(V.add(keeper.hand("R"), PINCH), 0.1, -1);
          }
          if (i.at === "model") {
            // on the rails, then held up against the window for a look
            // it leaves the fingers when they are at the chute, not before
            const f = clamp((i.p - GO) / (0.95 - GO));
            if (f <= 0) return slip(V.add(keeper.hand("R"), PINCH), 0.1, -1);
            const p0 = V.add(feed, PINCH),
              r0 = V.add(rail[0], [0.02, 0, 0.02]),
              r1 = V.add(rail[1], [0.02, 0, 0.02]);
            return slip(f < 0.35 ? V.mix(p0, r0, f / 0.35) : V.mix(r0, r1, ease((f - 0.35) / 0.65)), 0, -1);
          }
          if (k < 0) return;
          if (i.p < 1) {
            want[k] = 1;
            glow[k] = 1;
            const p = along(slides[k], ease(i.p) * 1.0),
              q = along(slides[k], Math.min(1, ease(i.p) + 0.05)),
              tl = Math.atan2(q[2] - p[2], q[1] - p[1] || 1e-4),
              drop = clamp((i.p - 0.86) / 0.14);
            const o = V.mix(p, [home[k][0] + 0.1, home[k][1], home[k][2] + 0.33], drop);
            return slip(o, i.p > 0.8 ? 0 : clamp(Math.abs(tl) > 1.57 ? tl - Math.sign(tl) * Math.PI : tl, -0.7, 0.7), k);
          }
          if (!landed.has(i.id)) {
            landed.add(i.id);
            c.sound.play("arrive");
            cat.glance(home[k], 1.2);
          }
          const q = count[k]++;
          slip(
            [home[k][0] - 0.05 - q * 0.07 + open[k] * 0.2, home[k][1] + (q % 2 ? 0.03 : -0.02), home[k][2] + 0.375],
            q % 2 ? -0.06 : 0.05,
            k,
            -0.25,
          );
        });
        // on a phone the names over the drawers are too small to read: plain paint there, and the pictures say it
        if (c.small)
          S.box(
            [home[1][0] - 0.012, (home[1][1] + home[2][1]) / 2, home[0][2] + 0.394],
            [0.012, 2.89, 0.078],
            [0.028, 0.212, 0.175],
          );
        // ---- the drawers come out to catch one, and stay a little open while there's something in them
        drawers.forEach((d, k) => {
          const goal = want[k] ? 1 : count[k] ? 0.62 : 0;
          open[k] += (goal - open[k]) * (c.reduced ? 1 : Math.min(1, dt * 11));
          glow[k] = Math.max(0, glow[k] - dt * 0.9);
          d.put([home[k][0] + open[k] * 0.2, home[k][1], home[k][2]]);
          if (glow[k] > 0.02)
            c.sprites.put([home[k][0] + 0.28, home[k][1], home[k][2] + 0.3], 0.5, V.mix(C[k], [1, 1, 1], 0.2), glow[k] * 0.55);
        });
        // ---- 50 tokens, two piles
        const heap = [0, 0],
          yaw = a.turn as number;
        if (s.test.done > tested && s.test.done % 6 === 1) c.sound.play("tube");
        tested = s.test.done;
        // the keeper follows the count, and nods at the end of it
        if (s.test.running !== testing) {
          testing = s.test.running;
          if (testing)
            keeper.do([{ to: null, side: "R", look: V.add(V.mix(stacks[0], stacks[1], 0.5), [0, 0, 0.4]), hold: 2.6 }]);
          else keeper.nod();
        }
        s.test.cases.forEach((x, i) => {
          if (!x.seen) return;
          const k = x.match ? 0 : 1,
            q = heap[k]++,
            b = stacks[k],
            top: V3 = [b[0], b[1] + Math.sin(i * 9.1) * 0.006, b[2] + (q + 0.5) * TOKEN],
            f = s.test.running && !c.reduced ? clamp((s.test.done - i) / 5) : 1;
          const col = V.mul(k ? RED : GREEN, i % 2 ? 1 : 0.72);
          if (f >= 1) return S.box(top, [0.11, 0.21, TOKEN - 0.004], col, 0.22, yaw);
          const o = V.mix([core[0] + 0.12, core[1] + 0.1, core[2]], top, ease(f));
          o[2] += 0.42 * 4 * f * (1 - f);
          o[0] += 0.3 * 4 * f * (1 - f);
          S.box(o, [0.11, 0.21, TOKEN], col, 0.6, yaw * f + (1 - f) * i);
        });
        // the next slips wait in the keeper's other hand
        wait = next ? 1 : Math.max(0, wait - dt);
        const l = keeper.hand("L");
        for (let q = 0; q < 3; q++)
          S.box([l[0] + 0.02, l[1] + 0.05 + q * 0.008, l[2] + 0.03 + q * 0.012], [0.1, 0.15, 0.006], PAPER, 0.12, 0.3 + q * 0.12);
        if (B > 0.05) c.sprites.put(a.flame, 0.34, [1, 0.62, 0.25], 0.8 * B);
        void queue;
      },
      light: (ch) =>
        ch === "B"
          ? B * (c.reduced ? 1 : 0.95 + 0.05 * Math.sin(performance.now() * 0.0083) * Math.sin(performance.now() * 0.0047))
          : c.power().on
            ? 1
            : 0,
      lamps: () => [
        [
          [-4.0, 49.3, 1.9],
          [1.5, 1.15, 0.75],
        ],
        [
          [-3.2, 48.0, 2.6],
          [0.9, 0.72, 0.5],
        ],
      ],
      hits(): Hit[] {
        const on = st()?.online !== false;
        return [
          { id: on ? "offline" : "online", line: P },
          { id: on ? "offline" : "online", p: on ? socket : P[N - 1], r: 0.3 },
          { id: "sort", p: [core[0], core[1], core[2]], r: 0.3 },
          { id: "test", p: V.add(V.mix(stacks[0], stacks[1], 0.5), [0, 0, 0.5]), r: 0.45 },
        ];
      },
      dispose() {},
    };
  },
};

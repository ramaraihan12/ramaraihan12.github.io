import { Loose, pose, type Pose } from "@/world/loose";
import type { Move } from "@/world/rig";
import { clamp, ease, mix, V, type V3 } from "@/world/math";
import type { Ctx, Hit, PlaceView, ViewModule } from "@/world/view";
import type { State } from "./sim";

/**
 * What you see is the sim's state and nothing else:
 *   a column of crates = one row of the answer, one crate for every Rp 370,000, growing with the row's p
 *   the paper on the rail = the SQL, red when it would delete something
 *   the steel shutter and its two lamps = the guardrails: half down while they read, up for a SELECT, slammed for anything else
 *   the lit room behind the shutter = the database, which nobody ever takes anything out of
 */
const WARM: V3 = [2.6, 1.75, 1.05],
  LANTERN: V3 = [2.6, 1.4, 0.55],
  STEEL: V3 = [0.12, 0.2, 0.28],
  CRATE = 0.17,
  WORTH = 370_000,
  OUT = Math.PI / 2; // facing the road from this side of it
export const view: ViewModule = {
  stop: {
    eye: [-2.6, 45.85, 2.25],
    at: [4.6, 45.56, 2.34],
    w: 8.6,
    h: 5.0,
    phone: { eye: [-2.75, 45.8, 2.15], at: [4.6, 45.5, 2.35], w: 8.6, h: 5.1 },
  },
  tint: { A: [...WARM], B: [1.5, 1.95, 2.1] },
  create(c: Ctx): PlaceView {
    const a = c.anchors,
      st = () => c.sim()?.state as State | undefined,
      loose = new Loose(c, "text-to-sql-chat", 9000),
      juru = c.person("juru"),
      mbak = c.person("mbakyu"),
      basket = c.part("basket"),
      cols = a.cols as V3[],
      pile = a.pile as V3[],
      rail = a.rail as V3[],
      pad = a.pad as V3,
      lens = a.lens as V3[],
      sa = a.shutter.a as V3,
      sb = a.shutter.b as V3,
      TOP = sb[2] - sa[2],
      mid = V.mix(sa, sb, 0.5),
      up = (p: V3, z: number): V3 => [p[0], p[1], p[2] + z];
    // the rail as a length, so a paper can be so many metres along it
    const len = [0];
    for (let i = 1; i < rail.length; i++) len.push(len[i - 1] + V.len(V.sub(rail[i], rail[i - 1])));
    const LONG = len[len.length - 1],
      GATE = len[3] - 0.03; // where the shutter would hit it
    const along = (s: number): { p: V3; yaw: number } => {
      let i = 1;
      while (i < len.length - 1 && len[i] < s) i++;
      const d = V.sub(rail[i], rail[i - 1]);
      return { p: V.mix(rail[i - 1], rail[i], clamp((s - len[i - 1]) / (len[i] - len[i - 1]))), yaw: Math.atan2(d[1], d[0]) };
    };

    // ---- the clerk and the customer

    const line = (i: number, x: number): V3 => V.add(pad, [0.05 - i * 0.045, 0.07 - x * 0.14, 0.03]),
      write = (n: number, pace: number): Move[] =>
        Array.from({ length: n }, (_, i): Move[] => [
          { to: line(i, 0), side: "R", look: pad, pace: pace * 1.4 },
          { to: line(i, 0.45), side: "R", pace },
          { to: up(line(i, 0.6), 0.012), side: "R", pace },
          { to: line(i, 1), side: "R", pace },
        ]).flat();
    juru.habits([
      () => [...write(2, 1), { to: null, side: "R" }],
      () => [
        { to: () => V.add(juru.mouth(), [-0.02, -0.03, -0.05]), side: "R", hold: 1.2, look: null },
        { to: null, side: "R" },
      ],
      () => [
        { to: V.add(pad, [0.02, 0.1, 0.02]), side: "L", look: pad, hold: 0.4 },
        { to: V.add(pad, [0.03, 0.06, 0.02]), side: "L", look: pad, hold: 0.3 },
        { to: null, side: "L" },
      ],
    ]);
    const chart = (): V3 => V.add(cols[2], [0, 0, 0.9]),
      point = (): V3 => V.add(mbak.mouth(), [-0.12, 0.52, -0.12]);
    mbak.habits([
      () => [
        { to: point, side: "L", look: chart, hold: 1.3 },
        { to: null, side: "L" },
      ],
      () => [
        // she lifts the basket a little to see what's in it
        { to: V.add(mbak.home(), [-0.3, 0.16, 1.0]), side: "R", look: () => mbak.hand("R"), hold: 1 },
        { to: null, side: "R" },
      ],
      () => [{ to: null, look: () => juru.mouth(), hold: 1.6 }],
    ]);

    let ask = -1,
      step = "",
      shut = 0,
      vel = 0,
      shake = 0,
      dust = 9,
      dark = 0,
      fell = -1;
    const start = st(),
      level = cols.map((_, i) => start?.rows[i]?.p ?? 0),
      land = new Float32Array(10);
    if (start?.ask.verdict === "blocked") shut = 1;
    return {
      step(dt, t) {
        const s = st(),
          S = c.boxes,
          pw = c.power(),
          still = c.reduced;
        loose.begin();
        dark += ((pw.on || pw.since < 1.6 ? 0 : 1) - dark) * Math.min(1, dt * 2);
        for (let i = 0; i < 3; i++) view.tint.A[i] = mix(WARM[i], LANTERN[i], dark);
        const L = lamp();
        loose.lamps = [
          [V.add(cols[1], [-1.15, 0, 1.75]), V.mul(view.tint.A, 0.62 * L)],
          [V.add(cols[7], [-1.2, 0, 1.6]), V.mul(view.tint.A, 0.62 * L)],
          [V.add(pad, [-0.75, 0.1, 1.1]), V.mul(view.tint.A, 0.8 * L)],
          [V.add(mid, [0.35, 0, 1.0]), V.mul(view.tint.B, 0.5 * room())],
        ];
        const h = mbak.hand("R");
        basket.put([h[0], h[1], h[2] - 0.02], 0.25 + 0.04 * Math.sin(t * 1.3), 0.03 * Math.sin(t * 1.7));
        if (!s) return;
        const { ask: k } = s,
          bad = k.kind === "delete",
          slip = k.slip;
        // ---- what has just happened
        if (k.id !== ask) {
          if (ask >= 0) {
            c.sound.play("plug");
            fell = -1;
            mbak.look(null);
            mbak.do([
              { to: up(pad, 0.2), side: "L", look: pad, pace: 2.4, hold: 0.15 },
              { to: null, side: "L", look: () => juru.mouth(), hold: 1 },
            ]);
          }
          ask = k.id;
        }
        const now = k.id + k.step;
        if (now !== step) {
          if (step) {
            if (k.step === "writing") juru.do([...write(3, 3.4), { to: up(rail[0], 0.14), side: "R", look: rail[0], pace: 2.2 }]);
            if (k.step === "checking") {
              c.sound.play("tube");
              juru.do([
                { to: V.add(rail[0], [0, 0.16, 0.12]), side: "R", look: mid, pace: 2.6, hold: 0.5 },
                { to: null, side: "R", look: mid, hold: 1 },
              ]);
            }
            if (k.step === "running") c.sound.play("arrive");
            if (k.step === "stopped") {
              shake = 1;
              dust = 0;
              fell = 0;
              c.sound.play("cut");
              const wince = (): V3 => V.add(juru.mouth(), [-0.03, -0.05, 0.16]);
              juru.do([
                { to: wince, side: "R", look: () => floorAt(), hold: 1.6, pace: 1.7 },
                { to: null, side: "R" },
              ]);
              mbak.do([
                { to: () => V.add(mbak.mouth(), [-0.05, 0.02, 0]), side: "L", look: mid, hold: 1.5, pace: 2 },
                { to: null, side: "L" },
              ]);
            }
            if (k.step === "answering") c.sound.play("till");
            if (k.step === "done") mbak.do([{ to: null, side: "L", look: chart, hold: 2.4 }]);
          }
          step = now;
        }

        // ---- the shutter: half down while they read, then up or down for good
        const want = k.step === "checking" ? 0.42 : k.step === "stopped" ? 1 : 0;
        if (still) shut = want;
        else if (want === 1) {
          vel += dt * 34;
          shut += vel * dt;
          if (shut > 1) {
            shut = 1;
            vel = vel > 1 ? -vel * 0.16 : 0;
          }
        } else {
          vel = 0;
          shut += (want - shut) * Math.min(1, dt * 7);
        }
        shake = Math.max(0, shake - dt * 2.2);
        const n = 15,
          sh = TOP / n,
          jar = still ? 0 : shake * shake * 0.03 * Math.sin(t * 90),
          wide = sb[1] - sa[1],
          foot = sb[2] - shut * TOP;
        // a rolling grille, so you can see that everything is still in there
        for (let i = 0; i <= n; i++) {
          const z = foot + (i + 0.5) * sh,
            j = jar * Math.sin(i * 0.5);
          if (z > sb[2] + 0.03) break;
          if (i) S.box([sa[0] + j, mid[1], z], [0.026, wide, 0.034], STEEL);
          else {
            S.box([sa[0] + jar, mid[1], z], [0.045, wide, 0.13], [0.72, 0.46, 0.06]);
            for (let k = 0; k < 6; k++) S.box([sa[0] - 0.024 + jar, mix(sa[1], sb[1], (k + 0.5) / 6), z], [0.006, 0.09, 0.13], [0.02, 0.02, 0.02]);
          }
          if (i) for (let k = 0; k < 7; k++) S.box([sa[0] + j, mix(sa[1], sb[1], (k + (i % 2 ? 0.5 : 0.05)) / 7) + 0.02, z - sh / 2], [0.014, 0.014, sh], [0.1, 0.16, 0.22]);
        }
        dust += dt;
        if (dust < 0.9 && !still)
          for (let i = 0; i < 12; i++) {
            const q = dust / 0.9,
              r = (i * 0.618) % 1;
            c.sprites.put([sa[0] - 0.05 - q * (0.2 + r * 0.35), mix(sa[1], sb[1], (i + 0.5) / 12), sa[2] + 0.05 + q * (0.1 + r * 0.25)], 0.1 + q * 0.2, [0.8, 0.72, 0.66], 0.5 * (1 - q), 1, i);
          }

        // ---- the two lamps over the door
        const reading = k.step === "checking",
          stop = k.step === "stopped",
          go = k.verdict === "pass" && (k.step === "running" || k.step === "answering");
        (
          [
            [stop ? 1 : 0, [1, 0.07, 0.03]],
            [go ? 1 : 0, [0.12, 1, 0.35]],
          ] as [number, V3][]
        ).forEach(([on, col], i) => {
          const wait = reading && (still || (t * 5 + i) % 2 < 1),
            lit = on * (i === 0 && !still && s.t - k.slip.since < 4 ? 0.65 + 0.35 * Math.sin(t * 14) : 1);
          for (const w of [
            [0.11, 0.07],
            [0.07, 0.11],
            [0.095, 0.095],
          ])
            S.box(lens[i], [0.03, w[0], w[1]], wait ? [1, 0.66, 0.15] : lit ? col : V.mul(col, 0.16), wait ? 4 : lit * 3.2 || 0.12);
          if (on) c.sprites.put(V.add(lens[i], [-0.06, 0, 0]), i ? 0.5 : 0.95, col, i ? 0.7 : lit);
          else if (wait) c.sprites.put(V.add(lens[i], [-0.05, 0, 0]), 0.3, [1, 0.66, 0.15], 0.5);
        });

        // ---- the paper
        const q = still ? 1 : slip.p,
          hand = (): V3 => V.add(mbak.hand("L"), [-0.02, 0.02, 0.12]),
          kind = bad ? "bad" : "paper",
          flat = (o: V3, lay = 1): Pose => pose(o, OUT, 1, 0, lay * -1.5);
        if (fell >= 0) fell += dt;
        if (stop) {
          // it hits the shutter, springs back and ends up on the ground
          const f = still ? 1 : clamp(Math.max(0, fell) / 0.75),
            A = up(along(GATE).p, 0.21),
            Z = a.floor as V3,
            p = V.mix(A, Z, f);
          p[2] = A[2] + (Z[2] - A[2]) * f * f + 0.35 * Math.sin(Math.PI * Math.min(1, f * 1.25)) * (1 - f);
          loose.put("bad", pose(p, OUT + (1 - f) * f * 5 + 0.35, 1, f * (1 - f) * 7, -1.52 * f), 1.2);
          loose.put("trolley", pose(along(GATE - 0.3 * ease(f)).p, along(GATE).yaw));
        } else if (slip.at === "counter") {
          const A = up(rail[rail.length - 1], 0.2);
          if (slip.from === "counter" || q >= 1) loose.put(kind, pose(hand(), OUT - 0.35, 1, 0.08, -0.25));
          else {
            // back along the rail, then into her hand
            const w = ease(q),
              s0 = LONG * (1 - clamp(w / 0.7)),
              r = along(s0);
            loose.put(kind, w < 0.7 ? pose(up(r.p, 0.21), OUT) : pose(V.add(V.mix(up(rail[0], 0.21), hand(), (w - 0.7) / 0.3), [0, 0, 0.12 * Math.sin((Math.PI * (w - 0.7)) / 0.3)]), OUT), 1.1);
            c.sprites.put(w < 0.7 ? up(r.p, 0.21) : A, 0.3, [1, 0.9, 0.7], w < 0.7 ? 0.25 : 0);
          }
          loose.put("trolley", pose(rail[0], along(0).yaw));
        } else if (slip.at === "writer") {
          const w = ease(q);
          loose.put(kind, w < 1 ? pose(V.add(V.mix(hand(), up(pad, 0.02), w), [0, 0, 0.1 * Math.sin(Math.PI * w)]), OUT, 1, 0, -1.5 * w) : flat(up(pad, 0.006)));
          loose.put("trolley", pose(rail[0], along(0).yaw));
        } else {
          const from = slip.at === "guardrails" ? 0 : GATE,
            to = slip.at === "guardrails" ? GATE : LONG,
            r = along(mix(from, to, slip.at === "guardrails" ? ease(q) : q * q));
          loose.put("trolley", pose(r.p, r.yaw));
          const w = slip.at === "guardrails" ? clamp(q / 0.25) : 1;
          loose.put(kind, w < 1 ? pose(V.mix(up(pad, 0.02), up(r.p, 0.21), ease(w)), OUT, 1, 0, -1.5 * (1 - w)) : pose(up(r.p, 0.21), OUT), 1.15);
          c.sprites.put(up(r.p, 0.2), 0.45, bad ? [1, 0.2, 0.1] : [1, 0.9, 0.7], bad ? 0.6 : 0.3);
        }
        loose.put("pen", pose(V.add(juru.hand("R"), [-0.02, 0.03, 0.01]), OUT));

        // ---- the chart: the crates stand in the store until a row comes back, then fly out and stack up
        let id = 0;
        for (let i = 0; i < 10; i++) {
          const goal = s.rows[i]?.p ?? 0;
          if (still) level[i] = goal;
          else level[i] = goal >= level[i] ? goal : Math.max(goal, level[i] - dt * 2.2);
          const total = REV[i] / WORTH,
            fly = 2.2, // crates in the air at once
            x = level[i] * (total + fly);
          let top = 0,
            settled = true;
          for (let j = 0; j < total; j++) {
            const part = Math.min(1, total - j);
            if (part < 0.12) {
              if (settled) top = j + part;
              break;
            }
            const u = clamp((x - j) / fly),
              home = up(cols[i], j * CRATE),
              store = pile[id++ % pile.length];
            let M: Pose;
            if (u >= 1) {
              M = pose(home, OUT + (((i * 7 + j * 5) % 5) - 2) * 0.012);
              top = j + part;
            } else {
              settled = false;
              if (u <= 0) M = pose(store, OUT);
              else {
                const p = V.mix(store, home, ease(u));
                p[2] += (0.75 + 0.5 * (1 - i / 9)) * Math.sin(Math.PI * u);
                p[0] -= 1.05 * Math.sin(Math.PI * u) ** 0.8;
                M = pose(p, OUT + Math.sin(Math.PI * u) * 0.7, 1, 0, Math.sin(Math.PI * u) * 0.35);
              }
            }
            if (part < 1) M[2] = V.mul(M[2], part);
            loose.put(`crate${i}`, M, u >= 1 ? 0.84 + 0.16 * Math.min(1, j / 4) : 1);
          }
          if (settled) {
            if (land[i] < 1) land[i] = Math.min(1, land[i] + (still ? 1 : dt * 4));
            const M = pose(up(cols[i], top * CRATE - 0.02), OUT);
            M[2] = [0, 0, Math.min(1, land[i] * 1.6) * (1 + 0.25 * Math.sin(Math.PI * land[i]) * (1 - land[i]))];
            if (land[i] > 0.02) loose.put(`heap${i}`, M, 1.1);
          } else land[i] = 0;
        }
      },
      light: (ch) => (ch === "A" ? lamp() : room()),
      lamps: () => [
        [V.add(cols[5], [-1.3, 0, 1.8]), V.mul(view.tint.A, 0.7 * lamp())],
        [V.add(pad, [-0.7, 0, 1.2]), V.mul(view.tint.A, 0.7 * lamp())],
      ],
      hits(): Hit[] {
        return [
          { id: "delete", p: V.add(mid, [0, 0, 0.1]), r: 0.75 },
          { id: "revenue", p: V.add(cols[1], [0, 0, 0.8]), r: 0.85 },
          { id: "revenue", p: V.add(cols[6], [0, 0, 0.35]), r: 0.9 },
          { id: "revenue", p: V.add(mbak.mouth(), [0, 0, -0.35]), r: 0.5 },
          { id: "revenue", p: pad, r: 0.3 },
        ];
      },
      draw: (d) => loose.draw(d),
      dispose: () => loose.dispose(),
    };
    function floorAt(): V3 {
      return a.floor;
    }
    function lamp() {
      return c.power().on ? 1 : 0.06 * dark;
    }
    /** the store room's tube: only light left on behind the shutter, and it flickers while something is being read */
    function room() {
      const s = st();
      return (c.power().on ? 1 : 0) * (s?.database.reading && !c.reduced ? 1.25 + 0.2 * Math.sin(s.t * 30) : 1);
    }
  },
};
/** heights while the old rows are being put away */
const REV = [4_446_000, 2_048_000, 1_802_000, 1_124_000, 1_074_000, 1_045_000, 848_000, 774_000, 728_000, 703_000];

import { Loose, pose, type Pose } from "@/world/loose";
import type { Move } from "@/world/rig";
import { clamp, ease, mix, V, type V3 } from "@/world/math";
import type { Ctx, Hit, PlaceView, ViewModule } from "@/world/view";
import type { State } from "./sim";

/**
 * What you see is the sim's state and nothing else:
 *   the two strips on the notice board = the plan; the green or red paddle on it = your answer
 *   the barred gates of the loft = the stop: they only drop when the plan is approved
 *   a pigeon in the air = one search, out to the web and home again; a paper on the string = a note
 *   the glowing empty frame on the string = the gap it found, which sends one more bird out
 */
const WARM: V3 = [2.5, 1.7, 1.02],
  LANTERN: V3 = [2.6, 1.35, 0.5],
  OUT = -Math.PI / 2,
  AWAY: V3 = [-25, 56.9, 18.5];
type Bird = { at: V3; from: V3; back: number; yaw: number; seen: "loft" | "air" | "away" | "table"; look: number; next: number };
export const view: ViewModule = {
  stop: {
    eye: [2.45, 54.9, 0.95],
    at: [-4.2, 57.62, 2.98],
    w: 8.0,
    h: 6.5,
    phone: { eye: [2.6, 54.9, 0.95], at: [-4.2, 57.6, 3.0], w: 8.0, h: 6.6 },
  },
  tint: { A: [...WARM], B: [2.6, 1.85, 1.0] },
  create(c: Ctx): PlaceView {
    const a = c.anchors,
      st = () => c.sim()?.state as State | undefined,
      loose = new Loose(c, "research-agent", 7000),
      pak = c.person("pakde"),
      holes = a.holes as V3[],
      perch = a.perch as V3[],
      plan = a.plan as V3[],
      ground = a.ground as V3[],
      [n0, n1] = a.string as [V3, V3],
      [c0, c1] = a.cord as [V3, V3],
      { yes, no, mark, roll, vane, bin, type, corner } = a as Record<string, V3>,
      keys = a.keys as V3[],
      add = V.add,
      DOOR = [1, 3, 5]; // which gate each of the three birds lives behind
    const bez = (p: V3, q: V3, r: V3, t: number): V3 => V.mix(V.mix(p, q, t), V.mix(q, r, t), t);

    // ---- the keeper
    let hen = false,
      pull = false,
      sheet = false,
      behind = false, // he is at his table
      tick = 0,
      corn = 0;
    // a table and two posts leave him little room: he walks where he's told to, and doesn't step anywhere by himself
    pak.room = { x: [-0.1, 0.1], y: [-0.2, 0.2] };
    const eye = (): V3 => loose.eye ?? [2.4, 55, 1],
      rest = (side: "L" | "R"): Move => ({ to: null, side }),
      stand = add(c1, [0, -0.34, -0.08]),
      sow = (): V3 => add(stand, [0.12, 0.12, -0.62]),
      note = (i: number): V3 => {
        const t = 0.08 + i * 0.21,
          p = V.mix(n0, n1, t);
        p[2] -= 0.05 * 4 * t * (1 - t);
        return p;
      },
      call = (): Move[] => [
        // a hen in the raised hand brings the others home: every keeper here does it this way
        { to: add(stand, [0.1, -0.42, 0.12]), side: "L", look: [-6, 56.3, 5.5], pace: 1.5, then: () => (hen = true) },
        { to: add(stand, [0.16, -0.34, 0.0]), side: "L", pace: 1.2 },
        { to: add(stand, [0.1, -0.44, 0.14]), side: "L", pace: 1.2 },
        { to: add(stand, [0.02, -0.4, -0.5]), side: "L", look: null, then: () => (hen = false) },
        rest("L"),
      ];
    /** a hand on its half of the keys: along the row, and a small tap */
    const typing = (i: number) => (): V3 =>
      add(keys[i], [0, 0.035 * Math.sin(tick * (1.5 + i * 0.4) + i), 0.02 + 0.016 * Math.sin(tick * 11 + i * Math.PI)]);
    const home = [
      () => [
        { to: add(plan[0], [0.12, 0.9, -0.24]), side: "L", look: plan[0], hold: 0.7 },
        { to: add(plan[1], [0.12, 0.9, -0.04]), side: "L", look: plan[1], hold: 0.6 },
        { to: null, side: "L", look: eye, hold: 1.4 },
      ],
      () => [
        { to: sow, side: "R", look: ground[0], then: () => (corn = 1) },
        { to: () => add(sow(), [0.05, 0.12, 0.05]), side: "R", pace: 2, then: () => (corn = 1) },
        { to: sow, side: "R", pace: 2, then: () => (corn = 1) },
        rest("R"),
      ],
      () => [
        { to: () => add(pak.mouth(), [-0.03, 0.02, 0.18]), side: "R", hold: 0.4 },
        rest("R"),
      ],
      () => [{ to: null, look: holes[2], hold: 1.8 }],
    ] as (() => Move[])[];
    pak.habits(home);
    /** to the table or back, round its end */
    const table = (yes: boolean): Move[] => {
      const was = behind;
      behind = yes;
      pak.habits(yes ? [() => [{ to: null, look: perch[1], hold: 1.8 }], () => [{ to: null, look: note(1), hold: 1.6 }]] : home);
      return was === yes ? [] : [{ go: corner, to: null, side: "R", look: yes ? note(0) : null }, { go: yes ? type : null, to: null, side: "R" }];
    };

    const birds: Bird[] = DOOR.map((i) => ({ at: holes[i], from: holes[i], back: 1, yaw: OUT, seen: "loft", look: 0, next: 0 }));
    let step = "",
      gate = 0,
      gv = 0,
      yesT = 0,
      noT = 0,
      dark = 0,
      B = 0.45,
      count = 0,
      fall = 1;

    const s0 = st(),
      swing = new Float32Array(6).fill(9);
    if (s0?.approvedAt != null) gate = yesT = 1;
    if (s0?.step === "rejected") noT = 1;

    /** a pigeon: its body's frame, how far the wings beat, where it looks */
    const draw = (k: number, M: Pose, fly: number, t: number, turn = 0, dip = 0) => {
      loose.put(`bird${k}`, M);
      const [X, Y, Z, o] = M,
        w = (x: number, y: number, z: number): V3 => add(o, add(V.mul(X, x), add(V.mul(Y, y), V.mul(Z, z)))),
        cs = Math.cos(turn),
        sn = Math.sin(turn);
      loose.put(`head${k}`, [V.add(V.mul(X, cs), V.mul(Y, sn)), V.add(V.mul(X, -sn), V.mul(Y, cs)), Z, w(0, 0.128 + dip * 0.03, 0.19 - dip * 0.03)]);
      if (fly > 0.02)
        for (const s of [1, -1]) {
          const b = 0.25 + Math.sin(t * 24 + k * 2) * 0.95 * fly,
            U: V3 = add(V.mul(X, s * Math.cos(b)), V.mul(Z, Math.sin(b)));
          loose.put(`wing${k}`, [U, Y, add(V.mul(X, -s * Math.sin(b)), V.mul(Z, Math.cos(b))), w(s * 0.045, 0.01, 0.145)]);
        }
      else loose.put(`fold${k}`, M);
    };

    return {
      step(dt, t) {
        const s = st(),
          S = c.boxes,
          pw = c.power(),
          still = c.reduced;
        loose.begin();
        tick = t;
        dark += ((pw.on || pw.since < 1.6 ? 0 : 1) - dark) * Math.min(1, dt * 2);
        for (let i = 0; i < 3; i++) view.tint.A[i] = mix(WARM[i], LANTERN[i], dark);
        const L = lamp();
        loose.lamps = [
          [add(plan[0], [0.75, 0, 0.7]), V.mul(view.tint.A, 0.85 * L)],
          [add(holes[2], [0.95, -0.2, 0.7]), V.mul(view.tint.A, 1.0 * L)],
          [add(holes[5], [0.95, 0, 0.7]), V.mul(view.tint.A, 1.0 * L)],
          [add(perch[1], [0.1, -0.1, 0.75]), V.mul(view.tint.B, 1.1 * glow())],
        ];
        // the string for the notes, and the vane in the wind
        c.ropes.line(
          Array.from({ length: 9 }, (_, i) => {
            const p = V.mix(n0, n1, i / 8);
            p[2] -= 0.05 * 4 * (i / 8) * (1 - i / 8);
            return p;
          }),
          0.004,
          0,
        );
        loose.put("vane", pose(vane, -1.9 + (still ? 0 : 0.35 * Math.sin(t * 0.4) + 0.12 * Math.sin(t * 1.3))));
        if (!s) return;
        const go = s.approvedAt !== null,
          no_ = s.step === "rejected",
          waiting = s.step === "waiting";
        // ---- what has just happened
        if (s.step + s.round !== step) {
          if (step) {
            if (s.step === "searching" && s.round === 1) {
              c.sound.play("plug");
              pak.do([
                { to: c1, side: "R", look: c0, pace: 2.2, then: () => (pull = true) },
                { to: add(c1, [0, 0, -0.26]), side: "R", look: holes[1], pace: 2, hold: 0.12, then: () => (pull = false) },
                { to: null, side: "R", look: [-6, 56.3, 6], hold: 0.2 },
                ...call(),
              ]);
            } else if (s.step === "searching") {
              c.sound.play("tube");
              pak.glance(holes[5], 1.6, true);
            }
            if (s.step === "looking for gaps") {
              hen = false;
              pak.do([
                // round to the back of his table, reading what hangs there, and a finger at the one that's missing
                ...table(true),
                { to: add(type, [0.42, 0.42, 1.36]), side: "R", look: () => note(2), hold: 0.7 },
                rest("R"),
              ]);
            }
            if (s.step === "writing") {
              c.sound.play("till");
              pak.do([...table(true), { go: type, to: typing(0), side: "L", look: roll }, { to: typing(1), side: "R", look: roll, hold: 1e6 }]);
            }
            if (s.step === "done") {
              c.sound.play("arrive");
              pak.do([
                { to: add(roll, [0, 0.06, 0.16]), side: "R", look: roll, then: () => (sheet = true) },
                rest("L"),
                { to: add(type, [0.36, 0.3, 1.09]), side: "R", look: eye, hold: 1e6 },
              ]);
            }
            if (no_) {
              c.sound.play("cut");
              fall = 0;
              pak.do([
                { to: add(plan[1], [0.14, 0.86, 0]), side: "L", look: plan[1], pace: 2.4 },
                { to: add(bin, [0.05, 0.2, 0.75]), side: "L", look: bin, pace: 1.6, hold: 0.3 },
                { to: null, side: "L", look: eye, hold: 1.6 },
              ]);
            }
            if (s.step === "planning") {
              c.sound.play("till");
              sheet = hen = false;
              pak.do([
                ...table(false),
                { go: null, to: add(plan[0], [0.12, 0.9, -0.24]), side: "L", look: plan[0], pace: 1.6, hold: 0.45 },
                { to: add(plan[1], [0.12, 0.9, -0.04]), side: "L", look: plan[1], pace: 1.8, hold: 0.45 },
                { to: null, side: "L", look: eye, hold: 1.5 },
                rest("R"),
              ]);
            }
          }
          step = s.step + s.round;
        }
        const want = no_ ? 0.14 : waiting ? 0.45 : s.step === "planning" ? 0.7 : 1;
        B += (want - B) * Math.min(1, dt * 4);

        // ---- the plan on the board, and the two paddles under it
        fall = Math.min(1, fall + dt / 0.75);
        const f = still ? 1 : fall;
        s.plan.forEach((line, i) => {
          const o = plan[i];
          if (no_ && f > 0.25) return;
          if (line.p <= 0 && !line.dur && !go && !waiting && !no_) return;
          const grow = still ? 1 : clamp(line.p * 5),
            M = pose(o, OUT, no_ ? 1 - f * 2 : 1, no_ ? f * 2 : 0);
          M[2] = V.mul(M[2], Math.max(0.05, grow));
          loose.put("strip", M);
          // the handwriting, as far as it has got
          for (let j = 0; j < 2; j++) {
            const len = [1.12, 0.74, 1.0, 0.9][(i * 2 + j) % 4],
              q = clamp(line.p * 2 - j);
            for (let k = 0; k < 7; k++) {
              const x0 = (k / 7) * len,
                w = (len / 7) * (0.62 + 0.3 * ((k * 5 + i * 3 + j) % 3 === 0 ? 0 : 1));
              if (q * len > x0 && !no_) S.box([o[0] + 0.008, o[1] - 0.6 + x0 + w / 2 - 0.01, o[2] + 0.06 - j * 0.12], [0.003, Math.min(w, q * len - x0), 0.036], [0.1, 0.035, 0.16]);
            }
          }
        });
        if (no_ && f > 0.2 && !still) {
          const u = clamp((f - 0.2) / 0.8),
            p = bez(V.mix(plan[0], plan[1], 0.5), add(bin, [0.35, -0.1, 1.75]), bin, u);
          loose.put("ball", pose(p, u * 7, 1, u * 9));
        }
        yesT = still ? +go : go ? Math.min(1, yesT + dt * 4.5) : Math.max(0, yesT - dt * 3);
        noT = still ? +no_ : no_ ? Math.min(1, noT + dt * 4.5) : Math.max(0, noT - dt * 3);
        const pulse = still ? 0.5 : 0.5 + 0.5 * Math.sin(t * 3.2);
        (
          [
            ["yes", yes, yesT, [0.25, 1, 0.5]],
            ["no", no, noT, [1, 0.25, 0.18]],
          ] as [string, V3, number, V3][]
        ).forEach(([n, o, u, col], i) => {
          const e = ease(u),
            size = mix(1, 1.45, e) * (1 + 0.35 * Math.sin(Math.PI * u) * (u < 1 ? 1 : 0)),
            sway = still ? 0 : 0.1 * Math.sin(t * 1.5 + i * 2) * (1 - e) + (waiting ? 0.05 * Math.sin(t * 6 + i) : 0),
            p = V.mix(add(o, [0, 0, -0.2]), mark, e);
          p[0] += 0.3 * Math.sin(Math.PI * e);
          loose.put(n, pose(p, OUT, size, sway + 0.1 * e), waiting || u > 0 ? 1.15 : 0.6);
          if (waiting) c.sprites.put(add(p, [0.06, 0, 0]), 0.5, col, 0.16 + 0.2 * pulse);
          else if (u > 0 && u < 1) c.sprites.put(p, 0.8, col, 0.7 * Math.sin(Math.PI * u));
        });

        // ---- the gates drop when it's a yes, and only then
        const target = go ? 1.62 : 0;
        if (still) gate = target;
        else if (go) {
          gv += dt * 26;
          gate += gv * dt;
          if (gate > target) {
            gate = target;
            gv = gv > 1.2 ? -gv * 0.28 : 0;
          }
        } else {
          gv = 0;
          gate += (0 - gate) * Math.min(1, dt * 6);
        }
        holes.forEach((o, i) => {
          const j = waiting && !still ? 0.02 * Math.max(0, Math.sin(t * 13 + i * 9)) * +(Math.sin(t * 0.9 + i * 1.7) > 0.8) : 0,
            g = clamp(gate - i * 0.07 * (1 - gate / 1.62), 0, 1.62) + j;
          loose.put("gate", pose(add(o, [-0.015, 0, 0.005]), OUT, 1, 0, -g), 1.1);
        });
        // the cord
        const knob = pull ? pak.hand("R") : add(c1, [0, still ? 0 : 0.012 * Math.sin(t * 1.4), 0]);
        c.ropes.line([c0, knob], 0.005, 0);
        loose.put("knob", pose(knob));

        // ---- the birds
        birds.forEach((b, i) => {
          const q = s.searches[i],
            home = add(holes[DOOR[i]], [-0.17, 0, 0]);
          b.next -= dt;
          if (b.next < 0) {
            b.look = (((s.t * 7.7 + i * 3.1) % 1) - 0.5) * 2.2;
            b.next = 0.35 + ((s.t * 3.3 + i) % 1) * (waiting ? 0.7 : 1.6);
          }
          if (!q) {
            // back to its own box after the job
            if (b.seen !== "loft") {
              b.seen = "loft";
              b.from = b.at;
              b.back = still ? 1 : 0;
            }
            b.back = Math.min(1, b.back + dt / 0.7);
            if (b.back < 1) {
              const p = bez(b.from, add(home, [1.3, 0, 0.3]), home, ease(b.back));
              flight(b, p, dt);
              draw(i, pose(b.at, b.yaw, 1, 0, 0.1), 1, t);
              return;
            }
            const eager = waiting && !still ? Math.max(0, Math.sin(t * 2.1 + i * 2)) : 0;
            b.at = add(home, [0.06 * eager, 0.03 * Math.sin(t * 0.7 + i), 0]);
            draw(i, pose(b.at, OUT + b.look * 0.25), 0, t, -b.look * 0.6, eager);
            return;
          }
          const p = still ? 1 : q.p,
            door = add(home, [0.35, 0, 0.02]);
          if (q.at === "desk") {
            b.at = door;
            b.yaw = OUT;
            draw(i, pose(door, OUT), 0, t, 0, 0);
          } else if (q.at === "web") {
            if (b.seen !== "air") c.sound.play("tube");
            b.seen = "air";
            if (p < 1) {
              flight(b, bez(door, [-1.7, 56.0 + i * 0.3, 4.9], AWAY, p ** 1.5), dt);
              draw(i, pose(b.at, b.yaw, 1, 0, 0.45), 1, t);
              if (p < 0.5) c.sprites.put(b.at, 0.7, [1, 0.85, 0.6], 0.25);
            } else {
              b.at = AWAY;
            }
          } else {
            const land = perch[i];
            if (p < 1) {
              const e = 1 - (1 - p) ** 1.7;
              flight(b, bez(AWAY, [-1.9, 56.6 + i * 0.35, 3.2], land, e), dt);
              draw(i, pose(b.at, b.yaw, 1, 0, 0.35 * e), 1, t);
              // the note it carries
              loose.put("note", pose(add(b.at, [0, 0, 0.02]), OUT, 0.6));
              c.sprites.put(b.at, 0.6, [1, 0.85, 0.6], 0.3 * e);
            } else {
              if (b.seen !== "table") c.sound.play("arrive");
              b.seen = "table";
              b.at = land;
              b.yaw = OUT + (i - 1) * 0.7;
              const peck = still ? 0 : Math.max(0, Math.sin(t * 5 + i * 2)) * +(Math.sin(t * 0.7 + i * 2.3) > 0.55);
              draw(i, pose(land, b.yaw + b.look * 0.2, 1, 0, -0.45 * peck), 0, t, b.look * 0.5, peck);
            }
          }
        });
        // two that have the evening off: one on the pavement, one up on the pole
        const peck = still ? 0 : Math.max(0, Math.sin(t * 6)) * +(Math.sin(t * 0.8) > -0.2),
          stroll = still ? 0 : 0.16 * Math.sin(t * 0.31);
        draw(1, pose(add(ground[0], [0, stroll, 0]), 0.9 + 0.5 * Math.sin(t * 0.23), 1, 0, -0.6 * peck), 0, t, 0.2, peck);
        draw(2, pose(ground[1], OUT - 0.5), 0, t, 0.6 * Math.sin(t * 0.5) * +(Math.sin(t * 0.9) > 0));
        if (hen) draw(2, pose(add(pak.hand("L"), [0.02, 0, 0]), OUT + 0.4, 1, 0, 0.25), still ? 0.4 : 1, t * 1.15);
        corn = Math.max(0, corn - dt * 1.5);
        if (corn > 0 && !still) {
          const h = pak.hand("R"),
            u = 1 - corn;
          for (let i = 0; i < 9; i++) {
            const r = (i * 0.618) % 1;
            S.box([h[0] + u * (0.1 + r * 0.25), h[1] + u * (0.1 + 0.5 * ((i * 0.37) % 1)), Math.max(0.14, h[2] - 0.05 - 2.6 * u * u)], [0.014, 0.014, 0.012], [0.95, 0.6, 0.1]);
          }
        }

        // ---- the notes, and the frame where one is missing
        if (s.notes.length > count) swing[s.notes.length - 1] = 0;
        count = s.notes.length;
        for (let i = 0; i < swing.length; i++) swing[i] += dt;
        // a note is counted when its bird turns for home; it hangs on the string once the bird is in
        const hung = s.notes.filter((_, i) => (s.searches[i]?.p ?? 1) >= 1 || s.searches[i]?.at !== "notebook").length;
        for (let i = 0; i < hung; i++) {
          const w = still ? 0 : Math.exp(-Math.max(0, swing[i] - 0.6)) * Math.sin(swing[i] * 9) * 0.5 + 0.03 * Math.sin(t * 1.6 + i);
          loose.put("note", pose(note(i), OUT + w * 0.5, 1.25, w), 1.1);
        }
        if (s.gap && hung < 3) {
          const w = still ? 0 : 0.12 * Math.sin(t * 5),
            b = still ? 1 : 0.6 + 0.4 * Math.sin(t * 9);
          loose.put("gap", pose(note(hung), OUT, 1.25, w), 1, b);
          c.sprites.put(add(note(hung), [0.05, 0, -0.15]), 0.75, [1, 0.4, 0.12], 0.6 * b);
        }

        // ---- the report comes out of the typewriter, and he holds it up when it's done
        if (s.report) {
          const p = still ? 1 : s.report.p,
            inHand = s.step === "done" && (sheet || still),
            h = pak.hand("R"),
            M = inHand ? pose(add(h, [0.03, 0, -0.03]), OUT + 0.35, 1.25, 0.05) : pose(add(roll, [0, 0, -0.02 + (still ? 0 : 0.004 * Math.sin(t * 60) * +(p < 1))]), OUT + 0.1, 1.05, 0, 0.1);
          if (!inHand) M[2] = V.mul(M[2], Math.max(0.12, p));
          loose.put("report", M, 1.2);
          const n = s.report.lines.length;
          for (let i = 0; i < n * 2 + 1; i++) {
            const y = 0.262 - i * 0.031,
              shown = inHand || p * 0.3 > 0.3 - y;
            if (!shown) continue;
            const w = i % 2 ? 0.1 : 0.16,
              o = add(M[3], add(V.mul(M[0], -0.08 + w / 2), add(V.mul(M[1], 0.004), V.mul(M[2], y))));
            S.put(V.mul(M[0], w), V.mul(M[1], 0.003), V.mul(M[2], 0.012), o, [0.12, 0.06, 0.2]);
            // each line ends in a numbered source: a small orange tab
            if (i % 2) S.put(V.mul(M[0], 0.022), V.mul(M[1], 0.004), V.mul(M[2], 0.02), add(o, V.mul(M[0], 0.08)), [1, 0.5, 0.12], 0.6);
          }
        }
        if (!still)
          for (let i = 0; i < 3; i++) {
            const w = (t * 0.3 + i / 3) % 1;
            c.sprites.put(add(a.cup, [0, Math.sin(w * 5 + i) * 0.015, w * 0.24]), 0.05 + w * 0.08, [0.9, 0.8, 0.7], 0.2 * Math.sin(Math.PI * w) * (0.2 + glow()), 1, i);
          }
      },
      light: (ch) => (ch === "A" ? lamp() : glow()),
      lamps: () => [
        [add(holes[3], [0.9, 0, 0.8]), V.mul(view.tint.A, 0.7 * lamp())],
        [add(perch[0], [0.1, 0, 0.8]), V.mul(view.tint.B, 0.8 * glow())],
      ],
      hits(): Hit[] {
        const s = st(),
          free = s && (s.step === "waiting" || s.step === "done" || s.step === "rejected"),
          o: Hit[] = [];
        if (s?.step === "waiting")
          o.push(
            { id: "approve", p: add(yes, [0, 0, -0.2]), r: 0.28 },
            { id: "reject", p: add(no, [0, 0, -0.2]), r: 0.28 },
            { id: "approve", p: holes[1], r: 0.5 },
            { id: "approve", p: holes[4], r: 0.75 },
            { id: "approve", p: c1, r: 0.2 },
          );
        if (free) o.push({ id: "ask", p: V.mix(plan[0], plan[1], 0.5), r: 0.6 }, { id: "ask", p: add(pak.mouth(), [0, 0, -0.35]), r: 0.4 });
        return o;
      },
      draw: (d) => loose.draw(d),
      dispose: () => loose.dispose(),
    };
    function flight(b: Bird, p: V3, dt: number) {
      const v = V.sub(p, b.at);
      if (V.len(v) > 1e-4 && dt) {
        const y = Math.atan2(-v[0], v[1]);
        b.yaw += Math.atan2(Math.sin(y - b.yaw), Math.cos(y - b.yaw)) * Math.min(1, dt * 14);
      }
      b.at = p;
    }
    function lamp() {
      return c.power().on ? 1 : 0.07 * dark;
    }
    function glow() {
      return c.power().on ? B : 0.3 * B * dark;
    }
  },
};

import type { Ctx, Hit, PlaceView, ViewModule } from "@/world/view";
import { Batch } from "@/world/gfx";
import { clamp, mix, V, type V3 } from "@/world/math";
import { paintSign, signFont } from "@/world/sign";
import { paint } from "@/places/paint";
import { Crowd, Stage } from "@/world/stage";
import type { State } from "./sim";
/**
 * What you see is the sim's state and nothing else:
 *   a pull request is a handcart that wants to go down the lane
 *   the fifty bulbs are the fifty questions. Green is a right answer, red is one that was right before this change
 *   the arm over the lane hangs halfway while the questions run, goes up when the answers hold, and drops when they don't
 *   the small signal has both checks: the unit tests stay green on the bad day, the answers don't
 */
type UD = [number, number];
type Man = {
  pr: number;
  slot: number;
  u: number;
  d: number;
  yaw: number;
  phase: number;
  path: UD[];
  pace: number;
  goal: string;
  jolt: number;
};
const GREEN: V3 = [0.16, 1, 0.34],
  RED: V3 = [1, 0.035, 0.03],
  AMBER: V3 = [1, 0.55, 0.08],
  WHITE: V3 = [1, 0.95, 0.8],
  OFF: V3 = [0.09, 0.085, 0.07];
const STOP: UD = [6.4, 2.42],
  UP = 1.38,
  HALF = 0.52,
  REACH = 1.31;

/** the front of a lamp: a shallow dome, one unit wide */
const discGeo = (): [number[], number[]] => {
  const p: number[] = [],
    n: number[] = [],
    q = (i: number, k: number) => {
      const t = (i / 14) * 6.28318;
      p.push(Math.cos(t) * k, Math.sin(t) * k, k < 1 ? 1 : 0);
      n.push(Math.cos(t) * k * 0.7, Math.sin(t) * k * 0.7, k < 1 ? 1 : 0.5);
    };
  for (let i = 0; i < 14; i++)
    for (const [a, k] of [
      [i, 0],
      [i, 0.62],
      [i + 1, 0.62],
      [i, 0.62],
      [i, 1],
      [i + 1, 1],
      [i, 0.62],
      [i + 1, 1],
      [i + 1, 0.62],
    ])
      q(a, k);
  return [p, n];
};

export const view: ViewModule = {
  stop: {
    eye: [2.75, 32.9, 1.35],
    at: [-4.5, 33.3, 2.85],
    w: 9.4,
    h: 6.2,
    phone: { eye: [3.1, 33.6, 1.35], at: [-4.5, 33.95, 2.95], w: 7.4, h: 6.2 },
  },
  tint: { A: [1.6, 1.22, 0.78], B: [2.4, 0.22, 0.12] },
  create(c: Ctx): PlaceView {
    const a = c.anchors,
      st = () => c.sim()?.state as State | undefined,
      side = c.plot.side,
      X = (u: number, d: number, z: number): V3 => [side * (4.7 - d), c.plot.y + u, z],
      lamps: [V3, V3][] = [
        [X(6.4, 1.9, 2.7), [1.1, 0.85, 0.55]],
        [X(3.12, 0.3, 2.3), [0.9, 0.7, 0.45]],
        [X(6.6, -2.9, 2.7), [1.2, 0.9, 0.55]],
        [X(5.8, -5.7, 2.7), [1.2, 0.9, 0.55]],
      ],
      stage = new Stage(c, c.small ? 300 : 340, lamps, 0.75),
      at = stage.at,
      round = new Batch(c.g, discGeo(), 56),
      crowd = (stage.extra.push(() => round.draw()), new Crowd(c, a.people, stage, 2)),
      carts = [c.part("cart0"), c.part("cart1")];
    const sign = c.board(a.sign, 1);
    {
      const [p, q, , r] = a.sign as V3[];
      sign.paint(
        paintSign(
          {
            title: "evalgate",
            line: "blocks a change when the answers get worse",
            bg: paint.evalgate.ground,
            ink: paint.evalgate.ink,
            edge: paint.evalgate.accent,
          },
          V.len(V.sub(q, p)) / V.len(V.sub(r, p)),
          c.small ? 1024 : 1536,
        ),
      );
    }
    // ---- the notice board
    const note = c.board(a.board, 1),
      nx = document.createElement("canvas").getContext("2d")!,
      NW = c.small ? 512 : 800;
    nx.canvas.width = NW;
    nx.canvas.height = Math.round(NW * 0.638);
    nx.scale(NW / 800, NW / 800);
    let noted = "";
    const paintNote = (s: State, chars: number) => {
      const x = nx,
        bad = s.gate === "shut",
        done = s.pr.step === "done",
        f = (w: number, z: number) => (x.font = `${w} ${z}px ${signFont()}`);
      x.fillStyle = "#f4efdf";
      x.fillRect(0, 0, 800, 511);
      x.fillStyle = done ? (bad ? "#a01a12" : "#1b6b3f") : "#3a3730";
      x.fillRect(0, 0, 800, 92);
      x.fillStyle = "#fffaf0";
      f(900, 50);
      x.fillText(done ? (bad ? "STOPPED" : "LET THROUGH") : "PULL REQUEST", 32, 64);
      x.fillStyle = "#1f1e1a";
      f(800, 47);
      let l = "",
        y = 160;
      for (const w of s.pr.title.split(" ")) {
        if (l && x.measureText(`${l} ${w}`).width > 730) {
          x.fillText(l, 32, y);
          y += 54;
          l = w;
        } else l = l ? `${l} ${w}` : w;
      }
      x.fillText(l, 32, y);
      x.fillStyle = "#cfc7b0";
      x.fillRect(32, 300, 736, 4);
      const text = s.comment?.text.slice(0, chars) ?? "";
      x.fillStyle = bad ? "#a01a12" : "#1b5b38";
      f(900, 58);
      text.split(", ").forEach((k, i) => x.fillText(k + (i === 0 && text.includes(",") ? "," : ""), 32, 378 + i * 76, 736));
      note.paint(x.canvas);
    };
    // ---- the arm
    const [pu, pd, pz] = a.pivot as V3,
      ARM = 2.46;
    let ang = UP,
      // the lever is geared to the arm: it goes along without the bounce
      lever = UP,
      pull = 0,
      spin = 0,
      slam = 9,
      gate = "",
      alarm = 0,
      on = 1,
      prId = -1,
      turnNo = 0,
      worse = 0;
    // ---- the man at the lever, and the cat. He holds it with the hand on the hut's side and waves people on with the other
    const guard = c.person("guard"),
      [lu, ld, lz] = a.lever as V3,
      knob = (): V3 => {
        const q = mix(0.05, -0.5, clamp(lever / UP));
        return at(lu, ld + Math.sin(q) * 0.56, lz + Math.cos(q) * 0.56);
      },
      road = at(8.5, 2.6, 1.3),
      palm = at(3.46, 0.36, 1.52),
      inThere = at(3.7, 0.16, 1.34),
      /** the second hand goes on top of the first: further down the lever is below his reach */
      over = (): V3 => V.add(knob(), stage.dir(0.045, 0, 0.055)),
      /** his shirt pocket */
      pocket = at(3.19, 0.17, 1.4);
    let men: Man[] = [];
    const front = (): V3 => {
      const m = men[men.length - 1];
      return m ? at(m.u, m.d, 1.5) : road;
    };
    guard.room = { x: [-0.06, 0.12], y: [-0.12, 0.12] };
    guard.reach(knob, "L");
    guard.habits([
      () => [
        // low, with the lit side of the sleeve up: a forearm raised to the brow is baked nearly black
        { to: pocket, side: "R", look: road, hold: 0.3 },
        { to: V.add(pocket, stage.dir(0.02, 0.05, -0.02)), side: "R", look: road, hold: 0.05, pace: 1.6 },
        { to: pocket, side: "R", look: road, hold: 1.1, pace: 1.6 },
        { to: null, side: "R" },
      ],
      () => [
        { to: palm, side: "R", look: at(6, 1, 3.6), hold: 0.2 },
        { to: V.add(palm, stage.dir(0.12, 0.02, 0.02)), side: "R", look: at(6, 1, 3.6), hold: 0.1 },
        { to: palm, side: "R", look: road, hold: 0.7 },
        { to: null, side: "R" },
      ],
      () => [
        { to: over, side: "R", look: knob, hold: 2.2 },
        { to: null, side: "R" },
      ],
      () => [{ to: null, side: "R", look: at(7.45, 1.2, 0.3), hold: 1.8 }],
    ]);
    const turn = (from: number, to: number, q: number) => from + (((((to - from) % 6.28318) + 9.42478) % 6.28318) - 3.14159) * q;
    const walk = (m: Man, dt: number, t: number) => {
      let stride = 0,
        want = m.goal === "gate" ? Math.PI : m.yaw;
      if (m.path.length) {
        const [tu, td] = m.path[0],
          du = tu - m.u,
          dd = td - m.d,
          l = Math.hypot(du, dd),
          step = m.pace * dt;
        want = Math.atan2(-du, dd);
        if (l <= step) {
          [m.u, m.d] = [tu, td];
          m.path.shift();
        } else {
          m.u += (du / l) * step;
          m.d += (dd / l) * step;
        }
        m.phase += dt * m.pace * 3.3;
        stride = 0.44;
      }
      m.yaw = turn(m.yaw, want, Math.min(1, dt * 5));
      m.jolt *= Math.exp(-dt * 3.2);
      const k = 1 - m.jolt * 0.24,
        s = Math.sin(m.yaw),
        q = Math.cos(m.yaw),
        floor = (d: number) => clamp((1.42 - d) / 0.3) * 0.1,
        back = m.jolt * 0.3,
        u = m.u + s * back,
        d = m.d - q * back;
      crowd.put(m.slot, {
        body: "stand",
        head: m.slot ? "short" : "bun",
        shirt: m.slot ? SHIRT[1] : SHIRT[0],
        legs: LEGS,
        veil: LEGS,
        at: [u, d, floor(m.d) + (stride ? Math.abs(Math.sin(m.phase)) * 0.02 : 0)],
        yaw: m.yaw,
        phase: m.phase,
        stride,
        look: stride ? 0 : 0.5 * Math.sin(t * 0.7) ** 3 + (gate === "shut" ? 0.4 : 0),
        nod: stride ? -0.06 : 0.16,
        left: -0.42,
        right: -0.42,
        breath: c.reduced ? 0 : 0.5 - 0.5 * Math.cos(t * 1.6),
        lean: c.reduced ? 0 : 0.03 * Math.sin(t * 0.6),
        bow: (stride ? 0.13 : 0.03) - m.jolt * 0.14,
        calm: !stride && m.jolt < 0.01,
      });
      const cu = u - s * REACH * k,
        cd = d + q * REACH * k,
        part = carts[m.slot];
      part.hidden = false;
      part.put(at(cu, cd, floor(cd) + Math.sin(m.jolt * 9) * m.jolt * 0.05), m.yaw, 0);
    };
    const SHIRT: V3[] = [
        [0.62, 0.3, 0.05],
        [0.1, 0.32, 0.3],
      ],
      LEGS: V3 = [0.05, 0.055, 0.08];
    const follow = (s: State) => {
      const pr = s.pr;
      if (pr.id !== prId) {
        const first = prId < 0;
        prId = pr.id;
        if (first && pr.at === "through") return;
        for (const m of men)
          if (m.goal === "gate") {
            // turned away: back down the street
            m.goal = "home";
            m.pace = 3;
            m.path = [
              [4.4, 3.05],
              [-3.5, 3.1],
            ];
          }
        const slot = turnNo++ % 2,
          old = men.find((m) => m.slot === slot);
        if (old) men = men.filter((m) => m !== old);
        men.push({
          pr: pr.id,
          slot,
          u: c.reduced ? STOP[0] : 11,
          d: c.reduced ? STOP[1] : 2.9,
          yaw: c.reduced ? Math.PI : Math.PI / 2,
          phase: 0,
          pace: 4,
          goal: "gate",
          jolt: 0,
          path: c.reduced ? [] : [[7.6, 2.85], STOP],
        });
      }
      const m = men.find((x) => x.pr === pr.id);
      if (m && pr.at === "through" && m.goal === "gate" && ang > 0.95) {
        m.goal = "in";
        m.pace = 2.9;
        m.path = [
          [6.35, -6.3],
          [5.6, -7.3],
          [2.6, -7.4],
        ];
      }
      if (c.reduced) men.forEach((x) => x.goal !== "gate" && (x.path = []));
      men = men.filter((x) => {
        const keep = x.goal === "gate" || x.path.length > 0;
        if (!keep) crowd.put(x.slot, null);
        return keep;
      });
      carts.forEach((k, i) => (k.hidden = !men.some((x) => x.slot === i)));
    };
    carts.forEach((k) => (k.hidden = true));
    const S = stage.boxes,
      E = stage.dir(1, 0, 0),
      Z: V3 = [0, 0, 1],
      disc = (p: V3, r: number, col: V3, e: number) => round.put(V.mul(E, r), [0, 0, r], stage.dir(0, r * 0.45, 0), p, col, e);
    return {
      step(dt, t) {
        const s = st(),
          p = c.power();
        stage.begin();
        round.reset();
        const lv = p.on ? (c.reduced || p.since > 0.9 || p.since < 0 ? 1 : Math.sin(p.since * 38) > 0 ? 0.75 : 0.1) : 0;
        on += (lv - on) * Math.min(1, dt * 26);
        sign.self = 0.07 + 0.84 * on;
        note.self = 0.14 + 0.76 * on;
        if (!s) return;
        follow(s);
        // ---- the arm. It falls like the weight it is, and is drawn up by the counterweight
        if (s.gate !== gate) {
          const before = gate;
          gate = s.gate;
          if (before) {
            if (gate === "waiting") {
              guard.do([
                { to: palm, side: "R", look: front, pace: 1.3, hold: 1.4 },
                { to: null, side: "R", look: at(6, 1.2, 3.6), hold: 1.8 },
              ]);
              worse = 0;
            } else if (gate === "shut") {
              slam = 9;
              guard.do([
                { to: palm, side: "R", look: front, pace: 1.7, hold: 2.6 },
                { to: null, side: "R", look: front, hold: 1.2 },
              ]);
            } else {
              c.sound.play("arrive");
              guard.do([
                { to: palm, side: "R", look: front, pace: 1.4, hold: 0.1 },
                { to: inThere, side: "R", look: front, pace: 1.1, hold: 0.5 },
                { to: palm, side: "R", look: front, pace: 1.1, hold: 0.05 },
                { to: inThere, side: "R", look: front, pace: 1.1, hold: 0.5 },
                { to: null, side: "R" },
              ]);
            }
          }
        }
        slam += dt;
        if (c.reduced) ang = gate === "open" ? UP : gate === "shut" ? 0 : HALF;
        else if (gate === "shut") {
          spin -= 17 * dt;
          ang += spin * dt;
          if (ang < 0) {
            ang = 0;
            if (spin < -1.5) {
              c.sound.play("cut");
              slam = 0;
              men.forEach((m) => m.goal === "gate" && (m.jolt = Math.max(m.jolt, 1)));
            }
            spin = Math.abs(spin) > 0.6 ? -spin * 0.36 : 0;
          }
        } else {
          const goal = gate === "open" ? UP : HALF + 0.02 * Math.sin(t * 2.2);
          spin += ((goal - ang) * 46 - spin * 8.5) * dt;
          ang += spin * dt;
        }
        if (c.reduced) lever = ang;
        else {
          pull += ((ang - lever) * 64 - pull * 16) * dt;
          lever += pull * dt;
        }
        const beat = c.reduced ? 1 : 0.5 + 0.5 * Math.sin(t * 9),
          loud = gate === "shut" ? (slam < 5 ? 0.55 + 0.45 * beat : 0.6) : 0;
        alarm += (loud - alarm) * Math.min(1, dt * 12);
        stage.k = on;
        stage.rest = [alarm * 0.75, alarm * 0.05, alarm * 0.03];
        const dirA: V3 = V.add(V.mul(E, Math.cos(ang)), [0, 0, Math.sin(ang)]),
          up: V3 = V.add(V.mul(E, -Math.sin(ang)), [0, 0, Math.cos(ang)]),
          o = at(pu, pd, pz),
          n = stage.dir(0, 1, 0);
        for (let i = -1; i < 8; i++) {
          const l = ARM / 8,
            q = i < 0 ? -0.24 : (i + 0.5) * l;
          S.put(
            V.mul(dirA, i < 0 ? 0.34 : l),
            V.mul(up, i < 0 ? 0.24 : 0.115),
            V.mul(n, i < 0 ? 0.16 : 0.05),
            V.add(o, V.mul(dirA, q)),
            i < 0 ? [0.05, 0.05, 0.05] : i % 2 ? [0.86, 0.84, 0.78] : [0.72, 0.03, 0.025],
            0.12 + (i % 2 ? 0 : alarm * 0.8),
          );
        }
        // three lamps ride on it
        for (const q of [0.36, 0.68, 1]) {
          const b = V.add(o, V.add(V.mul(dirA, ARM * q - 0.05), V.mul(up, 0.09)));
          S.box(b, [0.07, 0.07, 0.07], alarm > 0.05 ? RED : [0.3, 0.02, 0.02], 0.2 + alarm * 7);
          if (alarm > 0.05) c.sprites.put(V.add(b, V.mul(n, 0.05)), 0.4, [1, 0.08, 0.04], alarm * 0.9);
        }
        if (slam < 0.4 && !c.reduced)
          // splinters of rain off the arm when it lands
          for (let i = 0; i < 14; i++) {
            const q = i / 14,
              b = V.add(o, V.mul(E, q * ARM));
            S.box(
              V.add(b, [side * -0.2 * slam * (i % 3), 0, 0.05 + slam * (1.6 + (i % 4) * 0.5) - slam * slam * 7]),
              [0.012, 0.012, 0.03],
              [0.8, 0.85, 0.9],
              0.5,
            );
          }
        // the lever follows the arm
        const kn = knob(),
          ft = at(lu, ld, lz),
          w = V.sub(kn, ft);
        S.put([0.035, 0, 0], V.mul(V.norm(V.cross(w, [1, 0, 0])), 0.035), w, V.add(ft, V.mul(w, 0.5)), [0.3, 0.32, 0.33]);
        S.box(kn, [0.075, 0.075, 0.075], [0.72, 0.03, 0.025], 0.1);
        men.forEach((m) => walk(m, dt, t));
        // ---- fifty questions
        const B = a.bulbs as {
            u: number;
            z: number;
            du: number;
            dz: number;
            d: number;
          },
          // no street power, no board. Only the red lamps on the arm have a battery
          pw = on,
          dead = (k: V3): V3 => V.mix(OFF, k, 0.12 + 0.88 * pw),
          told = s.compare !== null;
        if (told && s.compare!.worse && !worse) {
          worse = s.t;
          c.sound.play("breaker");
        }
        s.cases.forEach((k, i) => {
          const o2 = at(B.u + (i % 10) * B.du, B.d, B.z - Math.floor(i / 10) * B.dz),
            fresh = k.base !== null && !told && i > s.head.asked - 4,
            lost = told && k.base && !k.head,
            won = told && !k.base && k.head,
            // they go one after another, not all at once
            q = lost && !c.reduced ? s.t - worse - ((i * 7) % 11) * 0.055 : 9,
            right = lost ? q < 0 : told ? k.head : k.base;
          let col = OFF,
            e = 0.12;
          if (fresh) [col, e] = [WHITE, 5 * pw];
          else if (right) [col, e] = [GREEN, (won ? 3.4 : 2.3) * pw];
          else if (lost) [col, e] = [RED, (q < 0.25 ? 7 : 0.95) * pw];
          disc(o2, 0.075, dead(col), e);
          if (right || fresh || lost)
            c.sprites.put(V.add(o2, stage.dir(0, 0.03, 0)), q < 0.25 ? 0.42 : fresh ? 0.3 : 0.17, col, (q < 0.25 ? 1 : 0.5) * pw);
          if (lost && q > 0 && q < 0.7 && on > 0.5)
            for (let j = 0; j < 2; j++) {
              const h = ((i * 13 + j * 29) % 17) / 17;
              S.box(
                V.add(o2, stage.dir((h - 0.5) * 0.7 * q, 0.1 + q * 0.4, 0.5 * q - 3.4 * q * q)),
                [0.016, 0.016, 0.022],
                AMBER,
                6 * (1 - q),
              );
            }
        });
        const C = a.count as {
            u: number;
            d: number;
            before: number;
            after: number;
          },
          two = (v: number) => String(v).padStart(2, "0"),
          less = told && s.head.right < s.base.right;
        stage.digits(two(s.base.right), at(C.u, C.d, C.before), E, Z, 0.3, dead(WHITE), 2 * pw, 0.16, 0.34);
        stage.digits(
          two(s.head.right),
          at(C.u, C.d, C.after),
          E,
          Z,
          0.3,
          dead(less ? RED : GREEN),
          2.6 * pw * (less && slam < 5 ? 0.6 + 0.8 * beat : 1),
          0.16,
          0.34,
        );
        // ---- the two checks
        const [ua, an] = a.signal as V3[],
          run = c.reduced ? 1 : Math.sin(t * 8) > 0 ? 1 : 0.15,
          unit = s.pr.unitTests === "green",
          col = gate === "shut" ? RED : gate === "open" ? GREEN : AMBER;
        disc(at(...ua), 0.16, dead(unit ? GREEN : AMBER), (unit ? 2.6 : 2.4 * run) * pw + 0.02);
        disc(at(...an), 0.16, dead(col), (gate === "waiting" ? 2.4 * run : gate === "shut" ? 1.7 : 2.6) * pw + 0.02);
        c.sprites.put(at(ua[0], ua[1] + 0.1, ua[2]), 0.4, unit ? GREEN : AMBER, (unit ? 0.45 : 0.4 * run) * pw);
        c.sprites.put(
          at(an[0], an[1] + 0.1, an[2]),
          gate === "shut" ? 0.75 : 0.4,
          col,
          (gate === "waiting" ? 0.4 * run : 0.6) * pw,
        );
        const chars = Math.round((s.comment?.text.length ?? 0) * (c.reduced ? 1 : (s.comment?.p ?? 0))),
          key = `${s.pr.id}${s.pr.step === "done"}${gate}${Math.floor(chars / 2)}`;
        if (key !== noted) {
          noted = key;
          paintNote(s, chars);
        }
        // rain off both roofs
        if (!c.reduced)
          for (let i = 0; i < (c.small ? 12 : 26); i++) {
            const f = (t * (1 + ((i * 0.37) % 0.5)) + i * 0.29) % 1,
              hut = i % 3 > 0,
              u = hut ? ((i * 0.618) % 1) * 4 : 4 + ((i * 0.618) % 1) * 4.6;
            c.boxes.box(
              at(u, hut ? 1.05 : 1.66, mix(hut ? 2.46 : 5.5, 0.1, f * f)),
              [0.005, 0.005, 0.05 + f * 0.1],
              [0.6, 0.7, 0.72],
              0.05,
            );
          }
      },
      light: (ch) => (ch === "B" ? alarm * mix(0.6, 1, on) : on),
      lamps: () => [
        [at(6.35, 2.2, 2.7), V.add(V.mul([1.1, 0.85, 0.5], on), [alarm * 1.6, 0, 0])],
        [at(2.8, 1.1, 2.3), V.mul([0.9, 0.7, 0.42], on)],
      ],
      hits(): Hit[] {
        const busy = st()?.pr.step !== "done",
          m = at(pu + 1.4, pd, 1.3);
        return busy
          ? []
          : [
              { id: "drop", p: m, r: 0.7 },
              { id: "drop", p: at(6, 1.2, 3.6), r: 0.6 },
              { id: "harmless", p: at(lu, ld, 1.1), r: 0.45 },
              { id: "harmless", p: at(1.35, 0.1, 1.6), r: 0.5 },
            ];
      },
      draw: (d) => stage.draw(d),
      dispose() {
        crowd.dispose();
        stage.dispose();
        round.free();
        sign.free();
        note.free();
      },
    };
  },
};

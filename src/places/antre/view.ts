import type { Ctx, Hit, PlaceView, ViewModule } from "@/world/view";
import { clamp, ease, mix, V, type V3 } from "@/world/math";
import { paintSign, signFont } from "@/world/sign";
import { paint } from "@/places/paint";
import type { Person, State } from "./sim";
import { Crowd, grip, Stage, type Pose } from "@/world/stage";
/**
 * What you see is the sim's state and nothing else:
 *   everyone in the room holds the slip with their number, gold for a paid booking
 *   each counter has its own colour. While both are calling, a string of light runs from each bell to the one ticket it has locked
 *   the board over a counter shows the number it is serving, and the TV shows both and reads the call out
 */
type UD = [number, number];
type Actor = {
  id: number;
  slot: number;
  u: number;
  d: number;
  yaw: number;
  phase: number;
  /** 0 seated, 1 on their feet */
  up: number;
  goal: string;
  path: UD[];
  out: boolean;
  look: number;
  nod: number;
  left: number;
  right: number;
  /** what they are doing with their hands while they wait, and until when */
  job: "rest" | "check" | "fan" | "chat";
  until: number;
  /** the slip on its way from the machine or the booking rail into the hand */
  slip: number;
  from: "machine" | "rail" | null;
  gold: boolean;
  text: string;
  tag: 0 | 1 | 2;
  hand: V3;
};
const TAG: V3[] = [
  [0.9, 0.9, 0.84],
  [1, 0.55, 0.06],
  [0.1, 0.72, 0.95],
];
const GOLD: V3 = [1, 0.62, 0.1],
  PAPER: V3 = [0.84, 0.84, 0.76],
  INK: V3 = [0.02, 0.05, 0.05];
const HEADS = ["short", "hijab", "grey", "bun", "peci"];
const SHIRTS: V3[] = [
  [0.55, 0.2, 0.05],
  [0.09, 0.22, 0.42],
  [0.62, 0.6, 0.5],
  [0.5, 0.07, 0.09],
  [0.1, 0.3, 0.2],
  [0.68, 0.42, 0.1],
  [0.3, 0.16, 0.36],
  [0.2, 0.36, 0.44],
];
const LEGS: V3[] = [
  [0.03, 0.035, 0.05],
  [0.08, 0.06, 0.045],
  [0.05, 0.08, 0.14],
];
const VEILS: V3[] = [
  [0.62, 0.55, 0.42],
  [0.42, 0.13, 0.17],
  [0.12, 0.3, 0.38],
];
const SLOTS = 13,
  SPEED = 2.5;

export const view: ViewModule = {
  stop: {
    eye: [-2.75, 10.5, 1.28],
    at: [4.4, 11.66, 1.95],
    w: 8.0,
    h: 5.0,
    phone: { eye: [-3.1, 10.7, 1.3], at: [4.4, 11.45, 2.15], w: 7.5, h: 5.2 },
  },
  tint: { A: [1.5, 1.6, 1.42], B: [1.25, 1.55, 1.9] },
  create(c: Ctx): PlaceView {
    const a = c.anchors,
      st = () => c.sim()?.state as State | undefined,
      FL: number = a.floor;
    const side = c.plot.side,
      X = (u: number, d: number, z: number): V3 => [side * (4.7 - d), c.plot.y + u, z];
    const stage = new Stage(
        c,
        c.small ? 420 : 520,
        [
          [X(2.4, -1.0, 2.75), [1.15, 1.22, 1.12]],
          [X(6.0, -1.0, 2.75), [1.15, 1.22, 1.12]],
          [X(4.2, 0.6, 2.3), [0.7, 0.75, 0.7]],
          [X(1.75, -2.4, 2.7), [0, 0, 0]],
        ],
        0.42,
      ),
      crowd = new Crowd(c, a.crowd, stage, SLOTS);
    // ---- the lit sign and the TV
    const sign = c.board(a.sign, 1);
    {
      const [p, q, , r] = a.sign as V3[];
      sign.paint(
        paintSign(
          {
            title: "antre",
            line: "queue and booking for clinics",
            bg: paint.antre.ground,
            ink: paint.antre.ink,
            edge: paint.antre.accent,
          },
          V.len(V.sub(q, p)) / V.len(V.sub(r, p)),
          c.small ? 768 : 1280,
        ),
      );
    }
    const tv = c.board(a.tv, 1.5),
      cx = document.createElement("canvas");
    cx.width = 768;
    cx.height = 438;
    let shown = "";
    const paintTv = (s: State) => {
      const x = cx.getContext("2d")!,
        f = (w: number, z: number) => (x.font = `${w} ${z}px ${signFont()}`),
        now = s.tv.speaking;
      x.fillStyle = "#04121c";
      x.fillRect(0, 0, 768, 438);
      x.textBaseline = "alphabetic";
      x.fillStyle = "#8fe3d2";
      f(800, 25);
      x.textAlign = "left";
      x.fillText("KLINIK SENYUM", 20, 36);
      s.counters.forEach((k, i) => {
        const l = 18 + i * 256,
          hot = now?.counter === k.id,
          col = i ? "#35c3e6" : "#ffb01f";
        x.fillStyle = hot ? col : "#0d2633";
        x.fillRect(l, 52, 244, 292);
        x.fillStyle = hot ? "#04121c" : col;
        f(900, 44);
        x.fillText(`Loket ${k.id}`, l + 18, 106);
        x.fillStyle = hot ? "#04121c" : "#ffffff";
        f(900, 92);
        x.fillText(k.calling ? "..." : (k.ticket ?? "–"), l + 14, 232, 218);
      });
      x.fillStyle = "#0d2633";
      x.fillRect(530, 52, 220, 292);
      s.tv.calls.slice(0, 5).forEach((k, i) => {
        x.fillStyle = i ? "#d8e6e4" : "#8fe3d2";
        f(900, 38);
        x.fillText(k.ticket, 546, 98 + i * 56);
        x.fillStyle = k.counter === 1 ? "#ffb01f" : "#35c3e6";
        x.fillText(String(k.counter), 712, 98 + i * 56);
      });
      x.fillStyle = now ? "#f3f7ee" : "#0a1c27";
      x.fillRect(0, 358, 768, 80);
      if (now) {
        x.fillStyle = "#04121c";
        f(800, 33);
        x.textAlign = "center";
        x.fillText(now.say, 384, 410, 740);
      }
      tv.paint(cx);
    };
    // ---- the people
    const actors: Actor[] = [],
      seat = (i: number): UD => a.seats[i],
      desk = (n: 1 | 2) =>
        a.desk[n - 1] as {
          u: number;
          d: number;
          bell: V3;
          led: V3;
          face: number;
        },
      seen = new Set<number>();
    let first = true,
      B = 0,
      calls = 0,
      rung = 0,
      gust = 0,
      signLv = 1;
    // ---- the two behind the counters
    const clerks = ([1, 2] as const).map((n) => {
      const p = c.person(`clerk${n}`),
        q = desk(n),
        f = q.face,
        near = n === 1 ? ("L" as const) : ("R" as const),
        // x: from the clerk toward the patient, d: along the desk toward the street
        on = (x: number, d: number, z = 0): V3 => stage.at(q.bell[0] - f * x, d, q.bell[2] + z),
        keys = on(-0.12, -1.3, 0.01),
        pens = on(0.06, -1.12, 0.15),
        form = on(-0.1, -1.0, 0.0);
      p.habits([
        () => [
          {
            to: keys,
            side: near,
            look: V.add(keys, [0, 0, 0.25]),
            hold: 0.25,
          },
          ...[0.03, -0.03, 0.02, -0.04].map((x) => ({
            to: V.add(keys, [0, x, x > 0 ? 0.02 : 0]),
            side: near,
            hold: 0.06,
            pace: 1.6,
          })),
          { to: null, side: near },
        ],
        () => [
          { to: pens, side: near, look: pens, hold: 0.2 },
          { to: form, side: near, look: form, hold: 0.2 },
          ...[0.05, -0.02, 0.06, 0.0].map((x) => ({
            to: V.add(form, [x * 0.6, x, 0.01]),
            side: near,
            look: form,
            hold: 0.02,
            pace: 1.5,
          })),
          { to: pens, side: near, hold: 0.1 },
          { to: null, side: near, look: null },
        ],
        () => [{ to: null, hold: 1.6, look: stage.at(3.2 + n, -2.3, FL + 1.1) }],
      ]);
      return {
        p,
        bell: V.add(stage.at(...q.bell), [0, 0, 0.05]),
        was: false,
        ticket: null as string | null,
      };
    });
    const free = () => {
      for (let i = 0; i < SLOTS; i++) if (!actors.some((k) => k.slot === i)) return i;
      return -1;
    };
    const spotOf = (p: Person): UD | null =>
      p.at === "counter-1"
        ? [desk(1).u, desk(1).d]
        : p.at === "counter-2"
          ? [desk(2).u, desk(2).d]
          : p.at === "chairs" && p.seat !== null
            ? seat(p.seat)
            : p.at === "door"
              ? a.gate.door
              : null;
    const route = (k: Actor, to: UD, goal: string): UD[] => {
      const lane = -1.62;
      if (goal === "door") return [to];
      if (goal === "chairs") return k.d > -0.4 ? [[a.gate.door[0] - 0.25, 0.35], [to[0], lane + 0.1], to] : [[to[0], lane], to];
      if (goal === "away")
        return [[mix(k.u, a.gate.door[0], 0.55), -0.45], [a.gate.door[0] + 1.1, 0.42], [a.gate.out[0] - 1.4, 0.72], a.gate.out];
      return [[k.u, lane - 0.05], to];
    };
    const mind = (s: State, dt: number) => {
      for (const p of s.people) {
        let k = actors.find((x) => x.id === p.id);
        const to = spotOf(p);
        if (!k) {
          if (!to || p.at === "away") continue;
          const slot = free();
          if (slot < 0) continue;
          const at = first || c.reduced ? to : (a.gate.inn as UD);
          k = {
            id: p.id,
            slot,
            u: at[0],
            d: at[1],
            yaw: 0,
            phase: 0,
            up: first && p.at === "chairs" ? 0 : 1,
            goal: first || c.reduced ? p.at : "",
            path: [],
            out: false,
            look: 0,
            nod: 0,
            left: 0,
            right: 0,
            job: "rest",
            until: (p.id * 1.7) % 6,
            slip: first || c.reduced ? 1 : 0,
            from: p.via === "booking" ? "rail" : "machine",
            gold: false,
            text: "",
            tag: 0,
            hand: [0, 0, 0],
          };
          actors.push(k);
        }
        const goal = p.at === "chairs" ? `chairs` : p.at;
        if (to && k.goal !== goal && !k.out) {
          k.goal = goal;
          k.path = route(k, to, goal);
          if (c.reduced) {
            [k.u, k.d] = to;
            k.path = [];
          }
        }
        if (p.at === "away" && !k.out) {
          k.out = true;
          k.goal = "away";
          k.path = route(k, a.gate.out, "away");
        }
        k.gold = p.via === "booking";
        if (p.number !== null) k.text = String(p.number % 100).padStart(2, "0");
        k.tag = p.lockedBy ?? (p.at === "counter-1" ? 1 : p.at === "counter-2" ? 2 : k.out ? k.tag : 0);
        if (p.number !== null) k.slip = Math.min(1, k.slip + dt * 0.85);
        seen.add(p.id);
      }
      first = false;
      for (const k of [...actors]) {
        const p = s.people.find((x) => x.id === k.id);
        // reset, or gone from the list while still walking out
        if (!p && !k.out) {
          k.out = true;
          k.goal = "away";
          k.path = route(k, a.gate.out, "away");
        }
        if (k.out && (c.reduced || !k.path.length)) {
          crowd.put(k.slot, null);
          actors.splice(actors.indexOf(k), 1);
        }
      }
    };
    const turn = (from: number, to: number, q: number) => {
      const d = ((((to - from) % 6.28318) + 9.42478) % 6.28318) - 3.14159;
      return from + d * q;
    };
    const walk = (k: Actor, s: State, dt: number, t: number) => {
      const sits = k.goal === "chairs" && !k.path.length;
      let stride = 0,
        want = 0;
      k.up += ((sits ? 0 : 1) - k.up) * Math.min(1, dt * 9);
      if (k.path.length && k.up > 0.6) {
        let left = SPEED * (k.d > 0 && !k.out ? 1.15 : 1) * dt;
        while (left > 0 && k.path.length) {
          const [tu, td] = k.path[0],
            du = tu - k.u,
            dd = td - k.d,
            l = Math.hypot(du, dd);
          if (l > 0.02) want = Math.atan2(-du, dd);
          if (l <= left) {
            [k.u, k.d] = [tu, td];
            k.path.shift();
            left -= l;
          } else {
            k.u += (du / l) * left;
            k.d += (dd / l) * left;
            left = 0;
          }
        }
        k.phase += dt * SPEED * 3.5;
        stride = 0.42;
        k.yaw = turn(k.yaw, want, Math.min(1, dt * 11));
      } else if (!k.path.length) {
        const n = k.goal === "counter-1" ? 1 : k.goal === "counter-2" ? 2 : 0;
        // at a counter they face the clerk, a little toward us
        want = n ? desk(n as 1 | 2).face * 1.25 : 0;
        k.yaw = turn(k.yaw, want, Math.min(1, dt * 8));
      }
      // waiting is its own work: read the slip again, fan yourself with it, say something to the next chair.
      // The moment a number is called, everybody checks theirs
      const calling = s.counters.some((x) => x.calling),
        mine = calling && k.tag > 0;
      if (calling && sits && k.job !== "check") [k.job, k.until] = ["check", t + 0.9 + ((k.id * 0.37) % 0.5)];
      else if (t > k.until) {
        const q = (Math.sin(k.id * 12.9 + Math.floor(t) * 78.2) * 43758.5) % 1,
          v = Math.abs(q);
        if (k.job !== "rest") [k.job, k.until] = ["rest", t + 1.5 + v * 5];
        else [k.job, k.until] = [v < 0.45 ? "check" : v < 0.72 ? "fan" : "chat", t + 2 + v * 2.2];
      }
      const job = sits && !c.reduced ? k.job : "rest",
        beat = Math.sin(t * 8.5 + k.id),
        goal = {
          rest: [c.reduced ? 0 : Math.sin(t * 0.23 + k.id * 2.1) ** 5 * 0.7, -0.05, 0, 0],
          check: [0, -0.42, 0.62, 0.62],
          fan: [0.12, 0.04, -0.12, 1.12 + 0.2 * beat],
          chat: [k.id % 2 ? 0.95 : -0.95, -0.03 + 0.07 * Math.sin(t * 5.2 + k.id), 0, 0.28 + 0.14 * Math.sin(t * 3.1 + k.id)],
        }[job];
      if (mine && t > k.until - 0.35) goal[0] = desk(k.tag as 1 | 2).face * -0.8;
      if (!sits) goal.splice(0, 4, 0, k.path.length ? 0 : 0.04 * Math.sin(t * 2.3), 0.1, k.path.length ? 0.1 : 0.45);
      const q6 = Math.min(1, dt * 6);
      k.look += (goal[0] - k.look) * q6;
      k.nod += (goal[1] - k.nod) * q6;
      k.left += (goal[2] - k.left) * q6;
      k.right += (goal[3] - k.right) * Math.min(1, dt * (job === "fan" ? 14 : 6));
      const seated = k.up < 0.5,
        low = seated ? 0 : -0.34 * (1 - (k.up - 0.5) * 2) ** 2,
        bob = stride ? Math.abs(Math.sin(k.phase)) * 0.025 : 0,
        z = (k.d > 0.12 ? (k.d > 0.5 ? 0.1 : 0.2) : FL) + low + bob,
        h = k.id % HEADS.length,
        at: V3 = [k.u, k.d + (seated ? 0 : k.goal === "chairs" && !k.path.length ? 0.2 : 0), z],
        idle = c.reduced ? 0 : 1,
        pose: Pose = {
          body: seated ? "sit" : "stand",
          head: HEADS[h],
          shirt: SHIRTS[(k.id * 5 + 2) % SHIRTS.length],
          legs: LEGS[k.id % 3],
          veil: VEILS[(k.id >> 1) % 3],
          at,
          yaw: k.yaw,
          phase: k.phase,
          stride,
          look: k.look,
          nod: k.nod,
          left: k.left,
          right: k.right,
          breath: idle * (0.5 - 0.5 * Math.cos(t * 1.5 + k.id * 1.9)),
          lean: idle * (0.035 * Math.sin(t * 0.41 + k.id * 2.7) + (stride ? 0.05 * Math.sin(k.phase) : 0)),
          // leaning in to stand up, and a little into the walk
          bow: (seated ? k.up * 0.7 : (1 - k.up) * 0.7) + (stride ? 0.05 : 0),
          calm: !k.path.length && Math.abs(k.up - 0.5) > 0.48 && !(sits && (calling || job === "fan")),
        };
      crowd.put(k.slot, pose);
      return { at, seated, pose };
    };
    /** a numbered slip: middle, the reader's right, up, size */
    const slip = (o: V3, r: V3, up: V3, k: number, gold: boolean, text: string, tag: number, lit: number) => {
      const n = V.cross(r, up),
        w = 0.17 * k,
        h = 0.22 * k,
        at = (x: number, y: number, z: number) => V.add(o, V.add(V.add(V.mul(r, x * k), V.mul(up, y * k)), V.mul(n, z)));
      stage.boxes.put(V.mul(r, w), V.mul(up, h), V.mul(n, 0.004), o, gold ? GOLD : PAPER, 0.16 + lit);
      if (tag)
        stage.boxes.put(V.mul(r, w), V.mul(up, 0.045 * k), V.mul(n, 0.006), at(0, 0.088, 0.002), TAG[tag], 0.5 + lit * 1.6);
      if (text) stage.digits(text, at(0, -0.022, 0.004), r, up, 0.115 * k, INK, 0, 0.2, 0.26);
    };
    const local = (at: V3, yaw: number, x: number, y: number, z: number): V3 => {
      const s = Math.sin(yaw),
        q = Math.cos(yaw);
      return stage.at(at[0] + x * q - y * s, at[1] + x * s + y * q, at[2] + z);
    };
    return {
      step(dt, t) {
        const s = st(),
          p = c.power();
        stage.begin();
        B += ((p.on || p.since < 0.5 ? 0 : 1) - B) * Math.min(1, dt * 5);
        const on = p.on ? (c.reduced || p.since > 0.9 || p.since < 0 ? 1 : Math.sin(p.since * 46) > 0.2 ? 0.8 : 0.1) : 0;
        signLv += (on - signLv) * Math.min(1, dt * 30);
        stage.k = p.on ? signLv : 0;
        // in a power cut the TV and the number boards go with the street. What is left is the emergency lamp on the back wall
        stage.rest = V.mul([0.5, 0.62, 0.76], B * 0.32);
        for (const q of a.lamp as V3[]) {
          c.sprites.put(stage.at(...q), 0.34, [0.8, 0.92, 1], 0.6 * B);
          c.sprites.put(stage.at(...q), 1.3, [0.6, 0.8, 1], 0.1 * B);
        }
        sign.self = 0.07 + 0.88 * signLv;
        // the fan
        gust += c.reduced ? 0 : dt * (p.on ? 17 : 0);
        for (let i = 0; i < 3; i++) {
          const q = gust + (i * 6.28318) / 3,
            [fu, fd, fz] = a.fan as V3,
            r = stage.dir(Math.cos(q), 0, Math.sin(q)),
            v = stage.dir(-Math.sin(q), 0.5, Math.cos(q));
          stage.boxes.put(
            V.mul(r, 0.15),
            V.mul(v, 0.075),
            stage.dir(0, 0.004, 0),
            V.add(stage.at(fu, fd, fz), V.mul(r, 0.105)),
            [0.2, 0.42, 0.55],
          );
        }
        if (!s) return;
        mind(s, dt);
        // the machine's mouth and the booking rail
        const [mu, md, mz] = a.machine as V3,
          mouth = stage.at(mu, md + 0.04, mz - 0.05),
          [ru, rd, rz] = a.rail as V3,
          R = stage.dir(-side, 0, 0),
          UP: V3 = [0, 0, 1];
        stage.box(ru, rd - 0.02, rz + 0.2, 0.42, 0.03, 0.09, [0.02, 0.16, 0.15]);
        stage.box(ru, rd, rz - 0.145, 0.42, 0.09, 0.03, [0.7, 0.7, 0.62]);
        const booked = s.people.filter((x) => x.via === "booking" && x.number === null);
        booked.forEach((x, i) => {
          const paid = x.stage !== "booking",
            q = c.reduced ? 1 : clamp((s.t - x.since) * 3),
            pt = stage.at(ru - 0.11 + i * 0.22, rd + 0.03, rz + (paid ? 0 : (1 - q) * 0.5));
          slip(pt, R, UP, 0.95, true, "", 0, paid ? 0.9 : 0.25 + 0.25 * Math.sin(t * 9));
          if (paid) c.sprites.put(pt, 0.34, [1, 0.7, 0.2], 0.5);
        });
        for (const k of actors) {
          const { at, seated, pose } = walk(k, s, dt, t),
            tilt = (seated ? 0.95 : 0.55) - Math.max(k.left, k.right) * 0.3,
            hand = local(at, k.yaw, ...grip(pose)),
            sn = Math.sin(k.yaw),
            cs = Math.cos(k.yaw),
            r = stage.dir(-side * cs, -side * sn, 0),
            back = stage.dir(sn * Math.sin(tilt - 0.3), -cs * Math.sin(tilt - 0.3), 0),
            up = V.add(back, [0, 0, Math.cos(tilt - 0.3)]);
          k.hand = hand;
          if (!k.text) continue;
          const locked = k.tag && s.counters[k.tag - 1].calling,
            lit = locked ? 0.7 + 0.5 * Math.sin(t * 16) : k.tag ? 0.3 : 0.05;
          if (k.slip >= 1) slip(hand, r, up, 1.12, k.gold, k.text, k.tag, lit);
          else {
            // printed first, then into the hand
            const q = k.slip,
              e = ease(clamp((q - 0.35) / 0.65)),
              src = k.from === "rail" ? stage.at(ru - 0.11, rd + 0.03, rz) : V.add(mouth, [0, 0, -0.16 * ease(clamp(q / 0.35))]),
              o = V.mix(src, hand, e);
            o[2] += Math.sin(e * Math.PI) * 0.35;
            slip(o, V.norm(V.mix(R, r, e)), V.norm(V.mix(UP, up, e)), 1.12, k.gold, k.text, 0, 0.5);
            c.sprites.put(o, 0.24, k.gold ? [1, 0.7, 0.2] : [1, 0.95, 0.85], 0.4);
          }
        }
        // the counters: bell, number board, and the light that ties a counter to its one ticket
        const S = stage.boxes;
        s.counters.forEach((k) => {
          const q = desk(k.id),
            col = TAG[k.id],
            blink = k.calling ? (c.reduced ? 1 : 0.55 + 0.45 * Math.sin(t * 22)) : 0,
            bell = stage.at(...q.bell),
            led = stage.at(...q.led),
            hot = s.tv.speaking?.counter === k.id,
            me = clerks[k.id - 1];
          if (k.calling && !me.was)
            me.p.do([
              { to: me.bell, look: me.bell, pace: 2.6, hold: 0.25 },
              {
                to: V.add(me.bell, [0, 0, 0.09]),
                pace: 2,
                look: stage.at(4.2, -2.3, FL + 1.1),
              },
              { to: me.bell, pace: 2.4, hold: 0.2 },
              { to: null, look: stage.at(4.2, -2.3, FL + 1.2), hold: 1 },
            ]);
          if (k.ticket && k.ticket !== me.ticket && me.ticket) me.p.nod();
          me.was = k.calling;
          me.ticket = k.ticket;
          S.box(bell, [0.085, 0.085, 0.07], col, 0.03 + 0.22 * signLv + blink * 7);
          c.sprites.put(V.add(bell, [0, 0, 0.03]), k.calling ? 0.42 : 0.14, col, k.calling ? 0.5 + blink : 0.3 * signLv);
          const text = k.calling ? "A----" : (k.ticket ?? "-----");
          stage.digits(
            text,
            led,
            R,
            UP,
            0.25,
            V.mul(col, 0.07 + 0.93 * signLv),
            (0.01 + 2.2 * signLv) * (hot && !c.reduced ? 1.25 + 0.6 * Math.sin(t * 11) : 1),
            0.15,
            0.32,
          );
          const mine = actors.find(
            (x) => x.tag === k.id && !x.out && (k.calling ? x.goal === "chairs" : x.path.length > 0 && x.goal !== "chairs"),
          );
          if (!mine) return;
          // it shoots out of the bell, holds, and reels in as they walk over
          const from = V.add(bell, [0, 0, 0.06]),
            to = mine.hand,
            n = 22,
            far = k.calling && !c.reduced ? clamp((s.t - rung) * 5) : 1,
            arc = (v: number) => {
              const o = V.mix(from, to, v);
              o[2] += Math.sin(v * Math.PI) * 0.75;
              return o;
            };
          for (let i = 0; i < n * far; i++) {
            const o = arc(i / n),
              d = V.sub(arc((i + 1) / n), o),
              y = V.norm(V.cross(d, [0, 0, 1])),
              z = V.norm(V.cross(y, d)),
              beat = c.reduced ? 1 : 0.55 + 0.75 * Math.max(0, Math.sin(i * 0.75 - t * 16));
            S.put(d, V.mul(y, 0.03), V.mul(z, 0.03), V.add(o, V.mul(d, 0.5)), col, 2.6 * beat);
            if (i % 5 === 2) c.sprites.put(o, 0.16, col, 0.4 * beat);
          }
          c.sprites.put(to, 0.32, col, 0.7);
        });
        if (s.counters.some((x) => x.calling)) {
          if (!rung) {
            rung = s.t;
            c.sound.play("known");
          }
        } else rung = 0;
        if (s.called.length > calls && calls) c.sound.play("arrive");
        calls = s.called.length;
        const key = `${p.on}${s.counters.map((x) => x.ticket + String(x.calling))}${s.tv.calls[0]?.id}${s.tv.speaking?.id}`;
        if (key !== shown) {
          shown = key;
          paintTv(s);
          if (!p.on) {
            // a dead screen has nothing on it
            const x = cx.getContext("2d")!;
            x.fillStyle = "#070b0e";
            x.fillRect(0, 0, 768, 438);
            tv.paint(cx);
          }
        }
        tv.self = 0.006 + 1.494 * signLv;
        if (s.tv.speaking && !c.reduced && p.on) {
          // the voice: bars under the screen
          const [l, r] = a.tv as V3[];
          for (let i = 0; i < 17; i++) {
            const o = V.mix(l, r, (i + 1) / 18),
              h = 0.02 + 0.13 * Math.abs(Math.sin(t * 13 + i * 1.7) * Math.sin(t * 7.1 + i * 0.6));
            S.box(V.add(o, [0, 0, -0.17]), [0.02, 0.045, h], TAG[s.tv.speaking.counter], 2.2);
          }
        }
        // rain runs down the roof to its low end
        if (!c.reduced) {
          const [l, r] = a.low as V3[];
          for (let i = 0; i < (c.small ? 10 : 22); i++) {
            const h = (i * 0.618 + 0.1) % 1,
              q = (t * (0.75 + ((i * 0.37) % 0.5)) + i * 0.29) % 1,
              e = V.mix(l, r, h * h),
              z = mix(e[2], 0.12, q * q);
            S.box([e[0] - side * 0.02, e[1], z], [0.005, 0.005, 0.05 + q * 0.09], [0.6, 0.7, 0.72], 0.05);
          }
        }
      },
      light(ch) {
        return ch === "B" ? B * 0.7 : signLv;
      },
      lamps: () => [
        [X(4.2, 1.1, 2.7), V.mul([1.5, 1.7, 1.55], signLv)],
        [X(2.2, 0.6, 2.4), V.mul([0.9, 1.0, 0.95], signLv)],
      ],
      hits(): Hit[] {
        const bell = (n: 1 | 2) => stage.at(desk(n).bell[0], desk(n).bell[1], desk(n).bell[2] - 0.15);
        return [
          { id: "both", p: bell(1), r: 0.6 },
          { id: "both", p: bell(2), r: 0.6 },
          {
            id: "walk-in",
            p: stage.at(a.machine[0], a.machine[1], a.machine[2]),
            r: 0.42,
          },
          { id: "book", p: stage.at(a.rail[0], a.rail[1], a.rail[2]), r: 0.36 },
        ];
      },
      draw: (d) => stage.draw(d),
      dispose() {
        crowd.dispose();
        stage.dispose();
        sign.free();
        tv.free();
      },
    };
  },
};

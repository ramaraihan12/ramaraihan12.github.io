/* eslint-disable @typescript-eslint/no-explicit-any -- the baked files describe themselves in JSON */
/**
 * People. The bake gives each person fifteen bones (scripts/world/sdf.py, BONES) and the light they stand in.
 * Left alone, a person breathes, shifts their weight, looks around and settles their hands, each on a clock of their own.
 * A place asks for more through c.person(name): look(), reach(), do(), habits().
 * Whoever has legs in the bake walks on them: a foot that stands stays where it is until it's its turn to step.
 */
import { clamp, mix, V, type V3 } from "./math";

type M3 = number[]; // three columns
const I3: M3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
const mm = (a: M3, b: M3): M3 => {
    const o = new Array(9);
    for (let c = 0; c < 3; c++)
      for (let r = 0; r < 3; r++) o[c * 3 + r] = a[r] * b[c * 3] + a[3 + r] * b[c * 3 + 1] + a[6 + r] * b[c * 3 + 2];
    return o;
  },
  mv = (a: M3, v: V3): V3 => [
    a[0] * v[0] + a[3] * v[1] + a[6] * v[2],
    a[1] * v[0] + a[4] * v[1] + a[7] * v[2],
    a[2] * v[0] + a[5] * v[1] + a[8] * v[2],
  ],
  tr = (a: M3): M3 => [a[0], a[3], a[6], a[1], a[4], a[7], a[2], a[5], a[8]],
  frameOf = (x: V3, y: V3): M3 => {
    const z = V.cross(x, y);
    return [...x, ...y, ...z];
  },
  /** yaw to the left, pitch up, roll to the right, in radians */
  euler = (yaw: number, pitch: number, roll: number): M3 => {
    const [a, b, c, d, e, f] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch), Math.cos(roll), Math.sin(roll)];
    return mm(mm([a, b, 0, -b, a, 0, 0, 0, 1], [1, 0, 0, 0, c, d, 0, -d, c]), [e, 0, -f, 0, 1, 0, f, 0, e]);
  },
  blend = (a: M3, b: M3, k: number): M3 => {
    const m = a.map((x, i) => mix(x, b[i], k)),
      x = V.norm([m[0], m[1], m[2]]),
      z = V.norm(V.cross(x, [m[3], m[4], m[5]])),
      y = V.cross(z, x);
    return [...x, ...y, ...z];
  };
export { mm as mul3, mv as turn3, euler };
const jerk = (u: number) => u * u * u * (10 - 15 * u + 6 * u * u),
  /** what is left of a speed someone already had when a new move begins */
  carry = (u: number) => u * (1 - u) ** 3 * (1 + 3 * u),
  soft = (u: number) => u * u * (3 - 2 * u),
  rot = (x: number, y: number, a: number): [number, number] => [
    x * Math.cos(a) - y * Math.sin(a),
    x * Math.sin(a) + y * Math.cos(a),
  ],
  wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export type Side = "L" | "R";
/** One move of a hand. `to` null is back to rest. `then` runs when the hand gets there. */
export type Move = {
  to: V3 | (() => V3) | null;
  side?: Side;
  hold?: number;
  look?: V3 | (() => V3) | null;
  /** a few steps to this point of the floor first, or at the same time as the hand; null walks back */
  go?: V3 | null;
  /** 1 is unhurried, 2 is twice as fast */
  pace?: number;
  then?: () => void;
};
type Arm = {
  from: V3;
  to: V3 | (() => V3) | null;
  u: number;
  dur: number;
  at: V3;
  v: V3;
  v0: V3;
  w: number;
  w0: number;
  fid: V3;
  fidTo: V3;
  /** where the thing it reaches for was a moment ago, in the street */
  was: V3 | null;
  goal?: V3 | null;
  next?: V3;
  /** it went there for a list of moves, so it lets go when another list takes over */
  listed?: boolean;
};
/** a foot, on the floor around the place where the body started: where it stands, and where it swings to */
type Foot = {
  p: [number, number, number];
  from: [number, number, number];
  to: [number, number, number];
  u: number;
  dur: number;
  heel?: number;
};

/** A thing with a place of its own. A person is one with bones. */
export class Part {
  bones: Float32Array;
  hidden = false;
  readonly name: string;
  constructor(
    public meta: any,
    n = 1,
  ) {
    this.name = meta?.name ?? "";
    this.bones = new Float32Array(16 * n);
    for (let i = 0; i < n; i++) this.bones.set(meta?.M ?? [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], i * 16);
  }
  /** move it: where its origin goes, turned by yaw and tipped by tilt (both in its own frame) */
  put(p: V3, yaw = 0, tilt = 0) {
    const M = this.meta?.M;
    if (!M) return;
    const R = mm([M[0], M[1], M[2], M[4], M[5], M[6], M[8], M[9], M[10]], euler(yaw, tilt, 0));
    this.bones.set([R[0], R[1], R[2], 0, R[3], R[4], R[5], 0, R[6], R[7], R[8], 0, ...p, 1]);
  }
  /** any matrix, column by column */
  set(R: M3, p: V3) {
    this.bones.set([R[0], R[1], R[2], 0, R[3], R[4], R[5], 0, R[6], R[7], R[8], 0, ...p, 1]);
  }
  /** where the bake left it */
  home(): V3 {
    const M = this.meta?.M;
    return M ? [M[12], M[13], M[14]] : [0, 0, 0];
  }
}

export class Person extends Part {
  private j: Record<string, V3>;
  private W: M3;
  private W0: M3;
  private o: V3;
  private s: number;
  private arms: Partial<Record<Side, Arm>> = {};
  private q: Move[] = [];
  private hold = 0;
  private rnd: number;
  private clock: number;
  private shift = 0;
  private shiftTo = 0;
  private vS = 0;
  private nextShift = 0;
  private nextLook = 0;
  private nextHabit = 0;
  private nextFid = 0;
  private idleLook: [number, number] = [0, 0];
  private want: V3 | null = null;
  private seeT = 0;
  private see: V3 | null = null;
  private head = [0, 0, 0, 0, 0, 0]; // yaw, pitch, their speeds, and where they're headed
  private nodT = 9;
  private tapT = 9;
  private list: (() => Move[])[] = [];
  private lastHabit = -1;
  private busy = false;
  private from: V3 = [0, 0, 0];
  private dest: V3 = [0, 0, 0];
  private off: V3 = [0, 0, 0];
  private trip = 1;
  private tripT = 1;
  private offV: V3 = [0, 0, 0];
  private offV0: V3 = [0, 0, 0];
  private feet: Partial<Record<Side, Foot>> = {};
  private lastFoot: Side = "R";
  private planted = 1;
  /** which way the body is turned from how it stood in the bake, the speed of that, and the turn for this trip */
  private yaw = [0, 0, 0];
  private hipS = [0, 0, 0, 0];
  private stepped = 0;
  /** steps it took by itself because the arm was too short */
  private helped: V3 | null = null;
  private base: V3;
  private hands: Partial<Record<Side, { p: V3; R: M3 }>> = {};
  private C: { R: M3; p: V3; o: V3 } | null = null;
  constructor(
    meta: any,
    private still = false,
  ) {
    super(meta, 15);
    const r = meta?.rig,
      M = meta?.M ?? this.bones;
    this.s = Math.hypot(M[0], M[1], M[2]) || 1;
    this.W = [M[0], M[1], M[2], M[4], M[5], M[6], M[8], M[9], M[10]].map((x: number) => x / this.s);
    this.W0 = this.W;
    this.o = [M[12], M[13], M[14]];
    this.base = this.o;
    this.j = r ? { ...r.j, waist: r.waist, neck: r.neck, skull: r.skull } : {};
    let h = 7;
    for (const c of this.name + this.o.map((x) => x.toFixed(1)).join()) h = (h * 31 + c.charCodeAt(0)) % 99991;
    this.rnd = h;
    this.clock = this.r() * 40;
    for (const k of ["L", "R"] as Side[])
      if (this.j["shoulder" + k])
        this.arms[k] = {
          from: this.j["hand" + k],
          to: null,
          u: 1,
          dur: 1,
          at: this.j["hand" + k],
          v: [0, 0, 0],
          v0: [0, 0, 0],
          w: 0,
          w0: 0,
          fid: [0, 0, 0],
          fidTo: [0, 0, 0],
          was: null,
        };
    if (!r?.sit)
      for (const k of ["L", "R"] as Side[]) {
        const f = this.j["foot" + k];
        if (f && this.j["hip" + k])
          this.feet[k] = { p: [f[0], f[1], 0], from: [f[0], f[1], 0], to: [f[0], f[1], 0], u: 1, dur: 1 };
      }
    for (const k of ["L", "R"] as Side[])
      if (this.arms[k]) this.free[k] = this.depth(this.j["elbow" + k], { R: I3, chest: (x) => x });
    this.nextShift = this.clock + this.r() * 7;
    this.nextLook = this.clock + this.r() * 5;
    this.nextHabit = this.clock + 1 + this.r() * 5;
    this.nextFid = this.clock + 0.5 + this.r() * 3;
    if (r) this.step(0);
  }
  private r() {
    this.rnd = (this.rnd * 48271 + 11) % 2147483647;
    return this.rnd / 2147483647;
  }
  // ---- between the street and the body
  private inn(p: V3): V3 {
    return V.mul(mv(tr(this.W), V.sub(p, this.o)), 1 / this.s);
  }
  private out(p: V3): V3 {
    return V.add(mv(this.W, V.mul(p, this.s)), this.o);
  }
  // ---- what a place can ask for
  /** turn the head to a point in the street until told otherwise; null lets it wander again */
  look(p: V3 | null) {
    this.want = p;
  }
  /** a look of a second or two at something that just happened. Somebody whose eyes are on the work of their hands
   *  keeps them there, unless it's big enough to look up for anyway */
  glance(p: V3, s = 1.6, anyway = false) {
    if (!anyway && this.busy && this.eyes) return;
    this.see = p;
    this.seeT = s;
  }
  nod() {
    this.nodT = 0;
  }
  /** take a hand to a point. It leans in when the point is far. The nearer hand goes unless you say which. */
  reach(p: V3 | (() => V3) | null, side?: Side, pace = 1) {
    const k = side ?? this.nearer(typeof p === "function" ? p() : p),
      a = this.arms[k];
    if (!a) return;
    if (p) this.last = k;
    a.to = p;
    a.listed = false;
    a.was = null;
    const goal = p ? this.inn(typeof p === "function" ? p() : p) : this.j["hand" + k];
    // nobody's hand moves faster than this, however much of a hurry the place is in
    const far = V.len(V.sub(goal, a.at));
    this.aim(a, Math.max((0.34 + far * 0.85) / pace, 0.24 + far * 0.5));
    if (p) {
      const at = typeof p === "function" ? p() : p;
      this.closer(k, at);
      this.toward(k, at);
    } else if (this.helped && !(["L", "R"] as Side[]).some((q) => this.arms[q]?.to)) {
      const h = this.helped;
      this.helped = null;
      this.travel(V.sub(this.dest, h), 1);
    }
    if (!p && !this.arms.L?.to && !this.arms.R?.to) this.face = 0;
  }
  /** a new stretch for a hand: it keeps the speed it has and bends that toward the goal */
  private aim(a: Arm, dur: number) {
    a.from = [...a.at];
    a.v0 = this.still ? [0, 0, 0] : [...a.v];
    a.w0 = a.w;
    a.u = 0;
    a.dur = this.still ? 0.001 : dur;
  }
  /** what an arm and a lean can't reach takes a step: over there first, and back when the hand comes back */
  private closer(k: Side, p: V3) {
    if (this.meta.rig.sit || this.meta.rig.tail) return;
    const to = mv(tr(this.W0), V.sub(p, V.add(this.base, this.dest))).map((x) => x / this.s) as V3,
      S = this.j["shoulder" + k],
      d = V.sub(to, S),
      flat = Math.hypot(d[0], d[1]),
      can = this.armLen(k) * 0.93 + LEAN * 0.6,
      room = Math.sqrt(Math.max(0.04, can * can - d[2] * d[2])),
      more = flat - room;
    if (more < 0.03) return;
    const h = V.mul(mv(this.W0, [d[0] / flat, d[1] / flat, 0]), (more + 0.03) * this.s),
      was = V.sub(this.dest, this.helped ?? [0, 0, 0]),
      R = this.room,
      // not into the counter: x is across the street, y along it
      go = V.sub(V.add(this.dest, h), was),
      step: V3 = [clamp(go[0], R.x[0], R.x[1]), clamp(go[1], R.y[0], R.y[1]), 0];
    if (V.len(V.sub(V.add(was, step), this.dest)) < 0.03) return;
    this.helped = step;
    this.travel(V.add(was, step), 1.1);
  }
  /** work that is behind them: they turn round to it, instead of reaching through or past their own body */
  private toward(k: Side, p: V3) {
    if (this.meta.rig.sit || this.meta.rig.tail || !this.feet.L) return;
    const d = mv(tr(this.W0), V.sub(p, V.add(this.base, this.dest))),
      b = Math.atan2(-d[0], d[1]),
      free = b * (k === "L" ? 1 : -1) > 0 ? 1.15 : 0.75;
    this.face = Math.hypot(d[0], d[1]) < 0.2 ? 0 : clamp(Math.sign(b) * Math.max(0, Math.abs(b) - free) * 1.25, -2.2, 2.2);
  }
  /** which way they stand while they work, turned from the way they were placed */
  private face = 0;
  /** how far they may step by themselves to reach something, in street metres from where they stand: across it, and along it */
  room: { x: [number, number]; y: [number, number] } = { x: [-0.3, 0.3], y: [-0.9, 0.9] };
  /** walk to a point of the floor, null for back where they belong */
  go(p: V3 | null, pace = 1) {
    this.helped = null;
    this.travel(p ? [p[0] - this.base[0], p[1] - this.base[1], 0] : [0, 0, 0], pace);
  }
  private travel(dest: V3, pace: number) {
    this.from = this.off;
    this.offV0 = this.still ? [0, 0, 0] : [...this.offV];
    this.dest = dest;
    this.trip = 0;
    const d = V.sub(dest, this.from),
      far = V.len(d);
    this.tripT = this.still ? 0.001 : Math.max(0.5, far / (0.7 * pace), far * 1.35 + 0.35);
    // a long way is walked face first, a short one sideways or backwards
    const l = mv(tr(this.W0), d),
      head = Math.atan2(-l[0], l[1]),
      legs = !!this.feet.L;
    this.yaw[2] = far < 0.02 || (Math.abs(head) > 2.3 && far < 1.1) ? 0 : head * soft(clamp((far - (legs ? 0.35 : 0.5)) / 0.6));
  }
  /** where the body is, `ahead` seconds from now */
  private offAt(ahead: number): V3 {
    const u = Math.min(1, this.trip + ahead / this.tripT);
    return V.add(V.mix(this.from, this.dest, jerk(u)), V.mul(this.offV0, this.tripT * carry(u)));
  }
  /** several moves, one after another. A new list replaces the old one, and a hand the new one has no use for goes back to rest. */
  do(list: Move[]) {
    for (const k of ["L", "R"] as Side[])
      if (this.arms[k]?.listed && this.arms[k]!.to && list.every((m) => m.side && m.side !== k)) this.reach(null, k);
    this.q = [...list];
    this.busy = false;
    this.hold = 0;
  }
  get idle() {
    return !this.q.length && !this.busy;
  }
  /** little jobs to pick from when nothing else is going on, never the same one twice running */
  habits(list: (() => Move[])[]) {
    this.list = list;
  }
  /** the palm, in the street */
  hand(side: Side): V3 {
    const h = this.hands[side];
    return h ? this.out(h.p) : this.o;
  }
  /** has the hand got there? */
  there(side: Side) {
    return (this.arms[side]?.u ?? 1) >= 1;
  }
  /** just in front of the lips */
  mouth(): V3 {
    const n = this.j.neck,
      s = this.j.skull;
    if (!this.C || !n) return this.o;
    const R = euler(this.head[0], this.head[1], 0);
    return this.out(V.add(this.neckAt(), mv(R, V.sub([s[0], s[1] + 0.165, s[2] - 0.085], n))));
  }
  private neckAt(): V3 {
    const C = this.C!;
    return V.add(mv(C.R, V.sub(this.j.neck, C.o)), C.p);
  }
  /** the hand that moved last: `to: null` without a side is about that one */
  private last: Side = "R";
  private nearer(p: V3 | null): Side {
    if (!p) return this.last;
    const q = this.inn(p),
      d = (k: Side) => (this.j["shoulder" + k] ? V.len(V.sub(q, this.j["shoulder" + k])) : 99);
    return d("L") < d("R") ? "L" : "R";
  }
  // ---- once a frame
  step(dt: number, walk?: { d: number; stride: number; speed: number }) {
    const J = this.j;
    if (!J.neck) return;
    const sit = !!this.meta.rig.sit,
      still = this.still;
    this.clock += dt;
    const c = this.clock,
      n1 = (f: number, k: number) => Math.sin(c * f + this.rnd0 * k);
    // moves waiting in line
    if (this.busy) {
      this.hold -= dt;
      const a = this.arms[this.cur!];
      if ((!a || a.u >= 1) && !this.fired) {
        this.fired = true;
        this.now?.then?.();
      }
      if (this.hold <= 0 && this.fired) this.busy = false;
    }
    if (!this.busy && this.q.length) {
      const m = this.q.shift()!;
      this.now = m;
      if (m.go !== undefined) this.go(m.go, m.pace);
      this.cur = m.side ?? this.nearer(typeof m.to === "function" ? m.to() : m.to);
      this.reach(m.to, this.cur, m.pace);
      const a = this.arms[this.cur];
      if (a) a.listed = true;
      if (a && this.trip < 1 && !still) a.dur = Math.max(a.dur, this.tripT * (m.to ? 0.92 : 0.6));
      if (m.look !== undefined) this.eyes = m.look;
      if (m.look) this.seeT = 0;
      this.hold = (this.arms[this.cur]?.dur ?? 0) + (m.hold ?? 0.05);
      this.busy = true;
      this.fired = false;
    } else if (this.idle) this.eyes = undefined;
    if (!still && c > this.nextHabit && this.list.length && this.idle && dt) {
      let k = Math.floor(this.r() * this.list.length);
      if (k === this.lastHabit) k = (k + 1) % this.list.length;
      this.lastHabit = k;
      this.do(this.list[k]());
      this.nextHabit = c + 4 + this.r() * 6;
    }
    // weight goes from one foot to the other now and then, and never quite stands still
    if (c > this.nextShift) {
      this.shiftTo = (this.r() * 2 - 1) * (sit ? 0.6 : 1);
      this.nextShift = c + 4.5 + this.r() * 9;
    }
    this.vS += ((this.shiftTo - this.shift) * 9 - this.vS * 5.6) * dt;
    this.shift += this.vS * dt;
    const sh = still ? 0 : this.shift + 0.16 * n1(0.43, 1.7) + 0.09 * n1(0.91, 3.1),
      ph = c * (sit ? 1.45 : 1.62) + 0.35 * n1(0.21, 2),
      breath = still ? 0 : (1 - Math.cos(ph + 0.45 * Math.sin(ph))) / 2;
    // over to somewhere else
    let rock = 0;
    const legs = !walk && !!this.feet.L && !!this.feet.R;
    if (this.trip < 1) {
      this.trip = Math.min(1, this.trip + dt / this.tripT);
      const was = this.off;
      this.off = still ? this.dest : this.offAt(0);
      this.offV = dt ? V.mul(V.sub(this.off, was), 1 / dt) : [0, 0, 0];
      this.o = V.add(this.base, this.off);
      // out of sight below the counter they step too: the weight rocks over each foot
      const v = V.len(this.offV);
      this.stepped += v * dt;
      if (!legs) rock = Math.sin((this.stepped * Math.PI) / 0.34) * clamp(v / 0.6);
    } else this.offV = [0, 0, 0];
    const Y = this.yaw;
    if (!walk && (this.trip < 1 || Y[0] || Y[1] || this.face)) {
      const go = mix(this.yaw[2] || this.face, this.face, this.trip >= 1 ? 1 : soft(clamp((this.trip - 0.62) / 0.3))),
        k = this.trip < 1 ? 60 : 24;
      if (still) [Y[0], Y[1]] = [this.face, 0];
      else {
        Y[1] += ((go - Y[0]) * k - Y[1] * 2 * Math.sqrt(k)) * dt;
        Y[0] += Y[1] * dt;
        if (this.trip >= 1 && !this.face && Math.abs(Y[0]) + Math.abs(Y[1]) < 1e-4) Y[0] = Y[1] = 0;
      }
      this.W = mm(this.W0, euler(Y[0], 0, 0));
    }
    const spots = legs ? this.steps(dt) : null;
    // hips
    const H0: V3 = [J.waist[0], J.waist[1], J.waist[2] - 0.1];
    let hipP: V3 = sit
        ? [sh * 0.006, 0, 0]
        : [sh * 0.026 + rock * 0.018, 0.004 * n1(0.37, 5), -Math.abs(sh) * 0.006 + Math.abs(rock) * 0.012],
      hipR = sit ? I3 : euler(0, 0, -sh * 0.022 - rock * 0.04),
      hip0: M3 = I3,
      twist = 0,
      gait = 0;
    if (walk) {
      gait = (((walk.d / walk.stride) % 1) + 1) % 1;
      const w = gait * 2 * Math.PI;
      hipP = [Math.sin(w + 0.35) * 0.021, 0.008 * Math.sin(w * 2 + 0.6), -0.028 + 0.017 * Math.cos(2 * (w - 1.75))];
      hipR = euler(Math.cos(w) * 0.1, -0.02, Math.sin(w + 0.2) * 0.045);
      twist = -Math.cos(w - 0.12) * 0.115;
    }
    /** a wide step lowers the hips: both feet have to reach the floor */
    const low = () => {
      let drop = 0;
      if (spots)
        for (const k of ["L", "R"] as Side[]) {
          const h = A(J["hip" + k]),
            f = spots[k].f,
            len = 0.994 * (V.len(V.sub(J["knee" + k], J["hip" + k])) + V.len(V.sub(J["foot" + k], J["knee" + k]))),
            flat = Math.hypot(h[0] - f[0], h[1] - f[1]);
          drop = Math.max(drop, h[2] - f[2] - Math.sqrt(Math.max(0.01, len * len - flat * flat)));
        }
      return drop;
    };
    const A = (x: V3): V3 => V.add(V.add(mv(hipR, V.sub(x, H0)), H0), hipP);
    if (spots) {
      // the weight is over the foot that stands
      const Hs = this.hipS,
        m: [number, number] = [(spots.L.f[0] + spots.R.f[0]) / 2, (spots.L.f[1] + spots.R.f[1]) / 2],
        on = spots.L.up ? spots.R.f : spots.R.up ? spots.L.f : null,
        gx = on ? mix(m[0], on[0], 0.42) : clamp(m[0], -0.06, 0.06),
        gy = on ? 0 : clamp(m[1] - (J.footL[1] + J.footR[1]) / 2, -0.05, 0.05);
      Hs[2] += ((gx - Hs[0]) * 110 - Hs[2] * 21) * dt;
      Hs[0] += Hs[2] * dt;
      Hs[3] += ((gy - Hs[1]) * 110 - Hs[3] * 21) * dt;
      Hs[1] += Hs[3] * dt;
      hipP = V.add(hipP, [Hs[0], Hs[1], 0]);
      hipR = mm(euler(clamp((spots.R.f[1] - spots.L.f[1]) * 0.35, -0.2, 0.2), 0, 0), euler(0, 0, -sh * 0.022 - Hs[0] * 0.5));
      hipP = V.add(hipP, [0, 0, -low()]);
    }
    // eyes first, then the head, then a little of the chest
    if (this.seeT > 0) this.seeT -= dt;
    const eyes = typeof this.eyes === "function" ? this.eyes() : this.eyes,
      see = this.seeT > 0 ? this.see : (eyes ?? this.want);
    let yaw: number, pitch: number;
    if (see) {
      const d = V.sub(this.inn(see), J.skull);
      yaw = -Math.atan2(d[0], d[1]);
      // something right behind them: the head doesn't flip from one shoulder to the other
      if (Math.abs(yaw) > 2.4 && yaw * this.head[4] < 0) yaw = -yaw;
      yaw = clamp(yaw, -1.15, 1.15);
      pitch = clamp(Math.atan2(d[2], Math.hypot(d[0], d[1])), -0.75, 0.6);
    } else {
      if (c > this.nextLook) {
        const far = this.r();
        this.idleLook = far < 0.35 ? [0, -0.06] : [(this.r() * 2 - 1) * (far > 0.8 ? 0.75 : 0.38), -0.2 + this.r() * 0.3];
        this.nextLook = c + 1.4 + this.r() * 4.8;
      }
      [yaw, pitch] = walk ? [this.idleLook[0] * 0.5, this.idleLook[1] * 0.4 - 0.04] : this.idleLook;
    }
    const h = this.head;
    if (still) {
      h[0] = see ? yaw : 0;
      h[1] = see ? pitch : 0;
    } else
      for (const [i, g] of [
        [0, yaw],
        [1, pitch],
      ]) {
        h[i + 4] += (g - h[i + 4]) * Math.min(1, dt * 8);
        h[i + 2] += ((h[i + 4] - h[i]) * 40 - h[i + 2] * 12) * dt;
        h[i] += h[i + 2] * dt;
      }
    // the hands, first where they are going; the body follows from that
    for (const k of ["L", "R"] as Side[]) {
      const a = this.arms[k];
      if (!a) continue;
      const to = a.to ? (typeof a.to === "function" ? a.to() : a.to) : null;
      // what it holds or reaches for jumped somewhere else: that's a new move, not a twitch
      if (to && a.was && !still && dt && V.len(V.sub(to, a.was)) > Math.max(0.05, dt * 3.2))
        this.aim(a, 0.24 + V.len(V.sub(this.inn(to), a.at)) * 0.6);
      a.was = to;
      a.u = Math.min(1, a.u + dt / a.dur);
      a.w = mix(a.w0, to ? 1 : 0, still ? 1 : jerk(Math.min(1, a.u * 1.15)));
      a.goal = to ? this.inn(to) : null;
      if (a.goal) {
        // still too far after the lean and the steps: a natural point toward it, with a bent arm, instead of a stretched one
        const S = J["shoulder" + k],
          d = V.sub(a.goal, S),
          l = V.len(d),
          can = this.armLen(k) * 0.96 + LEAN * 0.72;
        if (l > can) a.goal = V.add(S, V.mul(d, mix(can, this.armLen(k) * 0.95 + 0.06, clamp((l - can) / 0.25)) / l));
        a.next = this.path(a, a.goal, still);
        // on the way back the body comes up with the hand
      } else a.next = a.w > 0.001 && a.u < 1 ? this.path(a, J["hand" + k], still) : undefined;
    }
    const T = J.neck[2] - J.waist[2],
      nod = this.nodT < 0.9 ? Math.sin((this.nodT / 0.9) * Math.PI * 2) * 0.12 * (1 - this.nodT / 0.9) : 0;
    this.nodT += dt;
    hip0 = hipR;
    const hip1 = hipP;
    let L: V3 = [0, 0, 0],
      cR: M3 = I3,
      cP: V3 = [0, 0, 0];
    // a skirt without legs under it, or a chair: the hips stay where they are
    const HP = spots || walk ? HIPS : 0;
    // the shoulders turn with the eyes, more so when the neck runs out
    let turn = h[0] * 0.2 + Math.sign(h[0]) * Math.max(0, Math.abs(h[0]) - 0.55) * 0.45;
    const B = this.bones,
      skull = (): V3 => V.add(chest(J.neck), V.sub(J.skull, J.neck)),
      chest = (x: V3): V3 => V.add(mv(cR, V.sub(x, J.waist)), cP),
      bend = () => {
        // a back bends from the hips up, and the hips go the other way to keep the balance
        hipR = mm(hip0, euler(0, (-L[1] * HP) / T, (L[0] * HP) / T));
        hipP = !HP ? hip1 : V.add(hip1, [-L[0] * 0.1, -L[1] * 0.16, 0]);
        cR = mm(
          hipR,
          euler(
            turn + twist - hipYaw(hipR) + L[0] * -0.4,
            (-L[1] * (1 - HP)) / T - 0.012 + breath * 0.016 + 0.008 * n1(0.53, 4) - (walk ? 0.045 : 0),
            (L[0] * (1 - HP)) / T + sh * (sit ? 0.035 : 0.045) - (walk ? Math.sin(gait * 6.283 + 0.2) * 0.05 : 0),
          ),
        );
        cP = V.add(A(J.waist), [0, 0, Math.max(0, L[2]) * 0.22]);
      };
    // a hand that goes to the other side takes the shoulders along, instead of crossing the face
    for (const k of ["L", "R"] as Side[]) {
      const a = this.arms[k];
      if (!a?.next || this.meta.rig.tail) continue;
      const side = k === "L" ? -1 : 1,
        x = a.next[0] * side,
        over = Math.atan2(Math.max(0, 0.08 - x), Math.max(0.18, a.next[1]));
      turn += side * a.w * Math.min(0.6, over * 0.6);
    }
    bend();
    // how far the reach pulls the body along: as far as the arm is short, right now
    for (let i = 0; i < 4; i++) {
      let more = 0;
      for (const k of ["L", "R"] as Side[]) {
        const a = this.arms[k],
          g = a?.next;
        if (!a || !g) continue;
        const d = V.sub(g, chest(J["shoulder" + k])),
          l = V.len(d),
          // nobody bends over for something at their own face, and what follows the face would run ahead of them
          own = clamp((V.len(V.sub(g, J.skull)) - 0.36) / 0.2),
          q = (l - this.armLen(k) * 0.93) / 0.05,
          // eases in, so the back doesn't start with a snap
          far = q <= -1 ? 0 : q < 1 ? (0.05 * (q + 1) ** 2) / 4 : 0.05 * q;
        if (far > 0) {
          L = V.add(L, V.mul(d, (far * a.w * own) / l));
          more = Math.max(more, far * own);
        }
      }
      L = [clamp(L[0], -0.17, 0.17), clamp(L[1], -0.1, LEAN), clamp(L[2], -0.2, 0.2)];
      if (more < 0.002) break;
      bend();
    }
    const sink = low();
    if (sink > 0) {
      hipP = V.add(hipP, [0, 0, -sink]);
      cP = V.add(cP, [0, 0, -sink]);
    }
    this.C = { R: cR, p: cP, o: J.waist };
    this.bone(0, hipR, H0, V.add(H0, hipP));
    // the ribs open: a little wider, more to the front, and the shoulders ride up
    const kx = 1 + breath * 0.012,
      ky = 1 + breath * 0.03,
      kz = 1 + breath * 0.007;
    this.bone(
      1,
      [cR[0] * kx, cR[1] * kx, cR[2] * kx, cR[3] * ky, cR[4] * ky, cR[5] * ky, cR[6] * kz, cR[7] * kz, cR[8] * kz],
      J.waist,
      cP,
    );
    const neck = chest([J.neck[0], J.neck[1] + breath * 0.003, J.neck[2] + breath * 0.004]);
    this.bone(2, euler(h[0], h[1] + nod + 0.012 * n1(0.71, 6), sh * 0.03 + h[0] * 0.08 + 0.02 * n1(0.47, 8)), J.neck, neck);
    // arms
    if (c > this.nextFid) {
      this.nextFid = c + 1.4 + this.r() * 3.6;
      const a = this.arms[this.r() < 0.5 ? "L" : "R"];
      if (a) a.fidTo = [(this.r() - 0.5) * 0.08, (this.r() - 0.5) * 0.06, this.r() * 0.012];
    }
    let i = 3;
    for (const k of ["L", "R"] as Side[]) {
      const a = this.arms[k];
      if (a) {
        const rest = J["hand" + k],
          free = walk && rest[2] < J.waist[2] + 0.12,
          planted = !walk && rest[1] > 0.14;
        a.fid = V.mix(a.fid, a.fidTo, Math.min(1, dt * 2.2));
        // a hand that rests on something stays there; one that hangs goes with the body
        let g = planted ? V.add(rest, a.fid) : chest(rest);
        if (spots && !planted) {
          // arms swing against the legs
          const y = (k === "L" ? spots.R.f[1] - spots.L.f[1] : spots.L.f[1] - spots.R.f[1]) * 0.42;
          this.swing[k] += (y - this.swing[k]) * Math.min(1, dt * 7);
          g[1] += this.swing[k];
        }
        if (free) {
          const w = gait * 2 * Math.PI + (k === "R" ? Math.PI : 0),
            s = Math.cos(w - 0.15);
          g = V.add(chest([rest[0], rest[1] - 0.02, rest[2]]), [Math.abs(s) * -0.012, s * 0.17, 0.05 * s * s + 0.02 * s]);
        }
        if (this.meta.rig.tail && !still) {
          const w = Math.sin(c * 0.9 + this.rnd0) * 0.5 + 0.5;
          g = V.add(rest, [Math.sin(c * 2.3) * 0.045 * w, Math.cos(c * 1.7) * 0.02 * w, 0.02 * w * (1 + Math.sin(c * 3.1))]);
        }
        const was = a.at;
        // it comes back to where it rests by the same rule
        a.at = a.goal && a.next ? a.next : a.u >= 1 ? [...g] : this.path(a, g, still);
        if (dt) a.v = V.mul(V.sub(a.at, was), 1 / dt);
        // never through the belly: it goes round, unless the thing it wants is that close
        const hang = this.meta.rig.tail
          ? null
          : {
              R: cR,
              chest,
              k,
              ok: this.free[k],
              face: skull(),
              near: Math.min(V.len(V.sub(a.goal ?? g, skull())), V.len(V.sub(a.from, skull()))),
            };
        const aim =
          hang && a.u < 1
            ? this.round(this.pastFace(a.at, hang), hang, Math.min(this.depth(a.from, hang), this.depth(a.goal ?? g, hang)))
            : a.at;
        const S = chest(J["shoulder" + k]),
          lim = this.limb(
            J["shoulder" + k],
            J["elbow" + k],
            rest,
            S,
            aim,
            cR,
            [k === "L" ? -0.35 : 0.35, -0.7, -0.6],
            [k === "L" ? -0.6 : 0.6, 0.35, -0.9],
            hang,
          );
        /** cm short, for the tests */
        this.short[k] = a.goal && a.u >= 1 ? V.len(V.sub(lim.h, a.goal)) * 100 : 0;
        this.bone(i, lim.a, J["shoulder" + k], S);
        this.bone(i + 1, lim.b, J["elbow" + k], lim.e);
        const hR = blend(planted ? I3 : cR, lim.b, clamp(a.w * 0.85 + (free ? 0.8 : 0)));
        this.bone(i + 2, hR, rest, lim.h);
        this.hands[k] = { p: V.add(lim.h, mv(hR, [0, 0.03, 0])), R: hR };
      } else for (let q = 0; q < 3; q++) B.copyWithin((i + q) * 16, 16, 32);
      i += 3;
    }
    // legs: the feet decide, the rest follows
    this.tapT += dt;
    for (const k of ["L", "R"] as Side[]) {
      const hip = J["hip" + k];
      if (hip) {
        const f0 = J["foot" + k];
        let f: V3 = [...f0],
          toe = 0,
          fy = 0;
        if (walk) {
          const p = (gait + (k === "R" ? 0.5 : 0)) % 1,
            ST = 0.62,
            half = (walk.stride * ST) / 2;
          if (p < ST) {
            const u = p / ST;
            fy = half - u * walk.stride * ST;
            toe = u < 0.14 ? (1 - u / 0.14) * 0.3 : u > 0.66 ? -(((u - 0.66) / 0.34) ** 1.5) * 0.75 : 0;
          } else {
            const u = (p - ST) / (1 - ST),
              e = u * u * (3 - 2 * u);
            // leaves and lands at the speed of the ground, so the foot never slides
            fy = -half + 2 * half * e + -walk.stride * (1 - ST) * (u * (1 - u) * (1 - 2 * u));
            f[2] += Math.sin(Math.PI * u) * 0.055 + Math.max(0, 0.05 * (1 - u * 3));
            toe = mix(-0.75, 0.3, Math.min(1, e * 1.25));
          }
          // rolling over the ball of the foot lifts the ankle, landing on the heel lifts it a little too
          f[2] += toe < 0 ? Math.sin(-toe) * 0.125 * (p < ST ? 1 : 1 - (p - ST) / (1 - ST)) : Math.sin(toe) * 0.035;
          f = [f0[0] * 0.72, f0[1] + fy, f[2]];
        } else if (spots) {
          const q = spots[k],
            S = A(hip),
            lim = this.limb(hip, J["knee" + k], f0, S, q.f, mm(hipR, euler(q.a * 0.5, 0, 0)), [0, 1, 0.1]);
          this.bone(i, lim.a, hip, S);
          this.bone(i + 1, lim.b, J["knee" + k], lim.e);
          this.bone(i + 2, euler(q.a, q.toe, 0), f0, lim.h);
          i += 3;
          continue;
        } else if (sit && !still && k === "R" && this.tapT < 1.9) toe = Math.max(0, Math.sin(this.tapT * 6.6)) * 0.13;
        const S = A(hip),
          lim = this.limb(hip, J["knee" + k], f0, S, f, hipR, [0, 1, 0.1]);
        this.bone(i, lim.a, hip, S);
        this.bone(i + 1, lim.b, J["knee" + k], lim.e);
        this.bone(i + 2, euler(0, toe, 0), f0, lim.h);
      } else for (let q = 0; q < 3; q++) B.copyWithin((i + q) * 16, 0, 16);
      i += 3;
    }
    if (sit && this.tapT > 14 + this.rnd0) this.tapT = 0;
  }
  private now: Move | null = null;
  private cur: Side | null = null;
  private fired = false;
  private eyes: V3 | (() => V3) | null | undefined;
  private rnd0 = Math.random() * 6;
  /** how far each hand ended from what it was sent to, in cm */
  short: Record<Side, number> = { L: 0, R: 0 };
  private swing: Record<Side, number> = { L: 0, R: 0 };
  /** how clear of the chest the elbows are in the bake: folded arms may stay folded */
  private free: Record<Side, number> = { L: 1, R: 1 };
  private path(a: Arm, to: V3, still: boolean): V3 {
    if (still) return [...to];
    const p = V.add(V.mix(a.from, to, jerk(a.u)), V.mul(a.v0, a.dur * carry(a.u)));
    p[2] += Math.sin(Math.PI * jerk(a.u)) ** 2 * 0.16 * Math.min(0.5, V.len(V.sub(to, a.from)));
    return p;
  }
  /** where a point is around the chest: 1 is on its skin, less is inside. Far above or below there's nothing in the way. */
  private depth(p: V3, t: { chest: (x: V3) => V3; R: M3 }) {
    const J = this.j,
      q = V.add(mv(tr(t.R), V.sub(p, t.chest(J.waist))), J.waist),
      top = J.shoulderR?.[2] ?? J.shoulderL[2],
      rx = Math.abs(J.shoulderR?.[0] ?? J.shoulderL[0]) + 0.02,
      ry = rx * 0.82,
      l = Math.hypot(q[0] / rx, (q[1] - J.waist[1]) / ry),
      in_ = clamp((q[2] - J.waist[2] + 0.2) / 0.1) * clamp((top + 0.04 - q[2]) / 0.1);
    return in_ ? 1 - (1 - Math.min(1, l)) * in_ : 1;
  }
  /** a hand on its way goes round the face, not over it, unless that's where it is going */
  private pastFace(p: V3, t: { R: M3; k: Side; face: V3; near: number }): V3 {
    const r = Math.min(0.2, t.near),
      d = V.sub(p, t.face),
      l = V.len(d);
    if (l >= r) return p;
    return V.add(p, V.mul(V.norm(V.add(V.mul(d, 1 / (l || 1)), mv(t.R, [t.k === "L" ? -0.5 : 0.5, 0.8, -0.2]))), r - l));
  }
  /** the same point, pushed out to `ok` or further */
  private round(p: V3, t: { chest: (x: V3) => V3; R: M3; k: Side }, ok: number): V3 {
    const d = this.depth(p, t);
    if (d >= ok) return p;
    const J = this.j,
      c = t.chest([0, J.waist[1], J.waist[2]]),
      q = mv(tr(t.R), V.sub(p, c)),
      l = Math.max(0.13, Math.hypot(q[0], q[1])),
      // round the front, also when it cuts behind the middle: past the spine it must not flip to the back
      out = V.norm([q[0] / l + (t.k === "L" ? -0.25 : 0.25), Math.max(-0.2, q[1] / l) + 0.5, 0]),
      rx = Math.abs(J.shoulderR?.[0] ?? J.shoulderL[0]) + 0.02;
    return V.add(p, mv(t.R, V.mul(out, (ok - d) * rx)));
  }
  /** the feet. One at a time: the one that is furthest from where the body needs it lets go, swings over and stands again. */
  private steps(dt: number) {
    const F = this.feet as Record<Side, Foot>,
      J = this.j,
      home = (ahead: number): [number, number, number] => {
        const o = mv(tr(this.W0), this.offAt(ahead)),
          far = clamp((this.trip + ahead / this.tripT - 0.55) / 0.25);
        return [o[0] / this.s, o[1] / this.s, this.trip >= 1 ? this.yaw[0] : mix(this.yaw[2] || this.face, this.face, soft(far))];
      },
      at = (k: Side, h: [number, number, number]): [number, number, number] => {
        const [x, y] = rot(J["foot" + k][0], J["foot" + k][1], h[2]);
        return [h[0] + x, h[1] + y, h[2]];
      },
      moving = this.trip < 1,
      v = V.len(this.offV),
      swing = clamp(0.4 - v * 0.11, 0.24, 0.4),
      order = ["L", "R"] as Side[];
    if (this.still) order.forEach((k) => ((F[k].p = at(k, home(0))), (F[k].u = 1)));
    let up: Side | null = null;
    for (const k of order) {
      const f = F[k];
      if (f.u >= 1) continue;
      // still in the air: it can change its mind about where to come down, less and less
      const left = (1 - f.u) * f.dur;
      if (f.u < 0.75) {
        const g = at(k, home(moving ? left + f.dur * 0.55 : 0)),
          e = Math.min(1, dt * 14 * (1 - f.u));
        f.to = [mix(f.to[0], g[0], e), mix(f.to[1], g[1], e), f.to[2] + wrap(g[2] - f.to[2]) * e];
      }
      f.u = Math.min(1, f.u + dt / f.dur);
      const e = jerk(f.u);
      f.p = [mix(f.from[0], f.to[0], e), mix(f.from[1], f.to[1], e), f.from[2] + wrap(f.to[2] - f.from[2]) * e];
      if (f.u >= 1) {
        this.lastFoot = k;
        this.planted = 0;
      } else up = k;
    }
    this.planted += dt;
    if (!up && this.planted > 0.05 && dt) {
      const need = (k: Side) => {
          const g = at(k, home(moving ? swing * 1.55 : 0)),
            p = F[k].p;
          return Math.hypot(g[0] - p[0], g[1] - p[1]) + Math.abs(wrap(g[2] - p[2])) * 0.16;
        },
        L = need("L"),
        R = need("R"),
        least = moving ? 0.09 : 0.03,
        // the first step is taken by the foot on the side they go to, after that they take turns
        side = mv(tr(this.W), this.offV)[0],
        other: Side = this.lastFoot === "L" ? "R" : "L",
        first: Side = this.planted > 0.6 && Math.abs(side) > 0.02 ? (side > 0 ? "R" : "L") : other,
        k: Side | null = (first === "L" ? L : R) > least ? first : Math.max(L, R) > least ? (L > R ? "L" : "R") : null;
      if (k) {
        F[k].from = [...F[k].p];
        F[k].to = at(k, home(moving ? swing * 1.55 : 0));
        F[k].u = 0;
        F[k].dur = swing;
        up = k;
      }
    }
    const O = mv(tr(this.W0), this.off).map((x) => x / this.s),
      out = {} as Record<Side, { f: V3; a: number; toe: number; up: boolean }>;
    for (const k of order) {
      const f = F[k],
        f0 = J["foot" + k],
        [x, y] = rot(f.p[0] - O[0], f.p[1] - O[1], -this.yaw[0]),
        a = wrap(f.p[2] - this.yaw[0]),
        // the body is past this foot, so the heel comes up and it rolls over the ball. That one stays put.
        [, back] = rot(x - f0[0], y - f0[1], -a),
        go = f.u < 1 ? Math.hypot(f.to[0] - f.from[0], f.to[1] - f.from[1]) : 0,
        stand = -clamp((-back - 0.1) / 0.32) * 0.75,
        air = f.u < 1 ? -(Math.sin(Math.PI * Math.min(1, f.u * 1.25)) ** 2) * Math.min(0.4, go) : 0,
        toe = f.u < 1 ? mix(f.heel ?? 0, 0, soft(Math.min(1, f.u * 1.6))) + air : stand;
      if (f.u >= 1) f.heel = stand;
      const ball: V3 = [0, 0.125, -f0[2] + 0.02],
        r = V.sub(ball, mv(euler(0, toe, 0), ball)),
        [rx, ry] = rot(r[0], r[1], a);
      out[k] = {
        f: [x + rx, y + ry, f0[2] + r[2] + (f.u < 1 ? Math.sin(Math.PI * f.u) ** 2 * (0.022 + go * 0.05) : 0)],
        a,
        toe,
        up: f.u < 1,
      };
    }
    return out;
  }
  private armLen(k: Side) {
    const J = this.j;
    return V.len(V.sub(J["elbow" + k], J["shoulder" + k])) + V.len(V.sub(J["hand" + k], J["elbow" + k]));
  }
  /** two bones from S towards T, bending the way they bend at rest */
  private limb(
    s0: V3,
    e0: V3,
    h0: V3,
    S: V3,
    T: V3,
    R: M3,
    pole: V3,
    raised?: V3,
    body?: { chest: (x: V3) => V3; R: M3; k: Side; ok: number; face: V3 } | null,
  ) {
    const a = V.sub(e0, s0),
      b = V.sub(h0, e0),
      la = V.len(a),
      lb = V.len(b),
      off = (x: V3, y: V3) => V.sub(x, V.mul(y, V.dot(x, y))),
      d0 = V.norm(V.sub(h0, s0)),
      bend = off(a, d0);
    const p0 = V.len(bend) > 0.012 ? V.norm(V.add(V.norm(bend), V.mul(off(pole, d0), 0.001))) : V.norm(off(pole, d0));
    let D = V.sub(T, S);
    const l = clamp(V.len(D), Math.abs(la - lb) + 0.01, (la + lb) * 0.999);
    D = V.norm(D);
    const x = (l * l + la * la - lb * lb) / (2 * l),
      y = Math.sqrt(Math.max(0, la * la - x * x));
    let p = off(mv(R, p0), D);
    // a raised hand has its elbow below it, not behind the back
    if (raised) p = V.mix(V.norm(p), V.norm(off(mv(R, raised), D)), clamp((T[2] - S[2] + 0.3) / 0.3));
    p = V.add(p, V.mul(off(mv(R, pole), D), clamp((0.35 - V.len(p)) / 0.35)));
    p = V.norm(p);
    if (body)
      for (let i = 0; i < 3; i++) {
        const E = V.add(S, V.add(V.mul(D, x), V.mul(p, y))),
          in_ = body.ok - this.depth(E, body),
          // the face stays free: the elbow and the forearm keep a head's width away from it, down and to their own side
          f = Math.max(
            ...[E, V.mix(E, V.add(S, V.mul(D, l)), 0.45)].map((q) => clamp((0.21 - V.len(V.sub(q, body.face))) / 0.21)),
          );
        if (in_ < 0.01 && f < 0.01) break;
        const o = body.k === "L" ? -1 : 1;
        if (in_ > 0) p = V.norm(V.add(p, V.mul(off(mv(body.R, [o, 0, -0.2]), D), in_ * 1.6)));
        if (f > 0) p = V.norm(V.add(p, V.mul(off(mv(body.R, [o * 0.8, 0.1, -0.7]), D), f * 2.2)));
      }
    const E = V.add(S, V.add(V.mul(D, x), V.mul(p, y))),
      h = V.add(S, V.mul(D, l)),
      n0 = V.norm(V.cross(d0, p0)),
      n1 = V.norm(V.cross(D, p)),
      turn = (from: V3, to: V3) => mm(frameOf(V.norm(to), n1), tr(frameOf(V.norm(from), n0)));
    return { a: turn(a, V.sub(E, S)), b: turn(b, V.sub(h, E)), e: E, h };
  }
  /** bone i: turn by R around `from`, which lands on `to` */
  private bone(i: number, R: M3, from: V3, to: V3) {
    const Q = mm(this.W, R),
      s = this.s,
      p = this.out(V.sub(to, mv(R, from)));
    this.bones.set(
      [Q[0] * s, Q[1] * s, Q[2] * s, 0, Q[3] * s, Q[4] * s, Q[5] * s, 0, Q[6] * s, Q[7] * s, Q[8] * s, 0, ...p, 1],
      i * 16,
    );
  }
  /** put a thing on bone i, its origin at the point p of the body */
  onBone(i: number, p: V3, part: Part) {
    const b = this.bones.subarray(i * 16, i * 16 + 16),
      R = [b[0], b[1], b[2], b[4], b[5], b[6], b[8], b[9], b[10]];
    part.set(R, V.add(mv(R, p), [b[12], b[13], b[14]]));
  }
  /** for the ones who go somewhere: the body's frame, as three columns, and where it is */
  ride(R: number[], p: V3) {
    this.o = p;
    this.W = R;
  }
}
/** the share of a bend that the hips take, and how far a lean goes before a step has to do the rest */
const HIPS = 0.34,
  LEAN = 0.27;
const hipYaw = (R: M3) => Math.atan2(R[1], R[0]);

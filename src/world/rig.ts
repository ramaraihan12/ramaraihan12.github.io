/* eslint-disable @typescript-eslint/no-explicit-any -- the baked files describe themselves in JSON */
/**
 * People. The bake gives each person fifteen bones (scripts/world/sdf.py, BONES) and the light they stand in.
 * Left alone, a person breathes, shifts their weight, looks around and settles their hands, each on a clock of their own.
 * A place asks for more through c.person(name): look(), reach(), do(), habits().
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
const jerk = (u: number) => u * u * u * (10 - 15 * u + 6 * u * u);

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
type Arm = { from: V3; to: V3 | (() => V3) | null; u: number; dur: number; at: V3; w: number; fid: V3; fidTo: V3 };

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
  private head = [0, 0, 0, 0]; // yaw, pitch, and their speeds
  private lean: V3 = [0, 0, 0];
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
          w: 0,
          fid: [0, 0, 0],
          fidTo: [0, 0, 0],
        };
    this.nextShift = this.clock + this.r() * 7;
    this.nextLook = this.clock + this.r() * 5;
    this.nextHabit = this.clock + 2 + this.r() * 8;
    this.nextFid = this.clock + 3 + this.r() * 6;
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
  /** a look of a second or two at something that just happened */
  glance(p: V3, s = 1.6) {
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
    a.from = [...a.at];
    a.to = p;
    a.u = 0;
    const goal = p ? this.inn(typeof p === "function" ? p() : p) : this.j["hand" + k];
    a.dur = this.still ? 0.001 : (0.3 + V.len(V.sub(goal, a.at)) * 0.85) / pace;
  }
  /** shuffle over to a point of the floor, null for back where they belong. For people whose legs are out of sight. */
  go(p: V3 | null, pace = 1) {
    this.from = this.off;
    this.dest = p ? [p[0] - this.base[0], p[1] - this.base[1], 0] : [0, 0, 0];
    this.trip = 0;
    this.tripT = this.still ? 0.001 : Math.max(0.25, V.len(V.sub(this.dest, this.from)) / (0.85 * pace));
  }
  /** several moves, one after another. A new list replaces the old one. */
  do(list: Move[]) {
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
      if (a && this.trip < 1) a.dur = Math.max(a.dur, this.tripT);
      if (m.look !== undefined) this.eyes = m.look;
      this.hold = (this.arms[this.cur]?.dur ?? 0) + (m.hold ?? 0.05);
      this.busy = true;
      this.fired = false;
    } else if (this.idle) this.eyes = undefined;
    if (!still && c > this.nextHabit && this.list.length && this.idle && dt) {
      let k = Math.floor(this.r() * this.list.length);
      if (k === this.lastHabit) k = (k + 1) % this.list.length;
      this.lastHabit = k;
      this.do(this.list[k]());
      this.nextHabit = c + 7 + this.r() * 9;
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
    // a few steps sideways: the weight rocks over each foot
    let rock = 0;
    if (this.trip < 1) {
      this.trip = Math.min(1, this.trip + dt / this.tripT);
      const e = still ? 1 : this.trip * this.trip * (3 - 2 * this.trip),
        far = V.len(V.sub(this.dest, this.from));
      this.off = V.mix(this.from, this.dest, e);
      this.o = V.add(this.base, this.off);
      rock = Math.sin((e * far * Math.PI) / 0.27) * Math.sin(Math.PI * this.trip);
    }
    // hips
    const H0: V3 = [J.waist[0], J.waist[1], J.waist[2] - 0.1];
    let hipP: V3 = sit
        ? [sh * 0.006, 0, 0]
        : [sh * 0.026 + rock * 0.018, 0.004 * n1(0.37, 5), -Math.abs(sh) * 0.006 + Math.abs(rock) * 0.012],
      hipR = sit ? I3 : euler(0, 0, -sh * 0.022 - rock * 0.04),
      twist = 0,
      gait = 0;
    if (walk) {
      gait = (((walk.d / walk.stride) % 1) + 1) % 1;
      const w = gait * 2 * Math.PI;
      hipP = [Math.sin(w + 0.35) * 0.021, 0.008 * Math.sin(w * 2 + 0.6), -0.028 + 0.017 * Math.cos(2 * (w - 1.75))];
      hipR = euler(Math.cos(w) * 0.1, -0.02, Math.sin(w + 0.2) * 0.045);
      twist = -Math.cos(w - 0.12) * 0.115;
    }
    const A = (x: V3): V3 => V.add(V.add(mv(hipR, V.sub(x, H0)), H0), hipP);
    // eyes first, then the head, then a little of the chest
    if (this.seeT > 0) this.seeT -= dt;
    const eyes = typeof this.eyes === "function" ? this.eyes() : this.eyes,
      see = this.seeT > 0 ? this.see : (eyes ?? this.want);
    let yaw: number, pitch: number;
    if (see) {
      const d = V.sub(this.inn(see), J.skull);
      yaw = clamp(-Math.atan2(d[0], d[1]), -1.15, 1.15);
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
        h[i + 2] += ((g - h[i]) * 34 - h[i + 2] * 10.5) * dt;
        h[i] += h[i + 2] * dt;
      }
    // how far the reach pulls the body along
    let L: V3 = [0, 0, 0];
    for (const k of ["L", "R"] as Side[]) {
      const a = this.arms[k];
      if (!a) continue;
      const to = a.to ? this.inn(typeof a.to === "function" ? a.to() : a.to) : null;
      a.w += ((to ? 1 : 0) - a.w) * (still ? 1 : Math.min(1, dt * 5));
      if (to) {
        const S = J["shoulder" + k],
          d = V.sub(to, S),
          far = V.len(d) - this.armLen(k) * 0.86;
        if (far > 0) L = V.add(L, V.mul(V.norm(d), Math.min(far, 0.34)));
      }
    }
    this.lean = V.mix(this.lean, L, still ? 1 : Math.min(1, dt * 4.5));
    const T = J.neck[2] - J.waist[2],
      nod = this.nodT < 0.9 ? Math.sin((this.nodT / 0.9) * Math.PI * 2) * 0.12 * (1 - this.nodT / 0.9) : 0;
    this.nodT += dt;
    const cR = mm(
        hipR,
        euler(
          h[0] * 0.2 + twist - hipYaw(hipR) + this.lean[0] * -0.5,
          -this.lean[1] / T - 0.012 + breath * 0.016 + 0.008 * n1(0.53, 4) - (walk ? 0.045 : 0),
          this.lean[0] / T + sh * (sit ? 0.035 : 0.045) - (walk ? Math.sin(gait * 6.283 + 0.2) * 0.05 : 0),
        ),
      ),
      cP = V.add(A(J.waist), [0, 0, Math.max(0, this.lean[2]) * 0.22]),
      B = this.bones;
    const chest = (x: V3): V3 => V.add(mv(cR, V.sub(x, J.waist)), cP);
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
      this.nextFid = c + 2.5 + this.r() * 6;
      const a = this.arms[this.r() < 0.5 ? "L" : "R"];
      if (a) a.fidTo = [(this.r() - 0.5) * 0.034, (this.r() - 0.5) * 0.03, this.r() * 0.006];
    }
    let i = 3;
    for (const k of ["L", "R"] as Side[]) {
      const a = this.arms[k];
      if (a) {
        const rest = J["hand" + k],
          free = walk && rest[2] < J.waist[2] + 0.12,
          planted = !walk && rest[1] > 0.14;
        a.fid = V.mix(a.fid, a.fidTo, Math.min(1, dt * 3));
        // a hand that rests on something stays there; one that hangs goes with the body
        let g = planted ? V.add(rest, a.fid) : chest(rest);
        if (free) {
          const w = gait * 2 * Math.PI + (k === "R" ? Math.PI : 0),
            s = Math.cos(w - 0.15);
          g = V.add(chest([rest[0], rest[1] - 0.02, rest[2]]), [Math.abs(s) * -0.012, s * 0.17, 0.05 * s * s + 0.02 * s]);
        }
        if (this.meta.rig.tail && !still) {
          const w = Math.sin(c * 0.9 + this.rnd0) * 0.5 + 0.5;
          g = V.add(rest, [Math.sin(c * 2.3) * 0.045 * w, Math.cos(c * 1.7) * 0.02 * w, 0.02 * w * (1 + Math.sin(c * 3.1))]);
        }
        const to = a.to ? this.inn(typeof a.to === "function" ? a.to() : a.to) : g;
        a.u = Math.min(1, a.u + dt / a.dur);
        const e = still ? 1 : jerk(a.u);
        a.at = V.mix(a.from, to, e);
        a.at[2] += Math.sin(Math.PI * e) * 0.16 * Math.min(0.5, V.len(V.sub(to, a.from)));
        if (!a.to && a.u >= 1) a.at = [...g];
        const S = chest(J["shoulder" + k]),
          lim = this.limb(
            J["shoulder" + k],
            J["elbow" + k],
            rest,
            S,
            a.at,
            cR,
            [k === "L" ? -0.35 : 0.35, -0.7, -0.6],
            [k === "L" ? -0.6 : 0.6, 0.35, -0.9],
          );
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
  private armLen(k: Side) {
    const J = this.j;
    return V.len(V.sub(J["elbow" + k], J["shoulder" + k])) + V.len(V.sub(J["hand" + k], J["elbow" + k]));
  }
  /** two bones from S towards T, bending the way they bend at rest */
  private limb(s0: V3, e0: V3, h0: V3, S: V3, T: V3, R: M3, pole: V3, raised?: V3) {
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
    if (V.len(p) < 0.15) p = V.add(p, off(mv(R, pole), D));
    p = V.norm(p);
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
const hipYaw = (R: M3) => Math.atan2(R[1], R[0]);

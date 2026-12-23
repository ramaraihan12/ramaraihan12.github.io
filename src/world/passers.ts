/** The evening's traffic: a bebek now and then, and someone walking home under an umbrella. Nobody comes between a held
 * camera and what it looks at: see lane() in index.ts for where the bike may ride. */
import type { Mesh, Sprites } from "./gfx";
import { clamp, mix, V, type V3 } from "./math";
import { euler, mul3, Part, Person, turn3 } from "./rig";

type Thing = { part: Part; mesh: Mesh };
export type Things = Record<string, Thing>;
const RW = 0.285,
  AXLE = 0.62,
  SEAT = -0.2,
  SPEED = 7.2;

export class Passers {
  bikeY = 56;
  bikeX = 1.42;
  walkY = 15;
  private vx = 0;
  private lean = 0;
  private gone = 0;
  private went = 0;
  /** nobody comes or goes while you look: the walker leaves the street, and is back in it, only out of the picture */
  private away = 0;
  /** speed along the road */
  private f = SPEED;
  private sag = 0;
  private vf = 0;
  private bend: [number, number, number, number] = [0, 0, 0, 0];
  private seen = 9;
  private R = euler(0, 0, 0);
  constructor(
    private T: Things,
    private still: boolean,
  ) {}
  private get rider() {
    return this.T.rider.part as Person;
  }
  private get walker() {
    return this.T.walker.part as Person;
  }
  get lamp(): V3 {
    return V.add([this.bikeX, this.bikeY, 0], turn3(this.R, [0.5, 0, 0.98]));
  }
  get bikeNear() {
    return this.bikeY > -40 && this.bikeY < 92;
  }
  reset() {
    this.bikeY = 56;
    this.walkY = 15;
    this.away = 0;
  }
  /** lane: the x the bike should be in; hold: it slows to a crawl until it's there; walk: is the walker wanted;
   *  sees: is something about as big as a person, standing there, in the picture */
  step(
    dt: number,
    t: number,
    lane: number,
    hold: boolean,
    walk: boolean,
    camY: number,
    sees: (p: V3) => boolean = (p) => p[1] > camY,
  ) {
    if (this.still) {
      this.bikeY = 1e9;
      this.walkY = 13;
      this.walker.ride([-1, 0, 0, 0, -1, 0, 0, 0, 1], [2.78, 13, 0]);
      this.walker.step(0, { d: 0.12, stride: 1.12, speed: 0 });
      this.umbrella(0);
      return;
    }
    // ---- the bike. It steers toward its lane like a bike: sideways speed first, and it leans into that.
    const far = Math.abs(this.bikeY - camY) > 60,
      v = hold ? 1.5 : SPEED;
    this.f += (v - this.f) * Math.min(1, dt * 2.2);
    if (far) this.bikeX = lane;
    const wantV = far ? 0 : clamp((lane - this.bikeX) * 1.7, -1.9, 1.9) * Math.min(1, this.f / 1.5),
      ax = clamp((wantV - this.vx) * 3.2, -3.4, 3.4);
    this.vx += ax * dt;
    this.bikeX += this.vx * dt;
    this.bikeY -= this.f * dt;
    this.gone += this.f * dt;
    if (this.bikeY < -234) {
      this.bikeY = 96;
      this.vx = 0;
    }
    if (this.bikeNear) this.ride(dt, t, ax);
    // ---- the walker
    const sp = 0.92 + 0.05 * Math.sin(t * 0.31);
    this.walkY -= dt * sp;
    this.went += dt * sp;
    if (this.away) {
      this.away += dt;
      const from = walk && this.away > 4 ? [15, 24, 34, 80].find((y) => y > camY - 20 && !sees([2.78, y, 1])) : undefined;
      if (from !== undefined) {
        this.walkY = from;
        this.away = 0;
      }
    } else if ((!walk || this.walkY < -16) && !sees([2.78, this.walkY, 1])) this.away = 0.001;
    if (!this.away) {
      const w = this.walker;
      this.seen += dt;
      if (this.seen > 14 && Math.abs(this.bikeY - this.walkY) < 9) {
        this.seen = 0;
        w.glance([this.bikeX, this.bikeY - 2, 1.1], 1.8);
      }
      w.ride([-1, 0, 0, 0, -1, 0, 0, 0, 1], [2.78 + 0.05 * Math.sin(t * 0.23), this.walkY, 0]);
      w.step(dt, { d: this.went, stride: 1.12, speed: sp });
      this.umbrella(dt);
    }
  }
  private ride(dt: number, t: number, ax: number) {
    const a = Math.atan2(this.vx, Math.max(2, this.f)),
      x: V3 = [Math.sin(a), -Math.cos(a), 0],
      y: V3 = [Math.cos(a), Math.sin(a), 0],
      // it leans into the turn, and wanders a little the rest of the time
      want = -Math.atan(ax / 9.8) * 1.25 + 0.022 * Math.sin(t * 1.1) + 0.012 * Math.sin(t * 2.7 + 1);
    this.lean += (want - this.lean) * Math.min(1, dt * 5);
    const c = Math.cos(this.lean),
      s = Math.sin(this.lean),
      yl: V3 = [y[0] * c, y[1] * c, s],
      zl: V3 = [-y[0] * s, -y[1] * s, c],
      ground: V3 = [this.bikeX, this.bikeY, 0],
      G = [...x, ...yl, ...zl],
      // springs: the road's small bumps, and the nose dips under the brake
      d = this.gone,
      rough = 0.006 * Math.sin(d * 1.9) + 0.004 * Math.sin(d * 4.3 + 1) + (Math.sin(d * 0.41) > 0.985 ? 0.02 : 0);
    this.vf += ((rough - this.sag) * 160 - this.vf * 13) * dt;
    this.sag += this.vf * dt;
    const nose = -this.vf * 0.05 - (SPEED - this.f) * 0.004;
    const B = mul3(G, [Math.cos(nose), 0, Math.sin(nose), 0, 1, 0, -Math.sin(nose), 0, Math.cos(nose)]),
      O = V.add(ground, V.mul(zl, this.sag));
    this.R = B;
    const T = this.T;
    T.bike.part.set(B, O);
    T.flaps.part.set(B, O);
    const th = this.gone / RW,
      spin = [Math.cos(th), 0, -Math.sin(th), 0, 1, 0, Math.sin(th), 0, Math.cos(th)],
      W = mul3(G, spin);
    T.wheelF.part.set(W, V.add(ground, turn3(G, [AXLE, 0, RW])));
    T.wheelB.part.set(W, V.add(ground, turn3(G, [-AXLE, 0, RW])));
    const r = this.rider;
    r.ride([-B[3], -B[4], -B[5], B[0], B[1], B[2], B[6], B[7], B[8]], V.add(O, turn3(B, [SEAT, 0, 0])));
    r.step(dt);
    r.onBone(2, r.meta.rig.skull, T.visor.part);
  }
  /** the umbrella hangs from the hand and lags behind it: two small springs, and the wind */
  private umbrella(dt: number) {
    const b = this.bend,
      h = this.walker.hand("R"),
      g = (this.went / 1.12) * Math.PI * 2,
      w = this.went * 0.9;
    const wx = this.still ? 0 : 0.055 * Math.sin(g + 0.8) + 0.05 * Math.sin(w * 0.7) + 0.035 * Math.sin(w * 1.9 + 2),
      wy = this.still ? 0.06 : 0.07 + 0.03 * Math.sin(2 * g + 0.5) + 0.05 * Math.sin(w * 0.53 + 1);
    b[2] += ((wx - b[0]) * 42 - b[2] * 6) * dt;
    b[0] += b[2] * dt;
    b[3] += ((wy - b[1]) * 42 - b[3] * 6) * dt;
    b[1] += b[3] * dt;
    this.T.umbrella.part.set(mul3([-1, 0, 0, 0, -1, 0, 0, 0, 1], euler(0.2, -b[1], b[0])), h);
  }
  /** the beam in the rain, the tail light, and what the tyres throw up */
  lights(S: Sprites, t: number, cam: V3, small: boolean) {
    if (!(this.bikeY > -34 && this.bikeY < 90)) return;
    const near = (p: V3) => clamp((V.len(V.sub(p, cam)) - 1.2) / 2.5),
      B = this.R,
      at = (x: number, y: number, z: number) => V.add([this.bikeX, this.bikeY, 0], turn3(B, [x, y, z])),
      L = this.lamp;
    S.put(L, 0.75, [1, 0.9, 0.68], 1.15 * near(L));
    const n = small ? 5 : 9;
    for (let i = 0; i < n; i++) {
      const d = 0.5 + (i * 6) / n,
        p = V.add(L, turn3(B, [d, 0, -0.085 * d]));
      S.put(p, 0.16 + d * 0.17, [1, 0.88, 0.66], (0.42 / (1 + d * 0.5)) * near(p), 1, (i * 0.37 + t * 0.9) % 1);
      S.put(p, 0.12 + d * 0.15, [1, 0.88, 0.66], (0.11 / (1 + d * 0.4)) * near(p));
    }
    const q = at(-0.86, 0, 0.75);
    S.put(q, 0.34, [1, 0.07, 0.03], 1.1 * near(q));
    // spray: it leaves the tyre fast, hangs, and stays behind
    const k = clamp(this.f / SPEED),
      m = small ? 6 : 12;
    for (let i = 0; i < m * 2 && k > 0.2; i++) {
      const rear = i < m,
        u = (t * 1.9 + i * 0.618) % 1,
        sd = Math.sin(i * 12.9 + Math.floor(t * 1.9 + i * 0.618) * 7.1),
        p = at(
          (rear ? -0.86 : 0.4) - u * (rear ? 1.5 : 0.8),
          sd * (0.05 + u * 0.34),
          0.05 + (rear ? 0.62 : 0.3) * u * (1.25 - u),
        ),
        a = (1 - u) * Math.min(1, u * 8) * k * near(p),
        red = rear ? mix(1, 0.25, u) : 0;
      S.put(p, 0.07 + u * 0.26, [0.5 + red * 0.55, 0.5 - red * 0.2, 0.52 - red * 0.24], a * 0.26, 1, i * 0.29);
      if (i % 2)
        S.put(V.add(p, [sd * 0.05, 0, 0.05]), 0.008, [0.8 + red * 0.3, 0.75 - red * 0.35, 0.72 - red * 0.35], a * 1.3, 2);
    }
  }
  /** what to draw, and what lights it */
  draw(put: (T: Thing, wind: V3, bike: boolean) => void, borrow: (p: V3) => void) {
    const T = this.T;
    if (!this.away) {
      borrow([2.78, this.walkY, 1.3]);
      put(T.walker, [0, 0, 0], false);
      put(T.umbrella, [0, 0, 0], false);
    }
    if (this.bikeY > -34 && this.bikeY < 92) {
      borrow([this.bikeX, this.bikeY, 1]);
      const k = this.f / SPEED,
        w: V3 = [-this.vx * 0.05, 0.1 * k, 0.05 * k];
      for (const n of ["bike", "wheelF", "wheelB", "rider", "visor"]) put(T[n], [0, 0, 0], true);
      put(T.flaps, w, true);
    }
  }
}

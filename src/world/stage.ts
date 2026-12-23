import { Batch, boxGeo, Reader } from "./gfx";
import { clamp, V, type V3 } from "./math";
import type { Ctx, Painter } from "./view";
/**
 * Things that move indoors. The world lights its loose boxes by the four lamps nearest the camera, which out on the road are
 * street lamps. A stage draws its own boxes and people right after them, with the room's own lamps. In the view:
 *   stage.begin() first in step(), then put things; draw: (d) => stage.draw(d); dispose() with the rest.
 */
/** seven strokes: top, right top, right bottom, foot, left bottom, left top, middle */
const SEG: Record<string, string> = {
  "0": "abcdef",
  "1": "bc",
  "2": "abged",
  "3": "abgcd",
  "4": "fgbc",
  "5": "afgcd",
  "6": "afgedc",
  "7": "abc",
  "8": "abcdefg",
  "9": "abcdfg",
  A: "abcefg",
  "-": "g",
};
export class Stage {
  boxes: Batch;
  extra: ((mirror: boolean) => void)[] = [];
  /** how bright the room's lamps are right now, 0..1, and what is left without them */
  k = 1;
  rest: V3 = [0, 0, 0];
  constructor(
    private c: Ctx,
    max: number,
    private lamps: [V3, V3][],
    private sky = 0.5,
  ) {
    this.boxes = new Batch(c.g, boxGeo(), max);
  }
  /** call first in step(): what isn't put again this frame is gone */
  begin() {
    this.boxes.reset();
  }
  /** facade space to the street: u along the wall, d out of it, z up */
  at = (u: number, d: number, z: number): V3 => {
    const { side, y } = this.c.plot;
    return [side * (4.7 - d), y + u, z];
  };
  dir = (u: number, d: number, z: number): V3 => [-this.c.plot.side * d, u, z];
  /** a box square to the facade, sizes in u, d and z */
  box(u: number, d: number, z: number, su: number, sd: number, sz: number, col: V3, e = 0) {
    this.boxes.box(this.at(u, d, z), [sd, su, sz], col, e);
  }
  /** seven-stroke letters around a middle point. r and up are unit vectors as the reader sees them */
  digits(text: string, mid: V3, r: V3, up: V3, h: number, col: V3, e: number, bold = 0.17, gap = 0.36) {
    const w = h * 0.52,
      t = h * bold,
      n = V.cross(r, up),
      step = w + h * gap,
      x0 = (-(text.length - 1) * step) / 2;
    [...text].forEach((ch, i) => {
      for (const s of SEG[ch] ?? "") {
        const flat = "adg".includes(s),
          x = x0 + i * step + ("bc".includes(s) ? w / 2 : "ef".includes(s) ? -w / 2 : 0),
          y = s === "a" ? h / 2 : s === "d" ? -h / 2 : s === "g" ? 0 : "bf".includes(s) ? h / 4 : -h / 4;
        this.boxes.put(
          V.mul(r, flat ? w * 0.9 : t),
          V.mul(up, flat ? t : h * 0.46),
          V.mul(n, 0.006),
          V.add(mid, V.add(V.mul(r, x), V.mul(up, y))),
          col,
          e,
        );
      }
    });
  }
  draw(d: Painter) {
    d.room(
      this.lamps.map(([at, col]) => [at, V.add(V.mul(col, this.k), this.rest)]),
      this.sky,
    );
    this.boxes.draw();
    this.extra.forEach((f) => f(d.mirror));
  }
  dispose() {
    this.boxes.free();
  }
}

export type Pose = {
  body: string;
  head: string;
  shirt: V3;
  legs: V3;
  veil: V3;
  at: V3;
  /** which way they face in facade space: 0 is the street */
  yaw: number;
  /** degrees of the walk, in radians, and how wide the steps are */
  phase: number;
  stride: number;
  /** turns the head, and tips it: down is negative */
  look: number;
  nod: number;
  /** forearms, turned up at the elbow */
  left: number;
  right: number;
  /** 0..1, how full the lungs are */
  breath: number;
  /** the whole upper body, sideways and forward */
  lean: number;
  bow: number;
  /** nothing much is going on: a look now and then is enough */
  calm: boolean;
};
type Part = {
  p: Float32Array;
  n: Float32Array;
  id: Uint8Array;
  leg: Uint8Array;
  ix: Uint16Array | Uint32Array;
};
const HIP = 0.88,
  KNEE = 0.475;
/** where the elbows are and where the slip is held, in the body's own frame */
const ELBOW = { sit: [0.05, 0.755], stand: [0.05, 1.145] } as const;
export function grip(o: Pose): V3 {
  const [y, z] = ELBOW[o.body as "sit" | "stand"],
    one = Math.abs(o.right - o.left) > 0.2,
    a = Math.max(o.left, o.right) + 0.05,
    l = o.body === "sit" ? 0.1 : 0.5;
  return [
    (one ? (o.right > o.left ? 0.075 : -0.075) : 0) + (l + 0.3) * o.lean,
    y + 0.32 * Math.cos(a) + (l + 0.3) * o.bow * 0.6,
    z + 0.32 * Math.sin(a) + 0.006 * o.breath,
  ];
}
/** People out of one packed file: a body and a head each, all of them in a single draw call. */
export class Crowd {
  ready = false;
  private parts: Record<string, Part> = {};
  private pal: V3[] = [];
  private maxV = 0;
  private maxI = 0;
  private vao!: WebGLVertexArrayObject;
  private shade!: WebGLVertexArrayObject;
  private bufs: WebGLBuffer[] = [];
  private xyz!: Float32Array;
  private who: (unknown[] | null)[] = [];
  private seen: (number[] | null)[] = [];
  private spots: V3[] = [];
  private dead = false;
  constructor(
    private c: Ctx,
    pack: string,
    private stage: Stage,
    private slots: number,
  ) {
    void this.open(pack);
    stage.extra.push((m) => this.draw(m));
  }
  private async open(pack: string) {
    const bin = Uint8Array.from(atob(pack), (x) => x.charCodeAt(0)),
      raw = await new Response(new Blob([bin]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
    if (this.dead || this.c.g.gl.isContextLost()) return;
    const r = new Reader(new Uint8Array(raw));
    this.pal = r.meta.pal;
    for (const k in r.meta.m) {
      const [n, i, lo, hi] = r.meta.m[k],
        q = r.get(n, 3, true),
        a = r.get(n, 1, false),
        ix = r.index(i),
        p = new Float32Array(n * 3),
        nn = new Float32Array(n * 3);
      for (let j = 0; j < n * 3; j++) p[j] = lo[j % 3] + (q[j] / 65535) * (hi[j % 3] - lo[j % 3]);
      for (let j = 0; j < i; j += 3) {
        const [x, y, z] = [ix[j] * 3, ix[j + 1] * 3, ix[j + 2] * 3],
          e: V3 = [p[y] - p[x], p[y + 1] - p[x + 1], p[y + 2] - p[x + 2]],
          f: V3 = [p[z] - p[x], p[z + 1] - p[x + 1], p[z + 2] - p[x + 2]],
          m = V.cross(e, f);
        for (const o of [x, y, z]) for (let w = 0; w < 3; w++) nn[o + w] += m[w];
      }
      for (let j = 0; j < n; j++) {
        const l = Math.hypot(nn[j * 3], nn[j * 3 + 1], nn[j * 3 + 2]) || 1;
        for (let w = 0; w < 3; w++) nn[j * 3 + w] /= l;
      }
      this.parts[k] = {
        p,
        n: nn,
        id: a.map((v) => v & 31) as Uint8Array,
        leg: a.map((v) => v >> 5) as Uint8Array,
        ix,
      };
    }
    const most = (f: (p: Part) => number, heads: boolean) =>
      Math.max(...Object.entries(this.parts).flatMap(([k, p]) => ((k === "sit" || k === "stand") !== heads ? [f(p)] : [0])));
    this.maxV = most((p) => p.id.length, false) + most((p) => p.id.length, true);
    this.maxI = most((p) => p.ix.length, false) + most((p) => p.ix.length, true);
    this.make();
    this.ready = true;
  }
  private make() {
    const g = this.c.g,
      gl = g.gl,
      N = this.slots * this.maxV;
    this.xyz = new Float32Array(this.maxV * 6);
    this.vao = g.vao(() => {
      const a = g.vbo(N * 24, gl.DYNAMIC_DRAW);
      for (const k of [0, 1]) {
        gl.enableVertexAttribArray(k);
        gl.vertexAttribPointer(k, 3, gl.FLOAT, false, 24, k * 12);
      }
      const b = g.vbo(N * 16, gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(6);
      gl.vertexAttribPointer(6, 4, gl.FLOAT, false, 0, 0);
      const i = g.vbo(new Uint32Array(this.slots * this.maxI), gl.DYNAMIC_DRAW, gl.ELEMENT_ARRAY_BUFFER);
      this.bufs = [a, b, i];
    });
    // a soft dark disc for the floor under each pair of feet
    const v: number[] = [],
      S = 18;
    for (let i = 0; i < S; i++)
      for (const [a, r] of [
        [0, 0],
        [i, 1],
        [i + 1, 1],
      ]) {
        const q = (a / S) * 6.28318,
          k = r ? 1 : 0.34;
        v.push(Math.cos(q) * r, Math.sin(q) * r, 0, 0, 0, 1, k, k, k, 1);
      }
    this.shade = g.vao(() => {
      this.bufs.push(g.vbo(new Float32Array(v)));
      (
        [
          [0, 3, 0],
          [1, 3, 12],
          [6, 4, 24],
        ] as const
      ).forEach(([l, n, o]) => {
        gl.enableVertexAttribArray(l);
        gl.vertexAttribPointer(l, n, gl.FLOAT, false, 40, o);
      });
    });
  }
  /** someone in slot i, or nobody */
  put(i: number, o: Pose | null) {
    if (!this.ready) return;
    const g = this.c.g,
      gl = g.gl,
      key = o && [o.body, o.head, o.shirt, o.legs, o.veil],
      was = this.who[i] ?? null,
      list = o ? [this.parts[o.body], this.parts[o.head]] : [];
    if (key ? !was || key.some((x, j) => x !== was[j]) : was) {
      this.who[i] = key;
      this.seen[i] = null;
      const ix = new Uint32Array(this.maxI),
        col = new Float32Array(this.maxV * 4);
      let v = 0,
        n = 0;
      for (const p of list) {
        for (let j = 0; j < p.ix.length; j++) ix[n++] = p.ix[j] + v + i * this.maxV;
        for (let j = 0; j < p.id.length; j++, v++) {
          const d = p.id[j];
          col.set(d === 2 ? o!.shirt : d === 3 ? o!.legs : d === 4 ? o!.veil : this.pal[d], v * 4);
        }
      }
      gl.bindVertexArray(null);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.bufs[2]);
      gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER, i * this.maxI * 4, ix);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.bufs[1]);
      gl.bufferSubData(gl.ARRAY_BUFFER, i * this.maxV * 16, col);
    }
    if (!o) return;
    const at = [...o.at, o.yaw, o.phase, o.stride, o.look, o.nod, o.left, o.right, o.breath, o.lean, o.bow],
      old = this.seen[i];
    this.spots[i] = o.at;
    if (old && ((o.calm && (g.frameNo + i) % (this.c.small ? 4 : 2)) || at.every((x, j) => Math.abs(x - old[j]) < 0.0005)))
      return;
    this.seen[i] = at;
    const X = this.xyz,
      s = Math.sin(o.yaw),
      c = Math.cos(o.yaw),
      side = this.c.plot.side,
      y0 = this.c.plot.y,
      sits = o.body === "sit",
      neck = sits ? 1.0 : 1.4,
      waist = sits ? 0.5 : 0.92,
      [ey, ez] = ELBOW[sits ? "sit" : "stand"],
      arm = [o.left, o.right].map((x) => [Math.sin(x), Math.cos(x)]),
      ns = Math.sin(o.nod),
      nc = Math.cos(o.nod);
    let v = 0;
    list.forEach((p, k) => {
      const hs = Math.sin(o.look),
        hc = Math.cos(o.look);
      for (let j = 0; j < p.id.length; j++, v++) {
        let [x, y, z] = [p.p[j * 3], p.p[j * 3 + 1], p.p[j * 3 + 2]],
          [a, b, e] = [p.n[j * 3], p.n[j * 3 + 1], p.n[j * 3 + 2]];
        if (k) {
          // tips about the top of the neck, then turns
          const q = z - 0.09;
          if (z > 0.02) {
            [y, z] = [y * nc - q * ns, 0.09 + y * ns + q * nc];
            [b, e] = [b * nc - e * ns, b * ns + e * nc];
          }
          [x, y] = [x * hc - y * hs, x * hs + y * hc];
          [a, b] = [a * hc - b * hs, a * hs + b * hc];
          z += neck;
        } else if (p.leg[j] === 3) {
          const [as, ac] = arm[x > 0 ? 1 : 0],
            q = z - ez,
            f = y - ey;
          [y, z] = [ey + f * ac - q * as, ez + f * as + q * ac];
          [b, e] = [b * ac - e * as, b * as + e * ac];
        } else if (p.leg[j] && o.stride) {
          const ph = o.phase + (p.leg[j] === 2 ? Math.PI : 0),
            w = Math.sin(ph) * o.stride,
            // the knee gives while the leg swings forward
            bend = -Math.max(0, Math.cos(ph - 0.35)) * o.stride * 2.1 * clamp((KNEE + 0.06 - z) / 0.12);
          if (bend) {
            const n = Math.sin(bend),
              m = Math.cos(bend),
              r = z - KNEE;
            [y, z] = [y * m - r * n, KNEE + y * n + r * m];
            [b, e] = [b * m - e * n, b * n + e * m];
          }
          const ws = Math.sin(w),
            wc = Math.cos(w),
            q = z - HIP;
          [y, z] = [y * wc - q * ws, HIP + y * ws + q * wc];
          [b, e] = [b * wc - e * ws, b * ws + e * wc];
        }
        // breath and balance move everything above the waist
        const over = clamp((z - waist) / 0.12) * (z - waist);
        if (over > 0) {
          if (!k && p.leg[j] < 3) y *= 1 + o.breath * 0.05 * clamp((z - waist - 0.1) * 5);
          x += over * o.lean;
          y += over * o.bow;
          z += o.breath * 0.006 * clamp(over * 3);
        }
        const u = x * c - y * s + o.at[0],
          d = x * s + y * c + o.at[1];
        X[v * 6] = side * (4.7 - d);
        X[v * 6 + 1] = y0 + u;
        X[v * 6 + 2] = z + o.at[2];
        X[v * 6 + 3] = -side * (a * s + b * c);
        X[v * 6 + 4] = a * c - b * s;
        X[v * 6 + 5] = e;
      }
    });
    gl.bindBuffer(gl.ARRAY_BUFFER, this.bufs[0]);
    gl.bufferSubData(gl.ARRAY_BUFFER, i * this.maxV * 24, X, 0, v * 6);
  }
  private still(o: V3, r: number) {
    const gl = this.c.g.gl;
    gl.vertexAttrib4f(2, r, 0, 0, 0);
    gl.vertexAttrib4f(3, 0, r, 0, 0);
    gl.vertexAttrib4f(4, 0, 0, r, 0);
    gl.vertexAttrib4f(5, o[0], o[1], o[2], 1);
  }
  private draw(mirror: boolean) {
    if (!this.ready || (mirror && this.c.small)) return;
    const { g } = this.c,
      gl = g.gl,
      u = g.P.dyn.u;
    gl.uniform1i(u("uKind"), 0);
    gl.bindVertexArray(this.vao);
    this.still([0, 0, 0], 1);
    gl.drawElements(gl.TRIANGLES, this.slots * this.maxI, gl.UNSIGNED_INT, 0);
    if (mirror || g.ldr) return;
    gl.uniform3fv(u("uC1"), new Float32Array(12));
    gl.uniform3f(u("uSkyL"), 0, 0, 0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ZERO, gl.SRC_COLOR);
    gl.depthMask(false);
    gl.bindVertexArray(this.shade);
    this.who.forEach((k, i) => {
      if (!k) return;
      const p = this.spots[i];
      this.still(this.stage.at(p[0], p[1], p[2] + 0.008), 0.34);
      gl.drawArrays(gl.TRIANGLES, 0, 54);
    });
    gl.depthMask(true);
    gl.disable(gl.BLEND);
  }
  dispose() {
    this.dead = true;
    if (!this.ready) return;
    const gl = this.c.g.gl;
    this.bufs.forEach((b) => gl.deleteBuffer(b));
    gl.deleteVertexArray(this.vao);
    gl.deleteVertexArray(this.shade);
  }
}

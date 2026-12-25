import { geo } from "./gfx";
import { V, type V3 } from "./math";
import type { Ctx, Painter } from "./view";

type Part = { n: number; p: Float32Array; m: Float32Array; c: Uint8Array; e: Uint8Array; ix: Uint16Array | Uint32Array };
/** x, y and z axes, then the place. */
export type Pose = [V3, V3, V3, V3];
export const pose = (at: V3, yaw = 0, k = 1, roll = 0, pitch = 0): Pose => {
  const [c, s, cr, sr, cp, sp] = [Math.cos(yaw), Math.sin(yaw), Math.cos(roll), Math.sin(roll), Math.cos(pitch), Math.sin(pitch)],
    turn = (x: number, y: number, z: number): V3 => {
      const a = x * cr + z * sr,
        b = -x * sr + z * cr,
        q = y * cp - b * sp,
        r = y * sp + b * cp;
      return [k * (a * c - q * s), k * (a * s + q * c), k * r];
    };
  return [turn(1, 0, 0), turn(0, 1, 0), turn(0, 0, 1), at];
};
/**
 * Loose parts: modelled things that move. The world's own batch only knows boxes and tubes, so a place keeps its letters,
 * crates or slips in <name>.parts.geo and puts them where its sim says, every frame. Everything small goes out in one call.
 * In the view: loose.begin() first in step(), then put things; draw: (d) => loose.draw(d); dispose: () => loose.dispose().
 */
export class Loose {
  private parts: Record<string, Part> = {};
  private f: Float32Array;
  private b: Uint8Array;
  private ix: Uint16Array;
  private nv = 0;
  private ni = 0;
  private vao: WebGLVertexArrayObject;
  private vb!: WebGLBuffer;
  private ib!: WebGLBuffer;
  private sent = -1;
  private gone = false;
  /** where the camera was in the last picture this place was in */
  eye: V3 | null = null;
  /** up to four lamps that light the parts: where, and how bright */
  lamps: [V3, V3][] = [];
  constructor(
    private c: Ctx,
    name: string,
    verts: number,
    private reach = 26,
  ) {
    const gl = c.g.gl;
    this.f = new Float32Array(verts * 6);
    this.b = new Uint8Array(this.f.buffer);
    this.ix = new Uint16Array(verts * 6);
    this.vao = c.g.vao(() => {
      this.vb = c.g.vbo(this.f.byteLength, gl.DYNAMIC_DRAW);
      this.layout();
      this.ib = c.g.vbo(this.ix.byteLength, gl.DYNAMIC_DRAW, gl.ELEMENT_ARRAY_BUFFER);
    });
    geo(`/world/${name}.parts.geo`)
      .then((r) => {
        if (this.gone) return;
        for (const k in r.meta.parts) {
          const m = r.meta.parts[k],
            [n, i] = m.v,
            q = r.get(n, 3, true),
            o = r.get(n, 2, false),
            e = r.get(n, 4, false) as Uint8Array,
            col = r.get(n, 3, false) as Uint8Array;
          r.get(n, 4, false);
          const p = new Float32Array(n * 3),
            nn = new Float32Array(n * 3);
          for (let j = 0; j < n; j++) {
            for (let a = 0; a < 3; a++) p[j * 3 + a] = m.lo[a] + ((m.hi[a] - m.lo[a]) * q[j * 3 + a]) / 65535;
            let x = (o[j * 2] / 255) * 2 - 1,
              y = (o[j * 2 + 1] / 255) * 2 - 1;
            const z = 1 - Math.abs(x) - Math.abs(y);
            if (z < 0) [x, y] = [(1 - Math.abs(y)) * (x >= 0 ? 1 : -1), (1 - Math.abs(x)) * (y >= 0 ? 1 : -1)];
            nn.set(V.norm([x, y, z]), j * 3);
          }
          this.parts[k] = { n, p, m: nn, c: col, e, ix: r.index(i) };
        }
      })
      .catch(() => {});
  }
  private layout() {
    const gl = this.c.g.gl;
    [
      [0, 3, gl.FLOAT, 0],
      [1, 2, gl.UNSIGNED_BYTE, 12],
      [2, 4, gl.UNSIGNED_BYTE, 16],
      [3, 3, gl.UNSIGNED_BYTE, 20],
    ].forEach(([l, n, t, o]) => {
      gl.enableVertexAttribArray(l);
      gl.vertexAttribPointer(l, n, t, t !== gl.FLOAT, 24, o);
    });
  }
  /** call once at the start of every step */
  begin() {
    this.nv = this.ni = 0;
  }
  private write(f: Float32Array, b: Uint8Array, at: number, q: Part, M: Pose, dim: number, glow: number) {
    const [x, y, z, o] = M,
      k = 1 / (V.len(z) || 1);
    for (let i = 0; i < q.n; i++) {
      const a = i * 3,
        w = (at + i) * 6,
        u = w * 4;
      for (let j = 0; j < 3; j++) f[w + j] = o[j] + x[j] * q.p[a] + y[j] * q.p[a + 1] + z[j] * q.p[a + 2];
      let nx = (x[0] * q.m[a] + y[0] * q.m[a + 1] + z[0] * q.m[a + 2]) * k,
        ny = (x[1] * q.m[a] + y[1] * q.m[a + 1] + z[1] * q.m[a + 2]) * k;
      const nz = (x[2] * q.m[a] + y[2] * q.m[a + 1] + z[2] * q.m[a + 2]) * k,
        s = Math.abs(nx) + Math.abs(ny) + Math.abs(nz) || 1;
      nx /= s;
      ny /= s;
      if (nz < 0) [nx, ny] = [(1 - Math.abs(ny)) * (nx >= 0 ? 1 : -1), (1 - Math.abs(nx)) * (ny >= 0 ? 1 : -1)];
      b[u + 12] = (nx * 0.5 + 0.5) * 255 + 0.5;
      b[u + 13] = (ny * 0.5 + 0.5) * 255 + 0.5;
      b[u + 16] = q.e[i * 4];
      b[u + 17] = q.e[i * 4 + 1] * glow;
      b[u + 18] = q.e[i * 4 + 2];
      b[u + 19] = 0;
      for (let j = 0; j < 3; j++) b[u + 20 + j] = Math.min(255, q.c[a + j] * dim);
    }
  }
  /** dim shades its colour; glow is how much of its own light it gives, for the bits baked with em */
  put(name: string, M: Pose, dim = 1, glow = 1) {
    const q = this.parts[name];
    if (!q || (this.nv + q.n) * 6 > this.f.length || this.ni + q.ix.length > this.ix.length) return;
    this.write(this.f, this.b, this.nv, q, M, dim, glow);
    for (let i = 0; i < q.ix.length; i++) this.ix[this.ni + i] = q.ix[i] + this.nv;
    this.nv += q.n;
    this.ni += q.ix.length;
  }
  draw(d: Painter) {
    const { g } = this.c,
      gl = g.gl;
    this.eye = d.frame.cam;
    if (!this.ni || Math.abs(this.c.plot.y + 4 - this.eye[1]) > this.reach) return;
    const p = d.use("part");
    d.room(this.lamps);
    gl.uniform1f(p.u("uGlow"), 1);
    gl.uniform3f(p.u("uLo"), 0, 0, 0);
    gl.uniform3f(p.u("uHi"), 1, 1, 1);
    // one bone that stays put, and open sky all round
    gl.uniformMatrix4fv(p.u("uB[0]"), false, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
    gl.vertexAttrib4f(4, 0.89, 0.89, 0.89, 0.89);
    gl.vertexAttrib3f(5, 0, 0, 1);
    gl.bindVertexArray(this.vao);
    if (this.sent !== g.frameNo) {
      this.sent = g.frameNo;
      gl.bindBuffer(gl.ARRAY_BUFFER, this.vb);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.f, 0, this.nv * 6);
      gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER, 0, this.ix, 0, this.ni);
    }
    gl.drawElements(gl.TRIANGLES, this.ni, gl.UNSIGNED_SHORT, 0);
  }
  dispose() {
    const gl = this.c.g.gl;
    this.gone = true;
    gl.deleteBuffer(this.vb);
    gl.deleteBuffer(this.ib);
    gl.deleteVertexArray(this.vao);
  }
}

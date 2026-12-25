/* eslint-disable @typescript-eslint/no-explicit-any -- the baked files describe themselves in JSON */
import type { Gfx, Reader } from "./gfx";
import { clamp } from "./math";

/**
 * The street further on. A place you haven't come near yet is a picture of itself, taken from down the street and hung on a
 * coarse relief of what was in it, so it holds up while the camera moves (scripts/world/distant.py). All of them are one file,
 * one texture and one draw call. The real place takes over in front of you, dot by dot.
 */
export class Cards {
  /** how much of each is there, 0..1 */
  readonly k = new Float32Array(20);
  private on: boolean[] = [];
  private vao: WebGLVertexArrayObject;
  private n = 0;
  constructor(
    private g: Gfx,
    r: Reader,
    private t: WebGLTexture,
  ) {
    const gl = g.gl,
      P: number[] = [],
      I: number[] = [];
    r.meta.places.forEach((m: any, i: number) => {
      const [w, h] = m.g as [number, number],
        d = r.get((w + 1) * (h + 1), 1, true),
        full = r.get(w * h, 1, false),
        at = P.length / 6;
      for (let y = 0; y <= h; y++)
        for (let x = 0; x <= w; x++) {
          const s = (d[y * (w + 1) + x] / 65535) * 80,
            [a, b] = [x / w, y / h];
          P.push(m.eye[0] + s * (m.box[0] + (m.box[1] - m.box[0]) * a), m.eye[1] + s, m.eye[2] + s * (m.box[2] + (m.box[3] - m.box[2]) * b));
          P.push(m.uv[0] + (m.uv[2] - m.uv[0]) * a, m.uv[1] + (m.uv[3] - m.uv[1]) * b, i);
          if (x === w || y === h || !full[y * w + x]) continue;
          const q = at + y * (w + 1) + x;
          I.push(q, q + 1, q + w + 2, q, q + w + 2, q + w + 1);
        }
      this.on[i] = true;
      this.k[i] = 1;
    });
    this.n = I.length;
    this.vao = g.vao(() => {
      g.vbo(new Float32Array(P));
      g.at(0, 3, null, false, 0, 24, 0);
      g.at(1, 3, null, false, 0, 24, 12);
      g.vbo(new Uint16Array(I), gl.STATIC_DRAW, gl.ELEMENT_ARRAY_BUFFER);
    });
  }
  /** hang it up or take it away. now: nobody is looking */
  put(i: number, on: boolean, now = false) {
    this.on[i] = on;
    if (now) this.k[i] = on ? 1 : 0;
  }
  step(dt: number) {
    this.on.forEach((on, i) => (this.k[i] = clamp(this.k[i] + (on ? dt : -dt) * 2.2)));
  }
  draw(p: any) {
    if (!this.k.some((x) => x > 0)) return;
    const gl = this.g.gl;
    this.g.bind(0, this.t);
    gl.uniform1i(p.u("tX"), 0);
    gl.uniform1fv(p.u("uK"), this.k);
    gl.bindVertexArray(this.vao);
    gl.drawElements(gl.TRIANGLES, this.n, gl.UNSIGNED_SHORT, 0);
  }
}

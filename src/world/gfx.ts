/* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/no-unused-expressions -- the baked files describe themselves in JSON, and GL is called in long rows */
import { head, src, post } from "./shaders";
import { V, look, mul4, persp, type V3 } from "./math";
type GL = WebGL2RenderingContext;
export type Frame = {
  cam: V3;
  at: V3;
  fov: number;
  shift: [number, number];
  /** the horizon's tilt, in radians */
  roll?: number;
  t: number;
  grid: [number, number, number];
  amber: number;
  flash: number;
  bike: [number, number, number, number];
  exp: number;
  rain: number;
  lamp: number;
  fade: number;
  dark: [number, number, number];
  vp?: Float32Array;
  sky?: any;
};
export type Level = { px: number; ms: number; ref: number; cheap: boolean };
type Tex = WebGLTexture;
export interface Mesh {
  vao: WebGLVertexArrayObject;
  n: number;
  type: number;
  lo: number[];
  hi: number[];
  buf: WebGLBuffer[];
}

/** Reads a .geo file: gzip, a JSON header, then delta-coded byte planes. */
export class Reader {
  i = 0;
  meta: any;
  constructor(private b: Uint8Array) {
    const n = new DataView(b.buffer, b.byteOffset).getUint32(0, true);
    this.meta = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + n)));
    this.i = 4 + n;
  }
  get(n: number, k: number, wide: boolean) {
    const o = wide ? new Uint16Array(n * k) : new Uint8Array(n * k),
      M = wide ? 65535 : 255;
    for (let c = 0; c < k; c++) {
      const a = this.i,
        h = a + n;
      let v = 0;
      for (let j = 0; j < n; j++) {
        const z = this.b[a + j] | (wide ? this.b[h + j] << 8 : 0);
        v = (v + ((z >> 1) ^ -(z & 1))) & M;
        o[j * k + c] = v;
      }
      this.i += wide ? n * 2 : n;
    }
    return o;
  }
  index(n: number) {
    const a = this.i,
      o = new Uint32Array(n);
    let v = 0;
    for (let j = 0; j < n; j++) {
      const z = this.b[a + j] | (this.b[a + n + j] << 8) | (this.b[a + 2 * n + j] << 16);
      v += (z >> 1) ^ -(z & 1);
      o[j] = v;
    }
    this.i += n * 3;
    return n && Math.max(o[n - 1], v) < 65536 && o.every((x) => x < 65536) ? new Uint16Array(o) : o;
  }
}
const pause = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
/** a file, asked for again a few times: a phone on the move drops requests all the time */
export async function grab(url: string) {
  for (let n = 0; ; n++)
    try {
      const r = await fetch(url);
      if (r.ok) return r;
      // it isn't there, and asking again won't help
      if (r.status < 500 && r.status !== 429 && r.status !== 408) n = 9;
      throw new Error(`${url} ${r.status}`);
    } catch (e) {
      if (n >= 3) throw e;
      await pause(400 * 3 ** n);
    }
}
let since = 0;
/** how much building goes into one frame, in milliseconds */
export const pace = { ms: 4 };
/** Long jobs stop here now and then, so the picture keeps moving. */
export async function breathe() {
  if (performance.now() - since < pace.ms) return;
  // a hidden tab gets no frames, but may finish what it was building
  await (document.hidden ? pause(0) : Promise.race([new Promise((r) => requestAnimationFrame(r)), pause(120)]));
  since = performance.now();
}
export async function geo(url: string) {
  const r = await grab(url);
  let b = new Uint8Array(await r.arrayBuffer());
  if (b[0] === 0x1f && b[1] === 0x8b)
    b = new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
  return new Reader(b);
}

export class Gfx {
  gl: GL;
  P: Record<string, any> = {};
  ldr = false;
  T: Record<string, Tex> = {};
  empty: WebGLVertexArrayObject;
  W = 2;
  H = 2;
  RT: any = null;
  lv!: Level;
  /** how much larger than W x H the street is drawn, up to what grow() made room for. Glow and reflections stay as they are: only the sharpness changes. */
  zoom = 1;
  /** draw everything but the canvas itself: WebKit loses a canvas that gets its size after it has shown something */
  blind = false;
  ms = 0;
  private an: any;
  private fmt!: number;
  frameNo = 0;
  constructor(public canvas: HTMLCanvasElement) {
    const gl = canvas.getContext("webgl2", {
      antialias: false,
      alpha: false,
      depth: false,
      stencil: false,
      powerPreference: "default",
    }) as GL;
    if (!gl) throw new Error("no WebGL 2");
    this.gl = gl;
    const f = gl.getExtension("EXT_color_buffer_float"),
      h = gl.getExtension("EXT_color_buffer_half_float");
    this.an = gl.getExtension("EXT_texture_filter_anisotropic");
    // three ways to hold bright light: packed floats, half floats, or square roots in plain 8 bit
    this.fmt = 0;
    for (const [ok, F] of [
      [f, gl.R11F_G11F_B10F],
      [f || h, gl.RGBA16F],
    ] as const)
      if (ok && !this.fmt && this.canDraw(F)) this.fmt = F;
    if (!this.fmt || /[?&]ldr/.test(typeof location === "undefined" ? "" : location.search)) {
      this.fmt = gl.RGBA8;
      this.ldr = true;
    }
    this.empty = gl.createVertexArray()!;
    const H = head(this.ldr),
      l = this.ldr;
    const roadF = src.roadF.replace("GETR", l ? "t*=t*6.;" : "");
    const list: Record<string, [string, string]> = {
      atlas: [H + src.atlasV, H + src.atlasF],
      vert: [H + src.vertV, H + src.vertF],
      man: [H + src.manV, H + src.vertF],
      part: [H + src.partV, H + src.partF],
      far: [H + src.farV, H + src.farF],
      ter: [H + src.terV, H + src.farF],
      sky: [H + src.skyV, H + src.skyF],
      road: [H + src.roadV, H + roadF],
      dyn: [H + src.dynV, H + src.dynF],
      rope: [H + src.ropeV, H + src.ropeF],
      sign: [H + src.signV, H + src.signF],
      card: [H + src.cardV, H + src.cardF],
      rain: [H + src.rainV, H + src.rainF],
      spot: [H + src.spotV, H + src.spotF],
      pack: [post.v, post.pack],
      down: [post.v, post.down(l)],
      up: [post.v, post.up],
      comp: [post.v, post.comp(l)],
    };
    for (const k in list) {
      const p: any = gl.createProgram();
      p.sh = list[k].map((s, i) => {
        const o = gl.createShader(i ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER)!;
        gl.shaderSource(o, s);
        gl.compileShader(o);
        gl.attachShader(p, o);
        return o;
      });
      gl.linkProgram(p);
      this.P[k] = p;
    }
  }
  private canDraw(F: number) {
    const gl = this.gl,
      t = gl.createTexture(),
      b = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texStorage2D(gl.TEXTURE_2D, 1, F, 4, 4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, b);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.deleteFramebuffer(b);
    gl.deleteTexture(t);
    return ok;
  }
  /** compiling happens off the main thread where the browser can; wait for it instead of stalling */
  async ready() {
    const gl = this.gl,
      ext = gl.getExtension("KHR_parallel_shader_compile");
    if (ext)
      for (let i = 0; i < 400 && Object.values(this.P).some((p) => !gl.getProgramParameter(p, ext.COMPLETION_STATUS_KHR)); i++)
        await new Promise((r) => setTimeout(r, 12));
    for (const k in this.P) {
      const p = this.P[k];
      if (!gl.getProgramParameter(p, gl.LINK_STATUS))
        throw new Error(`${k}: ${gl.getProgramInfoLog(p)} ${p.sh.map((s: any) => gl.getShaderInfoLog(s)).join(" ")}`);
      const c: any = {};
      p.u = (n: string) => (n in c ? c[n] : (c[n] = gl.getUniformLocation(p, n)));
    }
  }
  bind(u: number, t: Tex | null) {
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE0 + u);
    gl.bindTexture(gl.TEXTURE_2D, t);
  }
  tex(im: TexImageSource, { mip = true, wrap = 0, an = 0 }: { mip?: boolean; wrap?: number; an?: number } = {}) {
    const gl = this.gl,
      t = gl.createTexture()!;
    this.bind(0, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, im);
    if (mip) gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap || gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap === gl.REPEAT ? wrap : gl.CLAMP_TO_EDGE);
    if (an && this.an) gl.texParameterf(gl.TEXTURE_2D, this.an.TEXTURE_MAX_ANISOTROPY_EXT, an);
    return t;
  }
  /** half: at half the size, for what's too far away to tell */
  async image(url: string, half = false) {
    const b = await (await grab(url)).blob();
    const o: ImageBitmapOptions = { colorSpaceConversion: "none", premultiplyAlpha: "none" };
    try {
      const im = await createImageBitmap(b, o);
      if (!half) return im;
      const s = await createImageBitmap(im, {
        ...o,
        resizeWidth: im.width >> 1,
        resizeHeight: im.height >> 1,
        resizeQuality: "medium",
      });
      im.close();
      return s;
    } catch {
      return createImageBitmap(b);
    }
  }
  /** a big picture, a strip per frame: all at once would hold up the street for 40 ms. Closes the picture. */
  async strips(im: ImageBitmap, an = 0, mip = true) {
    const gl = this.gl,
      t = gl.createTexture()!,
      { width: w, height: h } = im,
      step = 256;
    this.bind(0, t);
    gl.texStorage2D(gl.TEXTURE_2D, mip ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1, gl.RGBA8, w, h);
    for (let y = 0; y < h && !gl.isContextLost(); y += step) {
      this.bind(0, t);
      gl.pixelStorei(gl.UNPACK_SKIP_ROWS, y);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y, w, Math.min(step, h - y), gl.RGBA, gl.UNSIGNED_BYTE, im);
      gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0);
      await breathe();
    }
    im.close();
    this.bind(0, t);
    if (mip) gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    if (an && this.an) gl.texParameterf(gl.TEXTURE_2D, this.an.TEXTURE_MAX_ANISOTROPY_EXT, an);
    return t;
  }
  /** four grey tiles in one picture become the four channels of one texture */
  async pack(im: ImageBitmap) {
    const gl = this.gl,
      w = im.width >> 1,
      h = im.height >> 1,
      s = await this.strips(im, 0, false),
      t = gl.createTexture()!;
    this.bind(0, t);
    gl.texStorage2D(gl.TEXTURE_2D, Math.min(5, Math.floor(Math.log2(Math.min(w, h))) + 1), gl.RGBA8, w, h);
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    gl.viewport(0, 0, w, h);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.disable(gl.CULL_FACE);
    gl.useProgram(this.P.pack);
    gl.bindVertexArray(this.empty);
    this.bind(0, s);
    gl.uniform1i(this.P.pack.u("a"), 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.deleteFramebuffer(fb);
    gl.deleteTexture(s);
    this.bind(0, t);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    return t;
  }
  vbo(d: ArrayBufferView | number, use = 0x88e4, tg = 0x8892) {
    const gl = this.gl,
      b = gl.createBuffer()!;
    gl.bindBuffer(tg, b);
    typeof d === "number" ? gl.bufferData(tg, d, use) : gl.bufferData(tg, d, use);
    return b;
  }
  vao(f: () => void) {
    const gl = this.gl,
      v = gl.createVertexArray()!;
    gl.bindVertexArray(v);
    f();
    gl.bindVertexArray(null);
    return v;
  }
  at(l: number, n: number, d: ArrayBufferView | null, norm = true, div = 0, stride = 0, off = 0) {
    const gl = this.gl;
    let b: WebGLBuffer | null = null;
    if (d) b = this.vbo(d);
    gl.enableVertexAttribArray(l);
    gl.vertexAttribPointer(
      l,
      n,
      d instanceof Uint16Array ? gl.UNSIGNED_SHORT : d instanceof Uint8Array ? gl.UNSIGNED_BYTE : gl.FLOAT,
      norm,
      stride,
      off,
    );
    if (div) gl.vertexAttribDivisor(l, div);
    return b;
  }
  /** at: how many components each attribute has, and whether it is 16 bit */
  async mesh(r: Reader, m: any, n: number, idx: number, at: [number, boolean][]): Promise<Mesh> {
    const gl = this.gl,
      buf: WebGLBuffer[] = [],
      got: { d: Uint8Array | Uint16Array; k: number; kk: number; w: boolean }[] = [];
    for (const [k, w] of at) {
      const a = r.get(n, k, w);
      let d = a,
        kk = k;
      if (k === 3) {
        // the graphics card wants steps of four
        d = w ? new Uint16Array(n * 4) : new Uint8Array(n * 4);
        for (let j = 0, i = 0; j < n * 4; j += 4) {
          d[j] = a[i++];
          d[j + 1] = a[i++];
          d[j + 2] = a[i++];
        }
        kk = 4;
      }
      got.push({ d, k, kk, w });
      await breathe();
    }
    const ix = r.index(idx),
      type = ix instanceof Uint16Array ? gl.UNSIGNED_SHORT : gl.UNSIGNED_INT;
    await breathe();
    const vao = this.vao(() => {
      got.forEach(({ d, k, kk, w }, i) => {
        buf.push(this.vbo(d));
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, k, w ? gl.UNSIGNED_SHORT : gl.UNSIGNED_BYTE, true, kk * (w ? 2 : 1), 0);
      });
      buf.push(this.vbo(ix, gl.STATIC_DRAW, gl.ELEMENT_ARRAY_BUFFER));
    });
    return { vao, n: idx, type, lo: m.lo, hi: m.hi, buf };
  }
  freeMesh(m?: Mesh) {
    if (!m) return;
    m.buf.forEach((b) => this.gl.deleteBuffer(b));
    this.gl.deleteVertexArray(m.vao);
  }
  private target(w: number, h: number, o: { ms?: number; depth?: boolean; mip?: boolean }) {
    const gl = this.gl,
      F = this.fmt,
      r: any = { w, h, fb: gl.createFramebuffer(), t: gl.createTexture(), rb: [] };
    r.lv = o.mip ? Math.min(7, Math.floor(Math.log2(Math.min(w, h)))) : 1;
    this.bind(0, r.t);
    gl.texStorage2D(gl.TEXTURE_2D, r.lv, F, w, h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, o.mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, r.fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, r.t, 0);
    const rb = (f: number, s: number, a: number) => {
      const b = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, b);
      s ? gl.renderbufferStorageMultisample(gl.RENDERBUFFER, s, f, w, h) : gl.renderbufferStorage(gl.RENDERBUFFER, f, w, h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, a, gl.RENDERBUFFER, b);
      r.rb.push(b);
    };
    if (o.ms) {
      const s = Math.min(o.ms, (gl.getInternalformatParameter(gl.RENDERBUFFER, F, gl.SAMPLES) as Int32Array)?.[0] || 0);
      if (s) {
        r.mfb = gl.createFramebuffer();
        gl.bindFramebuffer(gl.FRAMEBUFFER, r.mfb);
        rb(F, s, gl.COLOR_ATTACHMENT0);
        rb(gl.DEPTH_COMPONENT24, s, gl.DEPTH_ATTACHMENT);
      } else rb(gl.DEPTH_COMPONENT24, 0, gl.DEPTH_ATTACHMENT);
    } else if (o.depth) rb(gl.DEPTH_COMPONENT24, 0, gl.DEPTH_ATTACHMENT);
    r.free = () => {
      gl.deleteTexture(r.t);
      gl.deleteFramebuffer(r.fb);
      r.mfb && gl.deleteFramebuffer(r.mfb);
      r.rb.forEach((b: any) => gl.deleteRenderbuffer(b));
    };
    return r;
  }
  /** w x h is what the street is drawn at. The canvas keeps its own size, cw x ch, when only the quality changes:
   * WebKit can lose the picture of a canvas that is resized while it's on screen. */
  size(w: number, h: number, lv: Level, cw = w, ch = h) {
    w = Math.max(2, w | 0);
    h = Math.max(2, h | 0);
    cw = Math.max(2, cw | 0);
    ch = Math.max(2, ch | 0);
    if (this.canvas.width !== cw) this.canvas.width = cw;
    if (this.canvas.height !== ch) this.canvas.height = ch;
    if (w === this.W && h === this.H && this.RT && lv === this.lv) return;
    this.W = w;
    this.H = h;
    this.lv = lv;
    this.zoom = 1;
    this.freeTargets();
    const n = 4;
    this.RT = {
      main: this.target(w, h, { ms: lv.ms || undefined, depth: true }),
      ref: this.target(Math.max(2, (w * lv.ref) | 0), Math.max(2, (h * lv.ref) | 0), { depth: true, mip: true }),
      dn: Array.from({ length: n }, (_, i) => this.target(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1)), {})),
    };
  }
  /** the street at k times W x H, in whole pixels. A pixel off the canvas would blur everything. */
  private pixels(k: number) {
    const { width: w, height: h } = this.canvas,
      [a, b] = [Math.round(this.W * k), Math.round(this.H * k)];
    return k > 1 && Math.abs(a - w) < 4 && Math.abs(b - h) < 4 ? [w, h] : [a, b];
  }
  /** Room for a sharper picture, made before it's needed: new targets while somebody looks are a hitch. false: no memory for it. */
  grow(k: number) {
    const gl = this.gl,
      was = this.RT.main,
      [w, h] = this.pixels(k);
    if (was.w >= w && was.h >= h) return true;
    gl.getError();
    const t = this.target(w, h, { ms: this.lv.ms || undefined, depth: true });
    let ok = true;
    for (const f of [t.fb, t.mfb])
      if (f) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, f);
        ok &&= gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
        gl.depthMask(true);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      }
    ok &&= !gl.getError();
    (ok ? was : t).free();
    if (ok) this.RT.main = t;
    return ok;
  }
  freeTargets() {
    if (this.RT) [this.RT.main, this.RT.ref, ...this.RT.dn].forEach((t: any) => t.free());
    this.RT = null;
  }
  camera(f: Frame) {
    const as = this.W / this.H,
      L = look(f.cam, f.at, f.roll),
      ty = Math.tan(f.fov / 2);
    f.vp = mul4(persp(f.fov, as, 0.12, 520, f.shift[0], f.shift[1]), L.m);
    f.sky = { ...L, p: [ty * as, ty, -f.shift[0], -f.shift[1]] };
  }
  /** sets a program up with everything all programs share */
  shade(k: string, f: Frame, mir: number) {
    const gl = this.gl,
      p = this.P[k];
    gl.useProgram(p);
    const stamp = this.frameNo * 2 + mir;
    if (p.stamp === stamp) return p;
    p.stamp = stamp;
    gl.uniformMatrix4fv(p.u("uVP"), false, f.vp!);
    gl.uniform3fv(p.u("uCam"), f.cam);
    gl.uniform4f(p.u("uGrid"), f.grid[0], f.grid[1], f.amber, f.grid[2]);
    gl.uniform4fv(p.u("uBike"), f.bike);
    gl.uniform3f(p.u("uFlash"), f.flash * 0.62, f.flash * 0.74, f.flash);
    gl.uniform1f(p.u("uT"), f.t);
    gl.uniform1f(p.u("uMirror"), mir);
    gl.uniform1i(p.u("tSky"), 7);
    return p;
  }
  render(f: Frame, scene: (mir: number, w: number, h: number) => void) {
    const gl = this.gl,
      R = this.RT;
    this.frameNo++;
    this.bind(7, this.T.sky);
    const go = (w: number, h: number, fb: any, mir: number) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.viewport(0, 0, w, h);
      gl.depthMask(true);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      scene(mir, w, h);
    };
    go(R.ref.w, R.ref.h, R.ref.fb, 1);
    this.bind(0, R.ref.t);
    gl.generateMipmap(gl.TEXTURE_2D);
    // the street fills the lower left part of its target
    const m = R.main,
      [w, h] = this.pixels(this.zoom).map((x, i) => Math.min(x, i ? m.h : m.w)),
      part = (p: any, on = true) => {
        if (on) gl.uniform4f(p.u("uPart"), w / m.w, h / m.h, (w - 0.5) / m.w, (h - 0.5) / m.h);
        else gl.uniform4f(p.u("uPart"), 1, 1, 1, 1);
      };
    go(w, h, m.mfb || m.fb, 0);
    if (m.mfb) {
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, m.mfb);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, m.fb);
      gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
    }
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.disable(gl.CULL_FACE);
    gl.bindVertexArray(this.empty);
    const tri = () => gl.drawArrays(gl.TRIANGLES, 0, 3);
    let s = m,
      p = this.P.down;
    gl.useProgram(p);
    gl.uniform1i(p.u("a"), 0);
    R.dn.forEach((t: any, i: number) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb);
      gl.viewport(0, 0, t.w, t.h);
      this.bind(0, s.t);
      // the glow is as wide at every sharpness
      gl.uniform2f(p.u("px"), 1 / (i ? s.w : this.W), 1 / (i ? s.h : this.H));
      part(p, !i);
      gl.uniform1f(p.u("first"), i ? 0 : 1);
      tri();
      s = t;
    });
    p = this.P.up;
    gl.useProgram(p);
    gl.uniform1i(p.u("a"), 0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    for (let i = R.dn.length - 2; i >= 0; i--) {
      const t = R.dn[i];
      gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb);
      gl.viewport(0, 0, t.w, t.h);
      this.bind(0, s.t);
      gl.uniform2f(p.u("px"), 1 / s.w, 1 / s.h);
      tri();
      s = t;
    }
    gl.disable(gl.BLEND);
    if (this.blind) return;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    p = this.P.comp;
    gl.useProgram(p);
    this.bind(0, m.t);
    this.bind(1, R.dn[0].t);
    gl.uniform1i(p.u("a"), 0);
    gl.uniform1i(p.u("b"), 1);
    part(p);
    gl.uniform1f(p.u("uExp"), f.exp);
    gl.uniform1f(p.u("uT"), f.t % 10);
    gl.uniform1f(p.u("uAsp"), this.W / this.H);
    gl.uniform1f(p.u("uFade"), f.fade);
    gl.uniform3fv(p.u("uDark"), f.dark);
    tri();
  }
}
/** many small boxes or tubes in one call */
/** twice the room, for a row of places busier than expected */
const grown = (d: Float32Array) => {
  const n = new Float32Array(d.length * 2);
  n.set(d);
  return n;
};
export class Batch {
  d: Float32Array;
  n = 0;
  vao: WebGLVertexArrayObject;
  private b!: WebGLBuffer;
  private shape: WebGLBuffer[] = [];
  nv: number;
  sent = -1;
  on = true;
  private size: number;
  constructor(
    public g: Gfx,
    [p, n]: [number[], number[]],
    max: number,
    public kind = 0,
  ) {
    this.nv = p.length / 3;
    this.d = new Float32Array(max * 20);
    this.size = this.d.length;
    const gl = g.gl;
    this.vao = g.vao(() => {
      this.shape = [p, n].map((q, i) => g.at(i, 3, new Float32Array(q), false)!);
      this.b = g.vbo(this.d.byteLength, gl.DYNAMIC_DRAW);
      for (let i = 0; i < 5; i++) {
        gl.enableVertexAttribArray(2 + i);
        gl.vertexAttribPointer(2 + i, 4, gl.FLOAT, false, 80, i * 16);
        gl.vertexAttribDivisor(2 + i, 1);
      }
    });
  }
  reset() {
    this.n = 0;
  }
  put(x: V3, y: V3, z: V3, o: V3, c: V3, e = 0) {
    if (this.n * 20 >= this.d.length) this.d = grown(this.d);
    this.d.set([...x, 0, ...y, 0, ...z, 0, ...o, 1, ...c, e], this.n++ * 20);
  }
  box(o: V3, s: V3, c: V3, e = 0, yaw = 0) {
    const a = Math.cos(yaw),
      b = Math.sin(yaw);
    this.put([a * s[0], b * s[0], 0], [-b * s[1], a * s[1], 0], [0, 0, s[2]], o, c, e);
  }
  draw() {
    if (!this.n || !this.on) return;
    const g = this.g,
      gl = g.gl;
    if (this.sent !== g.frameNo) {
      this.sent = g.frameNo;
      gl.bindBuffer(gl.ARRAY_BUFFER, this.b);
      if (this.size !== this.d.length) gl.bufferData(gl.ARRAY_BUFFER, (this.size = this.d.length) * 4, gl.DYNAMIC_DRAW);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.d, 0, this.n * 20);
    }
    gl.uniform1i(g.P.dyn.u("uKind"), this.kind);
    gl.bindVertexArray(this.vao);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, this.nv, this.n);
  }
  free() {
    const gl = this.g.gl;
    [...this.shape, this.b].forEach((b) => gl.deleteBuffer(b));
    gl.deleteVertexArray(this.vao);
  }
}
export const boxGeo = (): [number[], number[]] => {
  const p: number[] = [],
    n: number[] = [];
  for (let a = 0; a < 3; a++)
    for (const s of [-1, 1]) {
      const u = (a + 1) % 3,
        v = (a + 2) % 3,
        q = [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, -1],
          [1, 1],
          [-1, 1],
        ];
      if (s < 0) q.reverse();
      for (const [x, y] of q) {
        const c = [0, 0, 0];
        c[a] = s * 0.5;
        c[u] = x * 0.5;
        c[v] = y * 0.5;
        p.push(...c);
        const m = [0, 0, 0];
        m[a] = s;
        n.push(...m);
      }
    }
  return [p, n];
};
export const tubeGeo = (sg = 7): [number[], number[]] => {
  const p: number[] = [],
    n: number[] = [];
  for (let i = 0; i < sg; i++) {
    const A = (i / sg) * 6.28318,
      B = ((i + 1) / sg) * 6.28318,
      q = (a: number, z: number) => {
        p.push(Math.cos(a), Math.sin(a), z);
        n.push(Math.cos(a), Math.sin(a), 0);
      };
    q(A, 0);
    q(B, 0);
    q(B, 1);
    q(A, 0);
    q(B, 1);
    q(A, 1);
  }
  return [p, n];
};
/** wires as ribbons that never get thinner than a pixel */
export class Ropes {
  d: Float32Array;
  n = 0;
  vao: WebGLVertexArrayObject;
  private b!: WebGLBuffer;
  dirty = true;
  private size: number;
  constructor(
    public g: Gfx,
    max: number,
    public col: [number, number, number, number] = [0.012, 0.013, 0.015, 1],
  ) {
    this.d = new Float32Array(max * 54);
    this.size = this.d.length;
    this.vao = g.vao(() => {
      this.b = g.vbo(this.d.byteLength, g.gl.DYNAMIC_DRAW);
      for (let i = 0; i < 3; i++) g.at(i, 3, null, false, 0, 36, i * 12);
    });
  }
  reset() {
    this.n = 0;
    this.dirty = true;
  }
  line(pts: V3[], r = 0.012, sway = 1) {
    const ph = pts[0][1] * 1.7 + pts[0][0],
      N = pts.length,
      D = (i: number) => V.norm(V.sub(pts[Math.min(N - 1, i + 1)], pts[Math.max(0, i - 1)])),
      sw = (i: number) => sway * Math.sin((Math.PI * i) / (N - 1));
    for (let i = 0; i < N - 1; i++) {
      if (this.n * 9 + 54 > this.d.length) this.d = grown(this.d);
      const a = pts[i],
        b = pts[i + 1],
        da = D(i),
        db = D(i + 1);
      for (const [p, d, s, k] of [
        [a, da, r, i],
        [a, da, -r, i],
        [b, db, r, i + 1],
        [b, db, r, i + 1],
        [a, da, -r, i],
        [b, db, -r, i + 1],
      ] as [V3, V3, number, number][])
        this.d.set([...p, ...d, s, sw(k), ph], this.n++ * 9);
    }
    this.dirty = true;
  }
  sag(a: V3, b: V3, s: number, r: number, n = 14, sway = 1) {
    const p: V3[] = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n,
        q = V.mix(a, b, t);
      q[2] -= s * 4 * t * (1 - t);
      p.push(q);
    }
    this.line(p, r, sway);
    return p;
  }
  draw() {
    const g = this.g,
      gl = g.gl;
    if (!this.n) return;
    if (this.dirty) {
      this.dirty = false;
      gl.bindBuffer(gl.ARRAY_BUFFER, this.b);
      if (this.size !== this.d.length) gl.bufferData(gl.ARRAY_BUFFER, (this.size = this.d.length) * 4, gl.DYNAMIC_DRAW);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.d, 0, this.n * 9);
    }
    gl.uniform4fv(g.P.rope.u("uCol"), this.col);
    gl.bindVertexArray(this.vao);
    gl.drawArrays(gl.TRIANGLES, 0, this.n);
  }
}
/** halos, steam and moths */
export class Sprites {
  d: Float32Array;
  n = 0;
  vao: WebGLVertexArrayObject;
  private b!: WebGLBuffer;
  sent = -1;
  constructor(
    public g: Gfx,
    private max: number,
  ) {
    this.d = new Float32Array(max * 10);
    const gl = g.gl;
    this.vao = g.vao(() => {
      this.b = g.vbo(this.d.byteLength, gl.DYNAMIC_DRAW);
      [
        [0, 4, 0],
        [1, 4, 16],
        [2, 2, 32],
      ].forEach(([l, k, o]) => {
        gl.enableVertexAttribArray(l);
        gl.vertexAttribPointer(l, k, gl.FLOAT, false, 40, o);
        gl.vertexAttribDivisor(l, 1);
      });
    });
  }
  reset() {
    this.n = 0;
  }
  put(p: V3, r: number, c: V3, a: number, kind = 0, seed = 0) {
    if (this.n < this.max && a > 0.001) this.d.set([...p, r, ...c, a, kind, seed], this.n++ * 10);
  }
  draw() {
    const g = this.g,
      gl = g.gl;
    if (!this.n) return;
    if (this.sent !== g.frameNo) {
      this.sent = g.frameNo;
      gl.bindBuffer(gl.ARRAY_BUFFER, this.b);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.d, 0, this.n * 10);
    }
    gl.bindVertexArray(this.vao);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.n);
  }
}
/** a painted or glowing board: four corners, a canvas, and its spot in a light atlas */
export class Board {
  t: Tex | null = null;
  vao: WebGLVertexArrayObject;
  private b: WebGLBuffer;
  private uv: number[][];
  self = 0;
  constructor(
    public g: Gfx,
    p: V3[],
    uv: number[][] = [
      [0, 0],
      [0, 0],
      [0, 0],
      [0, 0],
    ],
  ) {
    this.uv = uv;
    this.b = 0 as any;
    this.vao = g.vao(() => {
      this.b = g.vbo(this.corners(p), g.gl.DYNAMIC_DRAW);
      g.at(0, 3, null, false, 0, 28, 0);
      g.at(1, 2, null, false, 0, 28, 12);
      g.at(2, 2, null, false, 0, 28, 20);
    });
  }
  private corners(p: V3[]) {
    return new Float32Array(
      [0, 1, 2, 0, 2, 3].flatMap((i) => [
        ...p[i],
        ...[
          [0, 1],
          [1, 1],
          [1, 0],
          [0, 0],
        ][i],
        ...this.uv[i],
      ]),
    );
  }
  /** hang it somewhere else: four corners, from the lower left round to the upper left. Cheap enough for every frame. */
  move(p: V3[]) {
    const gl = this.g.gl;
    gl.bindVertexArray(null);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.b);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.corners(p));
  }
  paint(c: HTMLCanvasElement | OffscreenCanvas) {
    if (this.t) this.g.gl.deleteTexture(this.t);
    this.t = this.g.tex(c as any, { an: 8 });
  }
  free() {
    const gl = this.g.gl;
    this.t && gl.deleteTexture(this.t);
    this.t = null;
    gl.deleteBuffer(this.b);
    gl.deleteVertexArray(this.vao);
  }
}

/* eslint-disable @typescript-eslint/no-explicit-any -- the baked files describe themselves in JSON, and GL is called in long rows */
import type { World, WorldOptions } from "@/lib/world-api";
import { Cards } from "./cards";
import { Batch, Board, boxGeo, breathe, geo, Gfx, grab, pace, Ropes, Sprites, tubeGeo, type Frame, type Level, type Mesh } from "./gfx";
import { clamp, ease, mix, V, type V3 } from "./math";
import { END, plot, PLOT, poles, PROJECTS, STOPS } from "./layout";
import { paintSign, signFont } from "./sign";
import { Passers, type Things } from "./passers";
import { Part, Person } from "./rig";
import { Gauge, SHARE, Sharp } from "./sharp";
import { Sound } from "./sound";
import { views } from "./views";
import type { Ctx, Hit, PlaceView, Shot, Stop, ViewModule } from "./view";

type WorldEvent = "ready" | "pick" | "lost" | "back";
type Chunk = {
  name: string;
  y: [number, number];
  a?: Mesh;
  v?: Mesh;
  alb?: WebGLTexture;
  light?: WebGLTexture;
  road?: WebGLTexture;
  meta: any;
  boards: Board[];
  parts: { part: Part; mesh: Mesh }[];
  /** its textures came in small, because nobody was near */
  half?: boolean;
  /** the real place is up. Until then its card stands there. */
  up?: boolean;
  /** its card is taking over again, and then it goes */
  leaving?: boolean;
  /** near enough to have moved this frame */
  awake?: boolean;
  /** something happened here that people would look at */
  stir?: number;
  hush?: () => void;
  view?: PlaceView;
  mod?: ViewModule;
  plot: number;
  ls: Float32Array;
  vs: Float32Array;
};

const SKY: V3 = [0.215, 0.25, 0.345],
  GRID: V3 = [1.62, 0.92, 0.42],
  NAME: V3 = [0.9, 1.26, 1.05];
/** every plot on the street, in order: the projects, and the watch post on the last one */
const PLOTS = [...PROJECTS, "ronda"];
const LEVELS: Level[] = [
  { px: 0.5e6, ms: 0, ref: 0.33, cheap: true },
  { px: 0.8e6, ms: 2, ref: 0.35, cheap: true },
  { px: 1.25e6, ms: 4, ref: 0.42, cheap: false },
  { px: 2.0e6, ms: 4, ref: 0.5, cheap: false },
];

/** a phone turned on its side starts a new street, but what was too much for it stays too much */
let most = 9;

export function createWorld(o: WorldOptions): World {
  const subs: Record<string, Set<(e: any) => void>> = {},
    emit = (t: WorldEvent, e?: any) => subs[t]?.forEach((f) => f(e)),
    sound = new Sound(),
    off: (() => void)[] = [];
  const listen = (el: EventTarget, t: string, f: any, op?: any) => {
    el.addEventListener(t, f, op);
    off.push(() => el.removeEventListener(t, f, op));
  };
  const small =
    o.portrait ||
    (typeof matchMedia !== "undefined" && matchMedia("(pointer: coarse)").matches && Math.min(innerWidth, innerHeight) < 600);
  let dead = false,
    G: Gfx,
    target = 0,
    pos = 0,
    t = 0,
    last = 0,
    raf = 0,
    running = false,
    level = small ? 1 : 3,
    slow = 0,
    avg = 16,
    seen = 0,
    gone: any = 0,
    gen = 0;
  let power = true,
    /** when the motorbike last came along on purpose */
    met = -99,
    /** how much faster it goes when it has to be out of the way */
    rush = 0,
    /** a cut to somewhere far, and how fast the camera is going */
    blink = 0,
    speed = 0,
    tog = -99,
    /** where the visitor stood when the power turned */
    togY = 0,
    amber = 1,
    exp = 1,
    flash = 0,
    storm = 0,
    grumble = 0,
    scores: number[] | null = null,
    asking = 0,
    askT = -99,
    /** when the name comes on for the first time */
    strike = 1e9,
    fade = 1,
    shownStop = 0,
    born = -1,
    px = 0,
    py = 0,
    mx = 0,
    my = 0;
  let chunks: Chunk[] = [],
    road: any,
    far: any,
    cards: Cards | null = null,
    actors: Passers | null = null,
    boxes: Batch,
    tubes: Batch,
    wires: Ropes,
    live: Ropes,
    sprites: Sprites,
    tubeList: any[] = [],
    strokes: { v: number; was: boolean }[] = [],
    rainVao: WebGLVertexArrayObject,
    hot: string | null = null;
  const lampsAt = poles()
      .filter((p) => p.lamp)
      .map((p) => [p.x + (p.x < 0 ? 1.42 : -1.42), p.y, 5.86] as V3),
    ask = new Float32Array(52),
    askTo = new Float32Array(52),
    askAt = new Float32Array(52),
    wait: (() => void)[] = [];

  // ------------------------------------------------------------------ loading, in the order you walk
  const url = (n: string, ext: string, low = small) => `${o.assets}${n}.${ext}${ext === "geo" ? "" : low ? "-s.webp" : ".webp"}`;
  /** people and movable things: each has a mesh of its own, in the order the bake wrote them */
  const things = async (r: any, still: boolean) => {
    const my = gen,
      out: { part: Part; mesh: Mesh }[] = [];
    for (const m of (r.meta.parts ?? []) as any[]) {
      // the graphics context went away meanwhile: nothing of this belongs in the next one
      if (dead || my !== gen) break;
      out.push({
        part: m.rig ? new Person(m, still) : new Part(m),
        mesh: await G.mesh(r, m, m.v[0], m.v[1], [
          [3, true],
          [2, false],
          [4, false],
          [3, false],
          [4, false],
          [3, false],
        ]),
      });
    }
    return out;
  };
  async function chunk(name: string, at = -1, half = false): Promise<Chunk | null> {
    if (at >= 0 && at < PROJECTS.length) o.sim(name);
    const my = gen,
      low = small || half,
      gone = () => dead || my !== gen,
      [r, li, al, rd, mod] = await Promise.all([
        geo(url(name, "geo")),
        G.image(url(name, "light", low)),
        G.image(url(name, "albedo", low)),
        name === "gate" || name === "edges" ? null : G.image(url(name, "road")),
        // with the rest: if it doesn't arrive, nothing is on the graphics card yet
        at >= 0 ? views[name]() : undefined,
      ]),
      drop = () => {
        for (const im of [li, al, rd]) im?.close();
        return null;
      };
    if (gone()) return drop();
    const m = r.meta,
      c: Chunk = {
        name,
        y: m.y,
        meta: m,
        boards: [],
        parts: [],
        plot: at,
        half,
        up: at < 0,
        ls: new Float32Array(12),
        vs: new Float32Array(12),
      };
    // built in small steps, a few milliseconds of each frame
    if (m.a)
      c.a = await G.mesh(r, m, m.a[0], m.a[1], [
        [3, true],
        [2, false],
        [4, false],
        [2, true],
      ]);
    if (gone()) return drop();
    if (m.v)
      c.v = await G.mesh(r, m, m.v[0], m.v[1], [
        [3, true],
        [2, false],
        [4, false],
        [3, false],
        [4, false],
      ]);
    if (gone()) return drop();
    c.parts = await things(r, o.reduced);
    if (gone()) return drop();
    await skin(c, li, al);
    if (gone()) return drop();
    if (rd) {
      c.road = G.tex(rd, { mip: false });
      rd.close();
    }
    for (const s of m.signs) {
      await breathe();
      if (gone()) return null;
      const b = new Board(G, s.p, s.u);
      const w = V.len(V.sub(s.p[1], s.p[0])),
        h = V.len(V.sub(s.p[3], s.p[0]));
      b.paint(paintSign(s, w / h, Math.min(small ? 768 : 1280, Math.round(w * 420))));
      c.boards.push(b);
    }
    if (mod) {
      c.mod = mod;
      await breathe();
      if (gone()) return null;
      const p = plot(at);
      const ctx: Ctx = {
        g: G,
        anchors: m.anchors,
        plot: p,
        sim: () => o.sim(name),
        sound,
        reduced: o.reduced,
        small,
        boxes,
        tubes,
        ropes: live,
        sprites,
        board: (q, glow) => {
          const b = new Board(G, q);
          b.self = glow;
          c.boards.push(b);
          return b;
        },
        person: (n) => (c.parts.find((x) => x.part instanceof Person && x.part.name === n)?.part as Person) ?? new Person(null),
        part: (n) => c.parts.find((x) => x.part.name === n)?.part ?? new Part(null),
        asked: () => ({ on: !!scores, since: t - askT }),
        light: () => lampOn(p.y + PLOT / 2),
        power: () => {
          const e = t - tog - delayAt(p.y + PLOT / 2);
          return e < 0 ? { on: !power, since: 99 } : { on: power, since: e };
        },
      };
      c.view = c.mod.create(ctx);
      await breathe();
      if (gone()) return null;
    }
    const T = m.tubes.map((u: any) => {
      const d = V.sub(u.b, u.a),
        z = V.norm(d),
        x = V.norm(V.cross(Math.abs(z[2]) < 0.9 ? [0, 0, 1] : [0, 1, 0], z)),
        y = V.cross(z, x);
      return { c, a: u.a, d, x: V.mul(x, u.r), y: V.mul(y, u.r), k: u.k, neon: u.neon, ch: u.ch };
    });
    tubeList.push(...T);
    if (at >= 0 && at < PROJECTS.length) wire(at, [...(m.signs as { p: V3[] }[]).map((q) => q.p), m.anchors?.sign ?? []]);
    chunks.push(c);
    chunks.sort((a, b) => a.y[0] - b.y[0]);
    return c;
  }
  async function skin(c: Chunk, li: ImageBitmap, al: ImageBitmap) {
    const my = gen,
      was = [c.light, c.alb];
    await breathe();
    if (dead || my !== gen) return;
    const light = await G.pack(li),
      alb = await G.strips(al, small ? 2 : 4);
    if (dead || my !== gen) return;
    [c.light, c.alb] = [light, alb];
    was.forEach((x) => x && G.gl.deleteTexture(x));
    await breathe();
  }
  /** you're getting close: the full size */
  async function sharpen(c: Chunk) {
    const my = gen;
    c.half = false;
    try {
      const [li, al] = await Promise.all([G.image(url(c.name, "light")), G.image(url(c.name, "albedo"))]);
      if (dead || my !== gen || !chunks.includes(c)) return;
      await skin(c, li, al);
      // let go of in the meantime
      if (!chunks.includes(c)) [c.light, c.alb].forEach((x) => x && G.gl.deleteTexture(x));
    } catch {
      c.half = true;
    }
  }
  function freeChunk(c: Chunk) {
    const gl = G.gl;
    G.freeMesh(c.a);
    G.freeMesh(c.v);
    c.parts.forEach((x) => G.freeMesh(x.mesh));
    c.hush?.();
    [c.alb, c.light, c.road].forEach((x) => x && gl.deleteTexture(x));
    c.view?.dispose();
    c.boards.forEach((b) => b.free());
    tubeList = tubeList.filter((x) => x.c !== c);
    chunks = chunks.filter((x) => x !== c);
    if (c.plot >= 0) cards?.put(c.plot, true, true);
  }
  const loading = new Set<number>(),
    missed = new Map<number, number>();
  async function boot() {
    const my = ++gen;
    // after a lost context the old places are still listening to their simulations
    chunks.forEach((c) => c.hush?.());
    chunks = [];
    tubeList = [];
    loading.clear();
    wired.clear();
    cards = null;
    G = new Gfx(o.canvas);
    gauge = new Gauge(G.gl, (ms) => sharp.took(ms));
    built = false;
    // someone who comes in further up the street starts there
    if (target >= 1) pos = shownStop = Math.round(target);
    // On a phone the first picture is the gate and the cards: the places come with the first touch.
    const first = pos ? ahead().slice(0, 2) : small ? [] : [0, 1];
    boxes = new Batch(G, boxGeo(), 700);
    tubes = new Batch(G, tubeGeo(), 260, 1);
    wires = new Ropes(G, 3600);
    live = new Ropes(G, 700, [0.52, 0.36, 0.05, 1]);
    sprites = new Sprites(G, 190);
    const gl = G.gl,
      sfx = small ? "-s" : "",
      img = (f: string) => G.image(o.assets + f);
    const font = document.fonts?.load(`900 40px ${signFont()}`).catch(() => {});
    const [, sky, glow, ground, rl, rj] = await Promise.all([
      G.ready(),
      img(`sky${sfx}.webp`),
      img(`glow${sfx}.webp`),
      img(`ground${sfx}.webp`),
      img(`road.light${sfx}.webp`),
      grab(o.assets + "road.json").then((r) => r.json()),
      font,
    ]);
    if (dead || my !== gen) return;
    G.T.sky = G.tex(sky, { wrap: gl.MIRRORED_REPEAT });
    G.T.glow = G.tex(glow, { wrap: gl.MIRRORED_REPEAT });
    G.T.ground = G.tex(ground, { wrap: gl.REPEAT, an: small ? 2 : 8 });
    road = { ...rj, t: await G.pack(rl) };
    rainVao = G.vao(() => {
      G.at(0, 4, new Float32Array((small ? 380 : 1000) * 4).map(Math.random), false, 1);
    });
    hang();
    await Promise.all([
      chunk("gate"),
      chunk("edges"),
      farTown(),
      people(my),
      street(my),
      // one that doesn't arrive is asked for again by rest()
      ...first.map((i) => chunk(PLOTS[i], i, !small && !pos).then((c) => c && loading.add(i)).catch(() => {})),
    ]);
    if (dead || my !== gen) return;
    strokes = Array.from({ length: chunks.find((c) => c.name === "gate")!.meta.anchors.strokes }, () => ({ v: 0, was: false }));
    turnUp(true);
    await trial(my);
    if (dead || my !== gen) return;
    resize();
    start();
    const up = () => {
      if (strike > 1e8) strike = t + 0.55;
      emit("ready", {});
      rest(my);
    };
    // someone who starts in the middle of a wall gets the picture ready behind it
    if (running) wait.push(up);
    else up();
  }
  /** the walker and the rider: in the first picture, so nobody pops up in the street */
  function people(my: number) {
    return geo(o.assets + "actors.geo")
      .then(async (r) => {
        const T: Things = {};
        if (my !== gen || dead) return;
        for (const x of await things(r, o.reduced)) T[x.part.name] = x;
        if (my !== gen || dead) return;
        // one wheel, drawn twice
        T.wheelF = { part: new Part(null), mesh: T.wheel.mesh };
        T.wheelB = { part: new Part(null), mesh: T.wheel.mesh };
        actors = new Passers(T, o.reduced);
      })
      .catch(() => {});
  }
  /** the rest of the street, as pictures of itself, and every house's line to the poles */
  async function street(my: number) {
    const got = await Promise.all([geo(o.assets + "street.geo"), G.image(`${o.assets}street${small ? "-s" : ""}.webp`)]).catch(() => null);
    // without them the street is just emptier further on
    if (!got || my !== gen || dead) return;
    const [r, im] = got;
    cards = new Cards(G, r, G.tex(im, { an: 2 }));
    im.close();
    r.meta.places.forEach((m: any, i: number) => i < PROJECTS.length && wire(i, m.signs));
  }
  /** everything around you is there */
  let built = false;
  /** Nobody pays for places they don't walk to: at the gate the street stays as it is until somebody moves. */
  let stirred = false,
    /** except the first place: once the gate stands and the browser has nothing else to do, a phone fetches that one too */
    calm = false;
  /** how far on places are built, and how far back the ones you've passed are kept (metres, from the end of the plot):
   *  walking up the street, and walking back */
  const REACH = small
      ? { on: [22, 2], back: [15, 9] }
      : { on: [32, 5], back: [27, 11] },
    /** and how much further than that before one is let go of, so nothing comes and goes on a step back */
    SLACK = small ? 1 : 3.5,
    /** never more places than this at once, whatever the hurry: a phone's memory */
    MOST = small ? 9 : 12,
    /** as far as the smaller things in a place reach: from here on it's the real one */
    REAL = small ? 19 : 23;
  let way: "on" | "back" = "on",
    /** the furthest you got this way */
    turned = 0;
  for (const e of ["pointerdown", "touchstart", "wheel", "keydown", "scroll"])
    listen(window, e, () => (stirred = true), { passive: true, once: true });
  const within = (i: number, y: number, more = 0) =>
    plot(i).y - y < REACH[way][0] + more && plot(i).y + PLOT - y > -REACH[way][1] - more;
  /** the plots around you, nearest first */
  function ahead() {
    const y = camY(pos);
    return PLOTS.map((_, i) => i)
      .filter((i) => within(i, y))
      .sort((a, b) => Math.abs(plot(a).y - y) - Math.abs(plot(b).y - y));
  }
  /** What's far away is let go of. Otherwise the card goes when the real place is there and close enough to tell. */
  function turnUp(now = false) {
    const y = camY(pos),
      on = way === "on";
    turned = on ? Math.max(turned, pos) : Math.min(turned, pos);
    if (Math.abs(pos - turned) > 0.3) {
      way = on ? "back" : "on";
      turned = pos;
    }
    for (const c of [...chunks]) {
      if (c.plot < 0) continue;
      const stays = within(c.plot, y, SLACK);
      // in front of you its card comes back first
      if (!stays && (!cards || !c.up || fade < 0.2 || c.y[1] < y || cards.k[c.plot] >= 1)) {
        freeChunk(c);
        loading.delete(c.plot);
      } else if (stays === !!c.leaving) {
        c.leaving = !stays;
        if (c.up) cards?.put(c.plot, !stays);
      }
    }
    for (const c of chunks)
      if (!c.up && c.y[0] - y < (cards ? REAL : 99)) {
        c.up = true;
        cards?.put(c.plot, false, now || fade < 0.2 || c.y[0] < y - 2);
      }
    // more of each frame goes to building when you're nearly there, or already waiting
    pace.ms = fade < 0.2 ? 14 : PLOTS.some((_, i) => Math.abs(plot(i).y - y) < 9 && !chunks.some((c) => c.plot === i)) ? 9 : 4;
  }
  /** the street around you, nearest first: a few at a time, so one is on its way while another is being built */
  async function rest(my: number) {
    let busy = 0;
    setTimeout(() => {
      const go = () => (calm = true);
      if ("requestIdleCallback" in window) requestIdleCallback(go, { timeout: 2500 });
      else go();
    }, 1000);
    while (!dead && my === gen) {
      const want = (stirred || pos > 0 || target > 0 ? ahead() : calm ? [0] : []).filter((i) => !loading.has(i));
      const blurry = chunks.find((c) => c.half && stirred);
      built = !want.length && !busy && !blurry;
      if (blurry && !want.length && !busy) await sharpen(blurry);
      for (const i of want.slice(0, Math.max(0, Math.min(3 - busy, MOST - loading.size)))) {
        busy++;
        loading.add(i);
        chunk(PLOTS[i], i)
          .then((c) => {
            if (!c) return;
            // it's up before the picture comes back into view
            if (o.portrait && !running) settle();
          })
          // a file that didn't arrive is asked for again, a little later each time
          .catch(() => {
            missed.set(i, (missed.get(i) ?? 0) + 1);
            setTimeout(() => my === gen && loading.delete(i), Math.min(20000, 900 * 2 ** missed.get(i)!));
          })
          .finally(() => busy--);
      }
      await new Promise((r) => setTimeout(r, want.length ? 30 : 100));
    }
  }
  async function farTown() {
    const r = await geo(o.assets + "far.geo"),
      m = r.meta,
      gl = G.gl;
    if (dead) return;
    const U = m.units.map(([v, i]: number[]) => {
      const p = r.get(v, 3, true),
        n = r.get(v, 2, false),
        k = r.get(v, 3, false),
        ix = r.index(i);
      return { v, i, p, n, k, ix };
    });
    far = m.n.map((n: number, q: number) => {
      const p = r.get(n, 3, true),
        b = r.get(n, 6, false),
        u = U[q];
      const pad = (a: any, C: any) => {
        const d = new C((a.length / 3) * 4);
        for (let i = 0; i < a.length / 3; i++) for (let j = 0; j < 3; j++) d[i * 4 + j] = a[i * 3 + j];
        return d;
      };
      return {
        n,
        i: u.i,
        vao: G.vao(() => {
          G.at(0, 3, pad(u.p, Uint16Array), true, 0, 8);
          G.at(1, 2, u.n);
          G.at(2, 3, pad(u.k, Uint8Array), true, 0, 4);
          G.at(3, 3, pad(p, Uint16Array), true, 1, 8);
          const d = new Uint8Array(n * 8);
          for (let i = 0; i < n; i++) for (let j = 0; j < 6; j++) d[i * 8 + j] = b[i * 6 + j];
          G.at(4, 4, d, true, 1, 8, 0);
          gl.enableVertexAttribArray(5);
          gl.vertexAttribPointer(5, 2, gl.UNSIGNED_BYTE, true, 8, 4);
          gl.vertexAttribDivisor(5, 1);
          G.vbo(new Uint16Array(u.ix), gl.STATIC_DRAW, gl.ELEMENT_ARRAY_BUFFER);
        }),
      };
    });
    const X = m.terrain.x as number[],
      [y0, y1, ny] = m.terrain.y,
      H = r.get(X.length * ny, 1, true),
      P: number[] = [],
      I: number[] = [],
      h = (i: number, j: number) => H[clamp(i, 0, X.length - 1) * ny + clamp(j, 0, ny - 1)] / 400 - 20,
      Y = (j: number) => y0 + ((y1 - y0) * j) / (ny - 1);
    for (let i = 0; i < X.length; i++)
      for (let j = 0; j < ny; j++) {
        const k = V.norm([
          -(h(i + 1, j) - h(i - 1, j)) / (X[Math.min(X.length - 1, i + 1)] - X[Math.max(0, i - 1)] || 1),
          -(h(i, j + 1) - h(i, j - 1)) / (Y(2) - Y(0)),
          1,
        ]);
        P.push(X[i], Y(j), h(i, j), ...k);
        if (i < X.length - 1 && j < ny - 1) {
          if (X[i] < 0 && X[i + 1] > 0 && Y(j) < END + 12) continue;
          const a = i * ny + j;
          I.push(a, a + ny, a + ny + 1, a, a + ny + 1, a + 1);
        }
      }
    far.spots = m.spots;
    far.ter = {
      n: I.length,
      vao: G.vao(() => {
        G.vbo(new Float32Array(P));
        G.at(0, 3, null, false, 0, 24, 0);
        G.at(1, 3, null, false, 0, 24, 12);
        G.vbo(new Uint16Array(I), gl.STATIC_DRAW, gl.ELEMENT_ARRAY_BUFFER);
      }),
    };
  }
  function hang() {
    const P = poles(),
      top = (i: number, q: number, z = 7.24): V3 => [P[i].x + q, P[i].y, z];
    // the line ends at the first pole inside the gate: nothing may hang in front of the lit name
    for (let i = 1; i < P.length - 1; i++) {
      for (const q of [-0.65, -0.3, 0.3, 0.65]) wires.sag(top(i, q), top(i + 1, q), 0.42 + Math.abs(q) * 0.16, 0.01, 14);
      for (const [a, z, s, r] of [
        [0.1, 6.2, 0.75, 0.022],
        [-0.1, 6.0, 0.95, 0.014],
        [0.12, 5.85, 1.15, 0.02],
        [0, 5.7, 0.8, 0.01],
      ])
        wires.sag(top(i, a, z), top(i + 1, -a, z + 0.05), s, r, 14);
    }
    for (const z of [7.24, 6.2, 5.9]) wires.sag([P[0].x, P[0].y, z], [2.4, -44, z + 0.8], 0.9, z > 7 ? 0.012 : 0.02);
    wires.sag([P[0].x, P[0].y, 7.24], [-11, -36, 8.4], 0.9, 0.012);
    wires.sag([P[1].x, P[1].y, 6.3], [-4.2, 0, 3.42], 0.3, 0.012);
    wires.sag([P[1].x, P[1].y, 7.24], [-24, 30, 9], 1.6, 0.012, 18);
  }
  /** Each house's own line, from the nearest pole. It comes down onto the back of the house's sign, so it never crosses a name. */
  const wired = new Set<number>();
  function wire(i: number, signs: V3[][]) {
    if (wired.has(i)) return;
    wired.add(i);
    const P = poles(),
      p = plot(i),
      // the name is the biggest thing painted up there
      area = (q: V3[]) => (Math.min(...q.map((v) => v[2])) > 1.7 ? V.len(V.sub(q[1], q[0])) * V.len(V.sub(q[3], q[0])) : 0),
      sign = signs
        .filter((q) => q.length === 4 && area(q))
        .sort((a, b) => area(b) - area(a))[0] as V3[] | undefined,
      ends: V3[] = [
        [p.side * 4.35, p.y + 3.4, 3.0],
        [p.side * 4.4, p.y + 5.4, 2.7],
      ];
    if (sign) {
      const x = p.side * (Math.min(...sign.map((q) => Math.abs(q[0]))) + 0.1),
        z = Math.max(...sign.map((q) => q[2])) - 0.03,
        ys = sign.map((q) => q[1]),
        [a, b] = [Math.min(...ys) + 0.12, Math.max(...ys) - 0.12];
      ends[0] = [x, a, z];
      ends[1] = [x, b, z];
    }
    const k = P.map((q, j) => [Math.abs(q.y - ends[0][1]) + (q.x * p.side < 0 ? 3 : 0), j]).sort((a, b) => a[0] - b[0])[0][1];
    if (sign && Math.abs(ends[1][1] - P[k].y) < Math.abs(ends[0][1] - P[k].y)) ends.reverse();
    wires.sag([P[k].x, P[k].y, 6.35], ends[0], sign ? 0.12 : 0.28, 0.011, 9);
    // a second one for every third house, but not through a paper roof
    if (i % 3 === 0 && PROJECTS[i] !== "paid-downloads") wires.sag([P[k].x, P[k].y, 5.8], ends[1], sign ? 0.12 : 0.4, 0.009, 9);
  }

  // ------------------------------------------------------------------ camera
  const mods: Record<string, Stop> = {},
    GATE: Stop = {
      eye: [-0.7, -10.6, 2.0],
      at: [-0.1, 0, 4.72],
      w: 8.3,
      h: 3.9,
      phone: { eye: [-0.2, -11.6, 1.35], at: [0, 0, 3.75], w: 8.7, h: 6.4 },
    },
    RONDA: Stop = { eye: [2.1, END - 7.2, 1.55], at: [0.1, END + 4, 3.0], w: 8.4, h: 7.8 };
  function stopAt(i: number): { s: Shot; side: number } {
    if (i <= 0) return { s: o.portrait ? GATE.phone! : GATE, side: 1 };
    const p = i > PROJECTS.length ? { side: 1, y: END } : plot(i - 1),
      n = STOPS[i],
      m = mods[n] || chunks.find((c) => c.name === n)?.mod?.stop;
    if (m) {
      mods[n] = m;
      return { s: o.portrait && m.phone ? m.phone : m, side: p.side };
    }
    if (i > PROJECTS.length) return { s: RONDA, side: 1 };
    return { s: { eye: [-p.side * 1.9, p.y + 0.6, 1.5], at: [p.side * 4.3, p.y + 4, 1.6], w: 6.8, h: 3.6 }, side: p.side };
  }
  /** the part of the picture the page leaves alone, 0..1: the wall takes one side, the bar the lowest strip (scene.css, wall.css) */
  function free(i: number, side: number) {
    if (o.portrait) return [0, 1, 0, 1];
    const w = o.canvas.clientWidth || innerWidth,
      h = o.canvas.clientHeight || innerHeight,
      rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    // the words stand under the name, and on a phone on its side next to it
    if (i < 1) return h <= 32 * rem ? [0.48, 0.98, 0.03, 0.84] : [0.28, 0.96, 0.02, 0.66];
    // the watch post's walls are the wide ones
    const wall = Math.min(
        0.56,
        (i > PROJECTS.length ? clamp(w * 0.45, 28 * rem, 52 * rem) : clamp(w * 0.36, 25 * rem, 42 * rem)) / w,
      ),
      foot = 1 - (3.25 * rem) / h;
    return side < 0 ? [0, 1 - wall, 0, foot] : [wall, 1, 0, foot];
  }
  /** the gate's words stand in the lower left, a fixed size in pixels: the evening is a stop darker there (and in scene.css) */
  const words = (): V3 => [
    o.portrait || free(0, 1)[0] > 0.4 ? 0 : 0.74 * clamp(1 - pos * 2.2),
    340 / (o.canvas.clientWidth || 1440),
    400 / (o.canvas.clientHeight || 900),
  ];
  type Pose = { p: V3; a: V3; f: number; s: [number, number]; roll?: number };
  function pose(i: number): Pose {
    const { s, side } = stopAt(i),
      as = G.W / G.H,
      [x0, x1, y0, y1] = free(i, side),
      D = V.len(V.sub(s.at, s.eye)),
      k = Math.max(s.h / 2 / (y1 - y0), s.w / 2 / as / (x1 - x0)) / D;
    return { p: s.eye, a: s.at, f: clamp(2 * Math.atan(k), 0.32, 1.32), s: [x0 + x1 - 1, 1 - y0 - y1] };
  }
  /**
   * The walk from one place to the next. It looks up the street on the way and turns to the next house before it gets there,
   * and it's a different walk each time: up under the wires, close past the awnings, or low over the wet road.
   */
  function along(x: number): Pose {
    const i = clamp(Math.floor(x), 0, STOPS.length - 1),
      u = x - i,
      A = pose(i);
    if (u < 1e-4 || i >= STOPS.length - 1) return A;
    const B = pose(i + 1),
      e = ease(u),
      b = Math.sin(Math.PI * u),
      turn = i ? ease(clamp(u * 1.14)) : e,
      da = V.norm(V.sub(A.a, A.p)),
      db = V.norm(V.sub(B.a, B.p)),
      d = V.add(V.mix(da, db, turn), [0, (i ? 1.5 : 1.1) * b, 0.02 * b]),
      p = V.mix(A.p, B.p, i ? e : mix(u, e, 0.6));
    let wide = 0.14 * b;
    if (!i) p[0] *= 1 - 0.85 * b;
    else if (i % 3 === 0) {
      p[2] += 1.75 * b * b;
      d[2] -= 0.24 * b;
      wide = 0.2 * b;
    } else if (i % 3 === 1) {
      const late = ease(clamp((u - 0.22) / 0.78));
      p[0] =
        mix(A.p[0], B.p[0], late) +
        Math.sign(A.p[0]) * Math.max(0, 2.85 - Math.abs(A.p[0])) * Math.sin(Math.PI * clamp(u / 0.62)) ** 2;
      p[2] += 0.25 * b;
    } else {
      p[2] = mix(p[2], 0.5, b * b);
      d[2] += 0.16 * b;
    }
    return {
      p,
      a: V.add(p, V.mul(V.norm(d), 10)),
      f: Math.min(1.36, mix(A.f, B.f, e) + wide),
      s: [mix(A.s[0], B.s[0], e), mix(A.s[1], B.s[1], e)],
      // it leans into the crossing
      roll: i ? 0.045 * b * b * Math.sign(B.p[0] - A.p[0]) : 0,
    };
  }
  const camY = (x: number) => {
    const i = clamp(Math.floor(x), 0, STOPS.length - 1);
    return mix(stopAt(i).s.eye[1], stopAt(Math.min(STOPS.length - 1, i + 1)).s.eye[1], x - i);
  };

  // ------------------------------------------------------------------ light
  function nameTubes(dt: number) {
    const e = t - tog;
    let sum = 0;
    strokes.forEach((s, i) => {
      const h = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;
      let v = power ? 1 : 0;
      if (o.reduced) {
        /* steady */
      } else if (power) {
        // they strike when the picture comes up, and again after a power cut. All are on within two seconds.
        const q = tog < -50 ? t - strike : e - delayAt(0),
          b = (i / strokes.length) * 1.1 + h * 0.3;
        v = q < b ? 0 : q < b + 0.42 ? (Math.sin((q - b) * 36 + i) > 0.15 ? 0.6 : 0.03) : 1;
        if (v === 1 && i === 12) {
          const z = (t * 0.37) % 5;
          if (z < 0.22 && Math.sin(t * 40) > 0) v = 0.35;
        }
      } else {
        const b = delayAt(0) + h * 0.5;
        v = e < b ? 1 : e < b + 0.16 ? 0.4 : 0;
      }
      const lit = v > 0.5;
      if (lit && !s.was) sound.play("tube");
      s.was = lit;
      s.v += (v - s.v) * Math.min(1, dt * 60);
      sum += s.v;
    });
    return strokes.length ? sum / strokes.length : 0;
  }
  let nameLv = 0,
    /** for the tools only (see the end of this file): look from anywhere */
    eyeAt: Pose | null = null;
  function step(dt: number) {
    t += dt;
    // on a phone the page moves the camera, and cuts it only while the picture is out of sight (street.ts)
    if (o.portrait) pos = shownStop = target;
    else if (!o.reduced) {
      // far away it's a cut: a blink, and you're there. It keeps its eyes shut until the place is built, two seconds at most.
      if (Math.abs(target - pos) > 1.25) blink = 1;
      if (blink) {
        fade = Math.max(0, fade - dt * 7);
        if (!fade) {
          pos = target;
          speed = 0;
          blink += dt;
          const i = Math.round(pos) - 1;
          if (blink > 3 || i < 0 || chunks.some((c) => c.plot === i)) blink = 0;
        }
      } else {
        fade = Math.min(1, fade + dt * 4.5);
        // a camera has weight: it's slow to start and slow to stop
        speed += ((target - pos) * 160 - speed * 25.3) * dt;
        pos += speed * dt;
        if (Math.abs(target - pos) < 1e-4 && Math.abs(speed) < 1e-3) {
          pos = target;
          speed = 0;
        }
      }
    } else {
      const want = clamp(Math.round(target), 0, STOPS.length - 1);
      if (want !== shownStop) {
        fade -= dt * 6;
        if (fade <= 0) {
          fade = 0;
          shownStop = want;
        }
      } else fade = Math.min(1, fade + dt * 4);
      pos = shownStop;
    }
    mx += (px - mx) * Math.min(1, dt * 3);
    my += (py - my) * Math.min(1, dt * 3);
    nameLv = nameTubes(dt);
    amber += ((power ? 1 : 0.05) - amber) * Math.min(1, dt * (power ? 2 : 1.3));
    // each house that goes, or comes back, can be heard
    for (let r = 0; r < 10; r++) {
      const d = delayAt(togY + r * 8.4 + 0.1) - (t - tog);
      if (d <= 0 && d > -dt && !o.reduced) sound.play("relay", r);
    }
    exp += ((power ? 1 : 1.38) - exp) * Math.min(1, dt * (power ? 1.6 : 0.6));
    // the storm is behind the mountain by now: a glow in the clouds, and the sound of it seconds later
    if (!o.reduced && t > storm) {
      if (storm && t - tog > 6) {
        flash = Math.max(flash, 0.1);
        grumble = t + 2.6 + Math.random() * 1.8;
      }
      storm = t + 45 + Math.random() * 50;
    }
    if (grumble && t > grumble) {
      grumble = 0;
      sound.play("thunder");
    }
    flash = flash < 0.002 ? 0 : flash * Math.exp(-dt * (flash > 0.25 ? 5 : 9));
    asking += ((scores ? 1 : 0) - asking) * Math.min(1, dt * 3);
    if (asking > 0.01) {
      // the best answer lights first, the others after it, each as bright as its note is close
      const k = o.reduced ? 1 : Math.min(1, dt * 7);
      for (let i = 0; i < 51; i++) if (scores && (o.reduced || t - askT > 0.5 + askAt[i])) ask[i] += (askTo[i] - ask[i]) * k;
    }
    boxes.reset();
    tubes.reset();
    live.reset();
    sprites.reset();
    const y = camY(pos);
    turnUp();
    cards?.step(o.reduced ? 1 : dt);
    // a phone stands right in front of the place, and its card is only good from down the street: dusk until the place is there
    if (o.portrait) {
      const i = Math.round(pos) - 1;
      o.canvas.toggleAttribute("data-bare", i >= 0 && i < PROJECTS.length && !chunks.some((c) => c.plot === i && c.up));
    }
    for (const c of chunks)
      if ((c.awake = !!c.up && c.y[1] > y - 8)) {
        crowd(c, dt);
        c.view?.step(dt, t);
      }
    for (const u of tubeList) {
      if (!u.c.up || u.a[1] > y + 60 || u.a[1] < y - 14) continue;
      const v = u.k != null ? (strokes[u.k]?.v ?? 0) : u.c.view ? u.c.view.light(u.ch) : power ? 1 : 0;
      tubes.put(u.x, u.y, u.d, u.a, u.neon ? [0.1, 1, 0.42] : NAME, v * (u.neon ? 2.2 : u.k != null ? 1.75 : 2.3));
    }
    lampsAt.forEach((p, i) => {
      if (Math.abs(p[1] - y) > 60) return;
      const g = lampOn(p[1]);
      sprites.put(p, 1.25, [1, 0.55, 0.2], 0.5 * g);
      if (!o.reduced && g > 0 && Math.abs(p[1] - y) < 16)
        for (let k = 0; k < (small ? 3 : 7); k++) {
          const a = t * (2.1 + k * 0.37) + k * 2.4 + i,
            r = 0.16 + 0.26 * Math.abs(Math.sin(t * 0.7 + k * 1.9));
          sprites.put(
            [p[0] + Math.cos(a) * r, p[1] + Math.sin(a * 1.3) * r, p[2] - 0.12 + Math.sin(a * 1.7 + k) * r * 0.8],
            0.013,
            [1, 0.82, 0.55],
            1.6,
            2,
          );
        }
    });
    if (asking > 0.05 && far?.spots)
      for (let i = 0; i < 51; i++)
        if (ask[i] > 0.4) sprites.put(far.spots[i], 8 * ask[i], [1, 0.66, 0.3], 0.3 * asking * ask[i] ** 2);
    // the evening's traffic. Nobody passes between a held camera and its place: the bike goes round behind the camera, slows to
    // a crawl further up until it's in that lane, and the walker is gone by the second stop.
    if (actors) {
      // where the camera is going to stand, not where it is now
      const i = Math.round(target),
        { eye, at } = stopAt(i).s,
        last = i > PROJECTS.length,
        gap = actors.bikeY - y,
        // the side of the camera that's away from the place
        off = Math.sign(eye[0] - at[0]) || 1,
        lane = i < 1 ? (pos < 0.12 ? 1.42 : 2.2) : clamp(eye[0] + off * 0.95, -3.2, 3.2),
        away = Math.abs(pos - Math.round(pos)),
        wrong = i > 0 && (actors.bikeX - eye[0]) * off < 0.3,
        // the stretch of road in the picture
        top = Math.max(eye[1], at[1]) + 5,
        foot = Math.min(eye[1], at[1]) - 5,
        unseen = (x: number, y: number) => !sees([x, y, 1]);
      // you set off, still looking at a house: now and then he is just then riding down the street towards you
      if (pos > 0.9 && !last && away > 0.004 && away < 0.09 && Math.abs(target - pos) > 0.05 && t - met > 18 && (gap < 4 || gap > 40) && unseen(actors.bikeX, actors.bikeY) && unseen(lane, y + 31)) {
        met = t;
        actors.bikeY = y + 31;
        actors.bikeX = lane;
      } else if (wrong && actors.bikeY < top && actors.bikeY > foot) {
        // caught on the wrong side as you arrive: gone already if you haven't seen him, and otherwise he hurries on
        if (unseen(actors.bikeX, actors.bikeY) && unseen(lane, foot - 8)) {
          actors.bikeY = foot - 8;
          actors.bikeX = lane;
        } else actors.bikeY -= dt * (rush = Math.min(11, rush + dt * 40));
      } else rush = 0;
      // the watch post looks up the street, so he doesn't come round again while you're there
      if (last && actors.bikeY < -190) actors.bikeY = -190;
      const hold = pos > 0.12 && wrong && actors.bikeY > top && actors.bikeY < top + 11;
      actors.step(dt, t, lane, hold, pos < 1.02, y, sees);
      if (hold) actors.bikeY = Math.max(actors.bikeY, top);
      actors.lights(sprites, t, lastF?.cam ?? stopAt(0).s.eye, small);
      if (sound.on) {
        const d = Math.abs(actors.bikeY - y);
        sound.mix(nameLv * clamp(1 - pos), clamp(1 - d / 34) ** 2, (actors.bikeY - y) / Math.max(4, d));
      }
    }
  }
  /** could somebody standing there be in the picture? */
  function sees(p: V3) {
    const m = lastF?.vp;
    if (!m) return true;
    const w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15];
    return (
      w > 0 &&
      Math.abs(m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) < 1.25 * w &&
      Math.abs(m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) < 1.6 * w
    );
  }
  /** people live their own lives, and look up when something happens in front of them */
  function crowd(c: Chunk, dt: number) {
    if (!c.parts.length) return;
    if (!c.hush && c.view) {
      const s = o.sim(c.name);
      if (s) c.hush = s.subscribe(() => (c.stir ??= t));
    }
    const h = c.stir != null ? (c.view?.hits() as Hit[])?.[0] : undefined,
      at = h?.p ?? h?.line?.[Math.floor(h.line.length / 3)];
    c.parts.forEach(({ part: p }, i) => {
      if (!(p instanceof Person)) return;
      // nobody turns at the same moment
      const late = 0.12 + ((i * 0.37 + c.plot * 0.21) % 0.5);
      if (at && t - c.stir! >= late && t - c.stir! - dt < late) p.glance(at, 1.2 + ((i * 0.7) % 1.1));
      p.step(dt);
    });
    if (c.stir != null && t - c.stir > 3.5) c.stir = undefined;
  }
  /** how long after the switch the power turns at y: gridAt() in shaders.ts */
  function delayAt(y: number) {
    const r = Math.min(9, Math.floor(Math.abs(y - togY) / 8.4));
    return power ? 1.4 + (9 - r) * 0.1 : 0.2 + r * 0.14;
  }
  const lampOn = (y: number) => {
    return power === t - tog > delayAt(y) ? 1 : 0;
  };

  // ------------------------------------------------------------------ drawing
  const P1 = new Float32Array(12),
    C1 = new Float32Array(12);
  function borrow(prog: any, at: V3) {
    const L: [V3, V3][] = lampsAt.map((p) => [p, V.mul(GRID, 7 * lampOn(p[1]))] as [V3, V3]);
    L.push([[0, -0.6, 4.8], V.mul(NAME, 6 * nameLv)]);
    for (const c of chunks) if (c.view?.lamps && c.view.light("A") > 0) L.push(...c.view.lamps());
    L.sort((a, b) => V.len(V.sub(a[0], at)) - V.len(V.sub(b[0], at)));
    room(prog, L, 1);
  }
  function room(prog: any, L: [V3, V3][], sky: number) {
    for (let i = 0; i < 4; i++) {
      P1.set(L[i]?.[0] ?? [0, 0, 99], i * 3);
      C1.set(L[i]?.[1] ?? [0, 0, 0], i * 3);
    }
    G.gl.uniform3fv(prog.u("uP1"), P1);
    G.gl.uniform3fv(prog.u("uC1"), C1);
    G.gl.uniform3fv(prog.u("uSkyL"), V.mul(SKY, sky));
  }
  function seenBy(f: Frame, lo: number[], hi: number[]) {
    const m = f.vp!;
    let a = 63;
    for (let k = 0; k < 8; k++) {
      const x = k & 1 ? hi[0] : lo[0],
        y = k & 2 ? hi[1] : lo[1],
        z = k & 4 ? hi[2] : lo[2],
        X = m[0] * x + m[4] * y + m[8] * z + m[12],
        Y = m[1] * x + m[5] * y + m[9] * z + m[13],
        W = m[3] * x + m[7] * y + m[11] * z + m[15];
      a &= (X < -W ? 1 : 0) | (X > W ? 2 : 0) | (Y < -W ? 4 : 0) | (Y > W ? 8 : 0) | (W < 0 ? 16 : 0);
      if (!a) return true;
    }
    return false;
  }
  function frame() {
    const c = eyeAt ?? along(pos),
      sw = o.reduced ? 0 : 1,
      r = V.norm(V.cross(V.sub(c.a, c.p), [0, 0, 1]));
    const cam = V.add(c.p, [
      Math.sin(t * 0.37) * 0.01 * sw + r[0] * mx * 0.16,
      r[1] * mx * 0.16,
      Math.sin(t * 0.53) * 0.008 * sw - my * 0.07,
    ]);
    const f: Frame = {
      cam,
      at: c.a,
      fov: c.f,
      shift: c.s,
      roll: c.roll,
      t: o.reduced ? 8 : t,
      grid: [t - tog, power ? 1 : -1, togY],
      amber,
      flash,
      bike: actors?.bikeNear ? [...actors.lamp, 3.2] : [0, 0, 0, 0],
      exp: 1.52 * exp,
      rain: o.reduced ? 0 : 1,
      lamp: nameLv,
      fade,
      dark: eyeAt ? [0, 1, 1] : words(),
    };
    G.camera(f);
    const near = [...chunks].sort(
        (a, b) => Math.abs((a.y[0] + a.y[1]) / 2 - cam[1] - 6) - Math.abs((b.y[0] + b.y[1]) / 2 - cam[1] - 6),
      ),
      roads = near.filter((k) => k.up && k.road).slice(0, 2),
      em = new Float32Array(18);
    em.set(V.mul(GRID, 0.62), 3);
    for (const k of chunks) {
      const s = k.meta,
        A = k.name === "gate" || k.name === "edges" ? nameLv : (k.view?.light("A") ?? 0),
        B = k.view?.light("B") ?? 0,
        tA = k.name === "gate" || k.name === "edges" ? NAME : (k.mod?.tint.A ?? NAME),
        tB = k.mod?.tint.B ?? GRID;
      for (const [d, q] of [
        [k.ls, s.ls],
        [k.vs, s.vs],
      ] as [Float32Array, number[]][])
        for (let j = 0; j < 3; j++) {
          d[j] = SKY[j] * q[0];
          d[3 + j] = GRID[j] * q[1] * 3.4;
          d[6 + j] = tA[j] * q[2] * 1.15 * A;
          d[9 + j] = tB[j] * (q[3] || 0) * 1.6 * B;
        }
    }
    const gl = G.gl,
      cheap = G.lv.cheap;
    G.render(f, (mir, w, h) => {
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.disable(gl.BLEND);
      gl.enable(gl.CULL_FACE);
      gl.frontFace(mir ? gl.CW : gl.CCW);
      const vis = near.filter((k) => k.up && (k.a || k.v) && seenBy(f, k.meta.lo, k.meta.hi) && (!mir || !cheap || k.y[0] - cam[1] < 40)),
        lit = (p: any, k: Chunk, s: Float32Array) => {
          gl.uniform3fv(p.u("uLo"), k.meta.lo);
          gl.uniform3fv(p.u("uHi"), k.meta.hi);
          gl.uniform3fv(p.u("uLS"), s);
          em.set([s[6], s[7], s[8]], 12);
          const b = k.view?.light("B") ?? 0;
          em.set([1.9 * b, 1.3 * b, 0.7 * b], 15);
          gl.uniform3fv(p.u("uEm"), em);
        };
      let p = G.shade("atlas", f, mir);
      gl.uniform1i(p.u("tA"), 0);
      gl.uniform1i(p.u("tL"), 1);
      for (const k of vis)
        if (k.a) {
          lit(p, k, k.ls);
          G.bind(0, k.alb!);
          G.bind(1, k.light!);
          gl.bindVertexArray(k.a.vao);
          gl.drawElements(gl.TRIANGLES, k.a.n, k.a.type, 0);
        }
      gl.disable(gl.CULL_FACE);
      p = G.shade("vert", f, mir);
      for (const k of vis)
        if (k.v && !(mir && cheap && k.y[0] - cam[1] > 22 && k.name !== "edges")) {
          lit(p, k, k.vs);
          gl.bindVertexArray(k.v.vao);
          gl.drawElements(gl.TRIANGLES, k.v.n, k.v.type, 0);
        }
      if (vis.some((k) => k.parts.length)) {
        p = G.shade("man", f, mir);
        for (const k of vis)
          if (k.parts.length && !(mir && cheap && k.y[0] - cam[1] > 14)) {
            lit(p, k, k.vs);
            for (const x of k.parts)
              if (!x.part.hidden) {
                gl.uniform3fv(p.u("uLo"), x.mesh.lo);
                gl.uniform3fv(p.u("uHi"), x.mesh.hi);
                gl.uniformMatrix4fv(p.u("uB"), false, x.part.bones);
                gl.bindVertexArray(x.mesh.vao);
                gl.drawElements(gl.TRIANGLES, x.mesh.n, x.mesh.type, 0);
              }
          }
      }
      p = G.shade("sign", f, mir);
      gl.uniform1i(p.u("tX"), 0);
      gl.uniform1i(p.u("tL"), 1);
      for (const k of vis)
        for (const b of k.boards)
          if (b.t) {
            gl.uniform3fv(p.u("uLS"), k.ls);
            gl.uniform1f(p.u("uSelf"), b.self);
            G.bind(0, b.t);
            G.bind(1, k.light!);
            gl.bindVertexArray(b.vao);
            gl.drawArrays(gl.TRIANGLES, 0, 6);
          }
      cards?.draw(G.shade("card", f, mir));
      p = G.shade("dyn", f, mir);
      borrow(p, [cam[0], cam[1] + 5, 2]);
      boxes.draw();
      for (const k of chunks)
        if (k.view?.draw && k.awake) {
          // every place starts with the street's own lamps: the last one may have put up others
          const lit = (n: string) => {
            p = G.shade(n, f, mir);
            if (n !== "sign") borrow(p, [cam[0], cam[1] + 5, 2]);
            return p;
          };
          lit("dyn");
          k.view.draw({
            mirror: !!mir,
            frame: f,
            use: lit,
            room: (lamps, sky = 1) => room(p, lamps, sky),
          });
        }
      p = G.shade("dyn", f, mir);
      borrow(p, [cam[0], cam[1] + 5, 2]);
      tubes.draw();
      if (actors) movers(actors, f, mir);
      if (!mir) {
        p = G.shade("road", f, 0);
        gl.uniform3f(p.u("uRd"), road.y[0], road.y[1], road.x);
        const L = new Float32Array(12);
        for (let j = 0; j < 3; j++) {
          L[j] = SKY[j] * road.s[0];
          L[3 + j] = GRID[j] * road.s[1] * 3.4;
          L[6 + j] = NAME[j] * road.s[2] * 1.15 * nameLv;
        }
        gl.uniform3fv(p.u("uLS"), L);
        G.bind(1, road.t);
        G.bind(2, G.T.ground);
        G.bind(3, G.RT.ref.t);
        gl.uniform1i(p.u("tL"), 1);
        gl.uniform1i(p.u("tG"), 2);
        gl.uniform1i(p.u("tR"), 3);
        const oy = [9e3, 9e3 + 1, 9e3, 9e3 + 1];
        [0, 1].forEach((j) => {
          const k = roads[j];
          G.bind(4 + j, k?.road ?? road.t);
          gl.uniform1i(p.u("tO" + (j + 1)), 4 + j);
          const v = new Float32Array(6);
          if (k) {
            oy[j * 2] = k.meta.road[0];
            oy[j * 2 + 1] = k.meta.road[1];
            const A = k.view!.light("A"),
              B = k.view!.light("B");
            for (let q = 0; q < 3; q++) {
              v[q] = k.mod!.tint.A[q] * k.meta.rs[0] * 1.15 * A;
              v[3 + q] = k.mod!.tint.B[q] * (k.meta.rs[1] || 0) * 1.6 * B;
            }
          }
          gl.uniform3fv(p.u("uO" + (j + 1)), v);
        });
        gl.uniform4fv(p.u("uOy"), oy);
        gl.uniform2f(p.u("uRes"), w, h);
        gl.uniform1f(p.u("uRain"), f.rain);
        gl.uniform1f(p.u("uMip"), G.RT.ref.lv - 1);
        gl.uniform1f(p.u("uCheap"), cheap ? 1 : 0);
        gl.bindVertexArray(G.empty);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      p = G.shade("far", f, mir);
      gl.uniform3fv(p.u("uSkyL"), V.mul(SKY, 1.7));
      gl.uniform4fv(p.u("uAsk"), ask);
      gl.uniform1f(p.u("uAsking"), asking);
      gl.uniform1f(p.u("uWalk"), pos / (STOPS.length - 1));
      for (const u of far)
        if (!(mir && cheap)) {
          gl.bindVertexArray(u.vao);
          gl.drawElementsInstanced(gl.TRIANGLES, u.i, gl.UNSIGNED_SHORT, 0, u.n);
        }
      p = G.shade("ter", f, mir);
      gl.uniform3fv(p.u("uSkyL"), V.mul(SKY, 1.7));
      gl.bindVertexArray(far.ter.vao);
      gl.drawElements(gl.TRIANGLES, far.ter.n, gl.UNSIGNED_SHORT, 0);
      p = G.shade("sky", f, mir);
      gl.uniform3fv(p.u("uR"), f.sky.s);
      gl.uniform3fv(p.u("uU"), f.sky.u);
      gl.uniform3fv(p.u("uF"), f.sky.f);
      gl.uniform4fv(p.u("uP"), f.sky.p);
      G.bind(6, G.T.glow);
      gl.uniform1i(p.u("tGlow"), 6);
      gl.bindVertexArray(G.empty);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      p = G.shade("rope", f, mir);
      gl.uniform2f(p.u("uPx"), w / 2, h / 2);
      wires.draw();
      live.draw();
      gl.blendFunc(gl.ONE, gl.ONE);
      p = G.shade("spot", f, mir);
      gl.uniform2f(p.u("uPx"), w / 2, h / 2);
      G.bind(2, G.T.ground);
      gl.uniform1i(p.u("tG"), 2);
      sprites.draw();
      if (!mir && f.rain) {
        p = G.shade("rain", f, 0);
        gl.uniform2f(p.u("uPx"), w / 2, h / 2);
        gl.uniform4f(p.u("uLamp"), 0, 0, 4.6, nameLv);
        gl.bindVertexArray(rainVao);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, small ? 380 : 1000);
      }
      gl.depthMask(true);
    });
    lastF = f;
  }
  let lastF: Frame | null = null;
  function movers(a: Passers, f: Frame, mir: number) {
    const gl = G.gl,
      p = G.shade("part", f, mir);
    a.draw(
      ({ part, mesh }, wind, bike) => {
        gl.uniform1f(p.u("uGlow"), bike ? 1 : 0);
        gl.uniform3fv(p.u("uWind"), wind);
        gl.uniform3fv(p.u("uLo"), mesh.lo);
        gl.uniform3fv(p.u("uHi"), mesh.hi);
        gl.uniformMatrix4fv(p.u("uB"), false, part.bones);
        gl.bindVertexArray(mesh.vao);
        gl.drawElements(gl.TRIANGLES, mesh.n, mesh.type, 0);
      },
      (at) => borrow(p, at),
    );
  }

  // ------------------------------------------------------------------ running, slowing down, stopping
  function loop(now: number) {
    if (!running) return;
    raf = requestAnimationFrame(loop);
    const raw = last ? now - last : 16;
    last = now;
    if (born < 0) born = t;
    step(Math.min(0.05, raw / 1000));
    const ask = sharp.top && !fixed && limit < 40;
    if (ask) gauge.begin();
    frame();
    if (ask) gauge.end();
    focus(raw);
    if (wait.length) wait.splice(0).forEach((f) => f());
    if (++seen > 30 && raw < 400) {
      avg += (raw - avg) * 0.05;
      slow = avg > limit ? slow + 1 : Math.max(0, slow - 2);
      if (slow > 45 && !fixed && (G.zoom > 1 || level > 0 || capped())) {
        if (G.zoom > 1) {
          sharp.fall();
          most = sharp.top;
        } else if (level > 0) {
          before ??= { level, avg };
          level--;
        } else {
          // the phone itself holds the page at 30 (low power mode does), whatever we draw: then it may as well look good
          level = before!.level;
          limit = 40;
        }
        slow = 0;
        seen = -20;
        avg = 16;
        size();
      }
    }
  }
  let limit = 21.5,
    before: { level: number; avg: number } | null = null;
  const capped = () => limit < 40 && !!before && avg > 31 && avg < 36 && before.avg > 31 && before.avg < 36;
  const first = level,
    pin = typeof location === "undefined" ? undefined : location.search.match(/[?&]q=(\d)/)?.[1],
    fixed = !!pin,
    /** ?q=4 and 5 are the sharper steps above the first size */
    held = Math.max(0, +(pin ?? 0) - 3);
  if (pin && !held) level = +pin;
  /** Where the picture may get sharper than it starts. On phones and tablets smoothness comes first, so they stay as they are;
   *  so does anything with few cores or little memory. */
  const able = fixed
      ? held > 0
      : !small && !matchMedia("(pointer: coarse)").matches && navigator.hardwareConcurrency > 4 && !((navigator as any).deviceMemory < 4),
    sharp = new Sharp();
  let gauge: Gauge,
    /** the canvas is this many times larger than the first size, and the picture gets there in this many steps */
    full = 1,
    steps = 0,
    /** pixels the canvas may have */
    spare = held ? (small ? 1.7e6 : 5.2e6) : 0,
    tried = false,
    /** how long the camera has stood still, and when a phone's page last moved */
    rested = 0,
    scrolled = -1e4;
  const zoomOf = (n: number) => (n >= steps ? full : 1.3 ** n);
  if (small && held) listen(window, "scroll", () => (scrolled = performance.now()), { passive: true });
  /** Sharp while the camera stands still, light again when it moves. It slides from one to the other: a jump would show. */
  function focus(raw: number) {
    const moves = o.reduced ? fade < 1 : blink || Math.abs(target - pos) > 0.002 || Math.abs(speed) > 0.01;
    rested = moves || last - scrolled < 200 ? 0 : rested + raw;
    const goal = zoomOf(sharp.step),
      still = rested > 350 && G.grow(goal);
    G.zoom = still && goal >= G.zoom ? Math.min(goal, G.zoom + raw * 0.0012) : Math.max(still ? goal : 1, G.zoom - raw * 0.004);
    if (fixed || !sharp.top || limit >= 40) return;
    // no memory for it
    const turn = rested > 350 && !still ? sharp.fall() : sharp.frame(raw, still && G.zoom === goal && built, (zoomOf(sharp.step + 1) / goal) ** 2);
    if (!turn) return;
    if (turn < 0) most = sharp.top;
  }
  /** not before everything in the first picture is there: boot() gives it its size last */
  const drawable = () => !dead && road && far && G.lv && !G.gl.isContextLost();
  function start() {
    if (
      running ||
      document.hidden ||
      "covered" in document.documentElement.dataset ||
      !drawable()
    )
      return;
    running = true;
    last = 0;
    raf = requestAnimationFrame(loop);
    sound.hush(false);
  }
  function stop() {
    running = false;
    sound.mix(0, 0, 0);
    if (document.hidden) sound.hush(true);
    cancelAnimationFrame(raf);
  }
  /** The canvas can't grow later on, and a large one takes time even when the street in it is drawn small. So the card shows
   *  what it can do before anybody sees the first picture, in half a second at most. */
  async function trial(my: number) {
    if (!able || fixed || tried || !most || document.hidden) return;
    size(true);
    const w = o.canvas.clientWidth * o.canvas.clientHeight * Math.min(devicePixelRatio || 1, 2) ** 2;
    if (w < G.W * G.H * 1.2) return;
    tried = G.blind = true;
    const gaps: number[] = [],
      from = performance.now();
    for (let p = from, t = p; t - from < 500 && !sharp.usual(6) && my === gen && !dead && !document.hidden; p = t) {
      gauge.begin();
      step(0);
      frame();
      gauge.end();
      await Promise.race([new Promise(requestAnimationFrame), new Promise((r) => setTimeout(r, 100))]);
      gaps.push((t = performance.now()) - p);
    }
    G.blind = false;
    const ms = sharp.usual(6),
      beat = clamp(gaps.sort((a, b) => a - b)[Math.floor(gaps.length * 0.2)], 6.9, 16.7);
    if (ms) spare = Math.min(5.2e6, (G.W * G.H * SHARE * beat) / ms);
    sharp.forget();
  }
  function size(dry = false) {
    const w = o.canvas.clientWidth || innerWidth,
      h = o.canvas.clientHeight || innerHeight,
      L = LEVELS[level],
      at = (px: number, d: number) => Math.min(Math.min(devicePixelRatio || 1, d), Math.sqrt(px / (w * h))),
      d = small ? 2 : 1.5,
      c = at(LEVELS[first].px, d),
      own = Math.min(devicePixelRatio || 1, d),
      // a few percent short of the screen's own pixels is a blur for nothing
      k = level < first || pin ? at(L.px, d) : able && own < c * 1.05 ? own : c,
      whole = at(small ? 1.7e6 : 5.2e6, small ? 3 : 2),
      // all the way if it gets near: a cold card looks slower than it is, and nothing is as sharp as the screen's own pixels
      top = at(spare, 9) > whole * 0.75 ? whole : at(spare, 9),
      C = top > Math.max(c, k) * 1.1 ? top : Math.max(c, k);
    // on trial the canvas waits
    if (dry) G.size(w * k, h * k, L, o.canvas.width, o.canvas.height);
    else G.size(w * k, h * k, L, w * C, h * C);
    full = level === first ? C / k : 1;
    steps = full > 1.1 ? Math.ceil(Math.log(full) / Math.log(1.3) - 0.3) : 0;
    sharp.top = Math.min(most, steps);
    sharp.step = held ? Math.min(held, steps) : Math.min(sharp.step, sharp.top);
  }
  /** Nobody saw the last moments: whatever was coming or going has done so, and that's drawn at once. */
  function settle() {
    if (!drawable()) return;
    pos = target;
    turnUp(true);
    cards?.step(1);
    step(0);
    frame();
  }
  function resize() {
    if (G?.gl && road) {
      // a window being dragged is no time to make room for more
      rested = 0;
      size();
      if (!running && drawable()) {
        step(0);
        frame();
      }
    }
  }
  function hitAt(x: number, y: number): { c: Chunk; id: string } | null {
    if (!lastF?.vp) return null;
    const R = o.canvas.getBoundingClientRect(),
      m = lastF.vp,
      S = (p: V3): [number, number, number] => {
        const w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15];
        return [
          (((m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w) * 0.5 + 0.5) * R.width,
          (0.5 - ((m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w) * 0.5) * R.height,
          w,
        ];
      };
    x -= R.left;
    y -= R.top;
    let best: any = null,
      bd = 1e9;
    for (const c of chunks)
      if (c.view && Math.abs(c.plot + 1 - pos) < 0.5)
        for (const h of c.view.hits() as Hit[]) {
          let d = 1e9,
            r = 22;
          if (h.line) {
            const q = h.line.map(S);
            for (let i = 0; i < q.length - 1; i++) {
              const [ax, ay, aw] = q[i],
                [bx, by, bw] = q[i + 1];
              if (aw < 0 || bw < 0) continue;
              const vx = bx - ax,
                vy = by - ay,
                k = clamp(((x - ax) * vx + (y - ay) * vy) / (vx * vx + vy * vy || 1));
              d = Math.min(d, Math.hypot(x - ax - vx * k, y - ay - vy * k));
            }
          } else {
            const q = S(h.p!);
            if (q[2] < 0) continue;
            d = Math.hypot(x - q[0], y - q[1]);
            r = Math.max(22, ((h.r! * Math.hypot(m[1], m[5], m[9])) / q[2]) * R.height * 0.5);
          }
          if (d < r && d / r < bd) {
            bd = d / r;
            best = { c, id: h.id };
          }
        }
    return best;
  }
  /** which plot a ray through this point meets first */
  function plotAt(x: number, y: number) {
    if (!lastF) return -1;
    const R = o.canvas.getBoundingClientRect(),
      s = lastF.sky,
      a = (((x - R.left) / R.width) * 2 - 1 + s.p[2]) * s.p[0],
      b = (1 - ((y - R.top) / R.height) * 2 + s.p[3]) * s.p[1],
      d = V.add(V.add(s.f, V.mul(s.s, a)), V.mul(s.u, b));
    for (const side of [-1, 1]) {
      const k = (side * 4.4 - lastF.cam[0]) / d[0];
      if (k <= 0) continue;
      const q = V.add(lastF.cam, V.mul(d, k));
      if (q[2] < 0 || q[2] > 4.2) continue;
      for (let i = 0; i < PROJECTS.length; i++) {
        const p = plot(i);
        if (p.side === side && q[1] > p.y && q[1] < p.y + PLOT) return i;
      }
    }
    return -1;
  }
  /** the page lies over the canvas, so a tap on its empty parts is a tap on the street */
  const open = (e: Event) => {
    const el = e.target as Element;
    return el === o.canvas || /^(HTML|BODY|MAIN)$/.test(el.tagName ?? "") || !!el.classList?.contains("wall-end");
  };
  // Safari on a phone sends no click for a tap on something that isn't a link or a button, so a tap is a press that didn't move
  let down: PointerEvent | null = null;
  listen(
    document,
    "pointerdown",
    (e: PointerEvent) => {
      down = e.isPrimary && !e.button && open(e) ? e : null;
    },
    { passive: true },
  );
  listen(document, "pointercancel", () => {
    down = null;
  });
  listen(document, "pointerup", (e: PointerEvent) => {
    const from = down;
    down = null;
    if (
      !from ||
      !open(e) ||
      Math.hypot(e.clientX - from.clientX, e.clientY - from.clientY) > 10 ||
      e.timeStamp - from.timeStamp > 600 ||
      e.clientY > o.canvas.getBoundingClientRect().bottom
    )
      return;
    const h = hitAt(e.clientX, e.clientY);
    if (h) {
      if (h.c.view?.tap) h.c.view.tap(h.id);
      else o.sim(h.c.name)?.act(h.id);
      return;
    }
    const i = plotAt(e.clientX, e.clientY);
    if (i >= 0 && Math.abs(i + 1 - pos) > 0.5) emit("pick", { place: PROJECTS[i] });
  });
  listen(
    window,
    "pointermove",
    (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || o.reduced) return;
      px = (e.clientX / innerWidth) * 2 - 1;
      py = (e.clientY / innerHeight) * 2 - 1;
      const h = open(e) ? (hitAt(e.clientX, e.clientY)?.id ?? null) : null;
      if (h !== hot) {
        hot = h;
        document.body.style.cursor = h ? "pointer" : "";
      }
    },
    { passive: true },
  );
  const cover = new MutationObserver(() => {
    if ("covered" in document.documentElement.dataset) return stop();
    settle();
    start();
  });
  cover.observe(document.documentElement, { attributes: true, attributeFilter: ["data-covered"] });
  listen(document, "visibilitychange", () => {
    if (document.hidden) return stop();
    // also behind a wall, where nothing is drawn
    sound.hush(false);
    start();
  });
  listen(o.canvas, "webglcontextlost", (e: Event) => {
    e.preventDefault();
    stop();
    gen++;
    road = null;
    gone = setTimeout(() => !dead && emit("lost", { reason: "context" }), 6000);
  });
  listen(o.canvas, "webglcontextrestored", () => {
    clearTimeout(gone);
    actors = null;
    if (level > 0) level--;
    // it may well have been the memory
    most = 0;
    tog = -99;
    born = -1;
    emit("back");
    run();
  });
  const run = () => {
    const job = boot(),
      my = gen;
    job.catch((e) => {
      // an earlier start that fails late says nothing about this one
      if (dead || my !== gen) return;
      stop();
      emit("lost", { reason: String(e?.message ?? e) });
    });
  };
  queueMicrotask(run);
  const api: World = {
    setPath(p) {
      const cut = p !== target;
      target = clamp(p, 0, STOPS.length - 1);
      if (cut && o.portrait) settle();
      if (!running && road && !dead) {
        /* asleep: jump, so waking up is not a flight */ pos = target;
      }
    },
    setAmbient(a) {
      if (a.sound !== undefined) sound.set(a.sound);
      if (a.power !== undefined && a.power !== power) {
        power = a.power;
        tog = t;
        togY = camY(pos);
        sound.play("breaker");
        if (!power && !o.reduced) flash = 0.45;
        if (o.reduced) tog = t - 20;
      }
    },
    ask(s) {
      if (!s && !scores) return;
      scores = s;
      askT = t;
      if (!s) return;
      const lo = Math.min(...s),
        hi = Math.max(...s);
      ask.fill(0);
      s.map((v, i) => [v, i])
        .sort((a, b) => b[0] - a[0])
        .forEach(([v, i], n) => {
          askTo[i] = clamp((v - lo) / (hi - lo || 1)) ** 2.4;
          askAt[i] = n * 0.045;
        });
    },
    resize,
    on(type, fn) {
      (subs[type] ??= new Set()).add(fn);
      return () => {
        subs[type].delete(fn);
      };
    },
    dispose() {
      dead = true;
      gen++;
      stop();
      cover.disconnect();
      document.body.style.cursor = "";
      off.forEach((f) => f());
      sound.dispose();
      clearTimeout(gone);
      // the simulations outlive this street
      chunks.forEach((c) => c.hush?.());
      if (G?.gl && !G.gl.isContextLost()) {
        [...chunks].forEach(freeChunk);
        G.freeTargets();
        G.gl.getExtension("WEBGL_lose_context")?.loseContext();
      }
    },
  };
  // For the tools in scripts/world: ?dbg, while developing or in a build made with NEXT_PUBLIC_DBG=1.
  if ((process.env.NODE_ENV !== "production" || process.env.NEXT_PUBLIC_DBG) && /[?&]dbg/.test(location.search))
    Object.assign(window, {
      world: Object.assign(api, {
        dbg: {
          get G() {
            return G;
          },
          get pos() {
            return pos;
          },
          get chunks() {
            return chunks;
          },
          get cards() {
            return cards;
          },
          get actors() {
            return actors;
          },
          frame,
          step,
          stand: (p: V3 | null, a: V3, f = 0.6, s: [number, number] = [0, 0]) => {
            eyeAt = p && { p, a, f, s };
          },
          /** the evening before the name comes on: for the stills */
          unlit: () => {
            strike = 1e9;
          },
          used: () => ({
            boxes: boxes.n,
            tubes: tubes.n,
            ropes: live.n,
            wires: wires.n,
            sprites: sprites.n,
            chunks: chunks.length,
          }),
          gate: GATE,
          stopAt: (i: number) => stopAt(i).s,
          halt: () => stop(),
          go: () => start(),
          lose: () => {
            const x = G.gl.getExtension("WEBGL_lose_context")!;
            x.loseContext();
            return () => x.restoreContext();
          },
          get level() {
            return level;
          },
          sharp,
          vp: () => lastF!.vp,
        },
      }),
    });
  return api;
}

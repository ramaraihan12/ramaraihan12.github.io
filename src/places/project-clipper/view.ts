import type { Ctx, Hit, PlaceView, ViewModule } from "@/world/view";
import { clamp, ease, mix, V, type V3 } from "@/world/math";
import { euler, mul3 } from "@/world/rig";
import type { Clip, State } from "./sim";
/**
 * What you see is the sim's state and nothing else:
 *   a long video = one strip of film, wide frames, running off its reel along the front
 *   transcribing = a light goes down the strip, the horn listens, paper with words comes out of the machine
 *   a highlight = one frame that drops out of the strip and leaves a hole. On the bench two blades close in round the face,
 *   the sides fall away, the words are burned in along the foot, and it goes up into a tall window of the roof
 */
type Pen = CanvasRenderingContext2D;
const NIL: V3[] = [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
  ],
  /** how much of the film hangs ready before anybody asks for clips */
  THREAD = 0.62,
  N = 11,
  FW = 0.5,
  FH = 0.28,
  INK: V3 = [0.035, 0.03, 0.045],
  RED: V3 = [0.75, 0.05, 0.03],
  CREAM: V3 = [0.95, 0.88, 0.66],
  /** what the three rooms look like from afar, for the light they throw */
  ROOM: V3[] = [
    [0.72, 0.13, 0.04],
    [0.1, 0.45, 0.42],
    [0.85, 0.5, 0.06],
  ],
  PW = 480,
  PH = 270;
const SKINS = ["#b0713f", "#dca274", "#8f5836"];
function head(x: Pen, w: number, h: number, jaw: number) {
  x.beginPath();
  x.moveTo(-w, -14);
  x.bezierCurveTo(-w, -h * 1.12, w, -h * 1.12, w, -14);
  x.bezierCurveTo(w, 32, jaw, h, 0, h);
  x.bezierCurveTo(-jaw, h, -w, 32, -w, -14);
}
/** three people, painted: the head is about 100 wide and 140 high, its middle at 0,0 */
function person(x: Pen, k: number, open: boolean) {
  const blob = (cx: number, cy: number, rx: number, ry: number, col: string, a = 0) => {
      x.fillStyle = col;
      x.beginPath();
      x.ellipse(cx, cy, rx, ry, a, 0, 7);
      x.fill();
    },
    line = (w: number, col: string, ...p: number[]) => {
      x.lineWidth = w;
      x.strokeStyle = col;
      x.beginPath();
      x.moveTo(p[0], p[1]);
      for (let i = 2; i < p.length; i += 4) x.quadraticCurveTo(p[i], p[i + 1], p[i + 2], p[i + 3]);
      x.stroke();
    },
    skin = SKINS[k],
    hair = ["#b9b4aa", "#2a1712", "#17100f"][k],
    coat = ["#22406e", "#f0d9a8", "#2f7a55"][k];
  x.lineCap = x.lineJoin = "round";
  // ---- what is behind the head
  if (k === 1) {
    x.fillStyle = hair;
    x.beginPath();
    x.moveTo(-6, -92);
    x.bezierCurveTo(-78, -94, -74, -10, -76, 40);
    x.bezierCurveTo(-78, 90, -66, 118, -40, 122);
    x.lineTo(48, 122);
    x.bezierCurveTo(74, 112, 78, 80, 74, 36);
    x.bezierCurveTo(72, -20, 72, -94, -6, -92);
    x.fill();
  }
  if (k === 2)
    for (let i = 0; i < 15; i++) {
      const a = 2.75 + (i / 14) * 3.92;
      blob(Math.cos(a) * 52, -34 + Math.sin(a) * 42, 23, 23, i % 3 ? hair : "#2b1d18");
    }
  // ---- neck and shoulders
  x.fillStyle = skin;
  x.fillRect(-23, 36, 46, 70);
  x.fillStyle = "rgba(60,14,10,.42)";
  x.beginPath();
  x.ellipse(3, 58, 34, 30, 0, 0, 7);
  x.save();
  x.clip();
  x.fillRect(-23, 36, 46, 70);
  x.restore();
  x.fillStyle = coat;
  x.beginPath();
  x.moveTo(-24, 80);
  x.bezierCurveTo(-60, 92, -98, 98, -108, 190);
  x.lineTo(108, 190);
  x.bezierCurveTo(98, 98, 60, 92, 24, 80);
  x.quadraticCurveTo(0, k === 1 ? 128 : 104, -24, 80);
  x.fill();
  x.save();
  x.clip();
  if (k === 0) {
    for (let r = 0; r < 6; r++)
      for (let q = -5; q < 6; q++) {
        const cx = q * 22 + (r % 2) * 11,
          cy = 92 + r * 17;
        blob(cx, cy, 6, 3, "#d9a04a", 0.7);
        blob(cx, cy, 6, 3, "#d9a04a", -0.7);
      }
    x.fillStyle = "#17305a";
    for (const s of [-1, 1]) {
      x.beginPath();
      x.moveTo(s * 24, 76);
      x.lineTo(s * 2, 106);
      x.lineTo(s * 26, 122);
      x.lineTo(s * 42, 88);
      x.fill();
    }
  }
  if (k === 2) {
    line(9, "#f2e6c8", -27, 82, 0, 112, 27, 82);
    line(4, "#1f5a3e", -60, 104, -52, 140, -56, 180);
  }
  x.fillStyle = "rgba(20,8,30,.24)";
  x.beginPath();
  x.moveTo(30, 70);
  x.quadraticCurveTo(46, 130, 34, 190);
  x.lineTo(120, 190);
  x.lineTo(120, 70);
  x.fill();
  x.restore();
  // ---- ears, then the head with the light from the left
  const [w, h, jaw] = [
    [51, 70, 40],
    [47, 68, 27],
    [49, 69, 35],
  ][k];
  if (k !== 1) for (const s of [-1, 1]) blob(s * (w + 1), 4, 9, 15, s < 0 ? skin : "#5d3320", s * 0.15);
  head(x, w, h, jaw);
  x.fillStyle = skin;
  x.fill();
  x.save();
  x.clip();
  const g = x.createRadialGradient(-20, -18, 6, -12, 0, 78);
  g.addColorStop(0, "rgba(255,226,176,.5)");
  g.addColorStop(0.55, "rgba(255,190,130,.08)");
  g.addColorStop(1, "rgba(80,16,20,.42)");
  x.fillStyle = g;
  x.fillRect(-80, -100, 160, 200);
  x.fillStyle = "rgba(74,18,22,.24)";
  x.beginPath();
  x.moveTo(16, -80);
  x.bezierCurveTo(34, -30, 22, 0, 32, 20);
  x.quadraticCurveTo(26, 46, 4, 72);
  x.lineTo(80, 72);
  x.lineTo(80, -80);
  x.fill();
  for (const s of [-1, 1]) blob(s * 27, 21, 14, 9, "rgba(214,70,50,.22)");
  x.restore();
  // ---- eyes, brows, nose
  for (const s of [-1, 1]) {
    const ex = s * 20;
    blob(ex, -4, 10.5, 6, "#fbeedd");
    blob(ex + 1, -4, 5.6, 6.2, "#22110d");
    blob(ex - 1, -6, 1.7, 1.7, "#fff");
    line(k === 1 ? 4.4 : 3.2, "#2a120e", ex - 11, -5, ex, -14, ex + 11, -5);
    line(k === 0 ? 6 : k === 1 ? 4 : 6.5, k === 0 ? "#8d877d" : "#23130f", ex - s * 9, -20, ex + s * 3, -28, ex + s * 14, -20);
  }
  line(3.2, "rgba(92,30,20,.62)", 4, -2, 10, 14, 9, 19, 4, 25, -5, 22);
  // ---- the mouth
  if (open) {
    x.fillStyle = "#4a0f10";
    x.beginPath();
    x.moveTo(-17, 36);
    x.quadraticCurveTo(0, 33, 17, 36);
    x.quadraticCurveTo(12, 57, 0, 57);
    x.quadraticCurveTo(-12, 57, -17, 36);
    x.fill();
    x.fillStyle = "#fff2e0";
    x.fillRect(-12, 36, 24, 5);
    line(3.5, k === 1 ? "#c23b3a" : "#8a3b2c", -17, 36, 0, 32, 17, 36);
    line(4, k === 1 ? "#c23b3a" : "#8a3b2c", -11, 54, 0, 60, 11, 54);
  } else {
    line(4.2, k === 1 ? "#b22f31" : "#6d2a20", -18, 37, 0, 50, 18, 37);
    line(4, k === 1 ? "#d8605a" : "rgba(190,90,70,.7)", -9, 48, 0, 53, 9, 48);
  }
  // ---- what makes each of them who they are
  if (k === 0) {
    x.fillStyle = hair;
    x.beginPath();
    x.moveTo(-53, 2);
    x.bezierCurveTo(-68, -62, -34, -92, 6, -88);
    x.bezierCurveTo(52, -88, 66, -48, 53, 2);
    x.bezierCurveTo(50, -22, 46, -36, 36, -46);
    x.bezierCurveTo(12, -40, -20, -48, -30, -56);
    x.bezierCurveTo(-42, -40, -48, -24, -53, 2);
    x.fill();
    for (let i = 0; i < 5; i++)
      line(3, i % 2 ? "#e4dfd4" : "#8f8a80", -34 + i * 8, -62, -4 + i * 9, -84 + i * 2, 30 + i * 4, -62 + i * 5);
    line(9, "#cfcac0", -19, 34, -10, 27, 0, 30, 10, 27, 19, 34);
    x.lineWidth = 4;
    x.strokeStyle = "#2b1a16";
    for (const s of [-1, 1]) {
      x.beginPath();
      x.arc(s * 21, -3, 16.5, 0, 7);
      x.stroke();
    }
    line(4, "#2b1a16", -5, -5, 0, -9, 5, -5);
  } else if (k === 1) {
    x.fillStyle = hair;
    x.beginPath();
    x.moveTo(-14, -72);
    x.bezierCurveTo(-24, -44, -48, -36, -47, 14);
    x.bezierCurveTo(-62, 10, -72, -90, -8, -92);
    x.bezierCurveTo(66, -94, 66, -10, 49, 16);
    x.bezierCurveTo(50, -34, 14, -40, -14, -72);
    x.fill();
    line(4, "#6a3524", -14, -76, -52, -70, -58, -14);
    line(4, "#6a3524", 0, -80, 44, -74, 55, -20);
    line(3, "#5a2c1f", -66, 30, -70, 70, -56, 108);
    for (const s of [-1, 1]) {
      blob(s * 49, 30, 6.5, 6.5, "#ffc83d");
      blob(s * 49, 43, 4.5, 6, "#e2472f");
    }
  } else {
    for (let i = 0; i < 9; i++) blob(-42 + i * 10.5, -56 - 9 * Math.sin((i / 8) * 3.14), 13, 12, i % 2 ? hair : "#33231c");
    for (let i = 0; i < 6; i++)
      line(3, "#4a352a", -40 + i * 15, -66 - (i % 2) * 14, -34 + i * 15, -78 - (i % 2) * 14, -26 + i * 15, -68 - (i % 2) * 14);
    line(9, "#d8402c", -57, -6, -76, -112, 0, -112, 76, -112, 57, -6);
    for (const s of [-1, 1]) {
      blob(s * 57, 6, 12, 21, "#d8402c");
      blob(s * 61, 4, 6, 14, s < 0 ? "#f58a62" : "#a02a1e");
    }
  }
}
function scene(x: Pen, k: number, W: number, H: number) {
  const [a, b, c] = [
    ["#d9643a", "#b8472a", "#f0a05e"],
    ["#58b3ae", "#3a8f92", "#a7dccb"],
    ["#efbb45", "#d99a2c", "#fbe08c"],
  ][k];
  const g = x.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, c);
  g.addColorStop(0.45, a);
  g.addColorStop(1, b);
  x.fillStyle = g;
  x.fillRect(0, 0, W, H);
  // a soft window or a lamp in the room behind
  x.fillStyle = "rgba(255,244,214,.28)";
  for (let i = 0; i < 2; i++) x.fillRect(W * (0.07 + i * 0.1), H * 0.12, W * 0.085, H * 0.42);
  x.fillStyle = "rgba(60,14,20,.16)";
  x.fillRect(0, H * 0.78, W, H * 0.22);
  x.fillRect(W * 0.78, H * 0.3, W * 0.17, H * 0.03);
  for (let i = 0; i < 5; i++)
    x.fillRect(W * (0.79 + i * 0.03), H * (0.16 + (i % 3) * 0.02), W * 0.022, H * (0.14 - (i % 3) * 0.02));
}
export const view: ViewModule = {
  stop: {
    eye: [-2.75, 70.2, 1.35],
    at: [4.4, 70.7, 2.38],
    w: 7.3,
    h: 5.5,
    phone: { eye: [-2.95, 70.3, 1.4], at: [4.4, 70.62, 2.5], w: 7.1, h: 5.3 },
  },
  tint: { A: [1.45, 1.25, 0.95], B: [3.4, 2.3, 1.15] },
  create(c: Ctx): PlaceView {
    const a = c.anchors,
      S = c.boxes,
      st = () => c.sim()?.state as State | undefined,
      path = a.path as V3[],
      stands = a.stands as V3[],
      wins = a.wins as V3[],
      paper = a.paper as V3,
      horn = a.horn as V3,
      bench = a.bench as V3,
      hub = a.reel as V3,
      reel = c.part("reel"),
      cutter = c.person("cutter"),
      floorX = 4.7 + 0.92, // up against the bench
      lens = [0];
    for (let i = 1; i < path.length; i++) lens.push(lens[i - 1] + V.len(V.sub(path[i], path[i - 1])));
    const LEN = lens[lens.length - 1],
      M = (reel.meta?.M ?? [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]) as number[],
      base = [M[0], M[1], M[2], M[4], M[5], M[6], M[8], M[9], M[10]] as Parameters<typeof mul3>[0];
    /** where the film is at s metres from the reel, and how it leans there */
    const on = (s: number): { p: V3; an: number } => {
      const q = clamp(s, 0, LEN - 0.001);
      let i = 1;
      while (lens[i] < q) i++;
      const d = V.sub(path[i], path[i - 1]);
      return {
        p: V.mix(path[i - 1], path[i], (q - lens[i - 1]) / (lens[i] - lens[i - 1])),
        an: Math.atan2(d[2], d[1]) - Math.PI,
      };
    };
    // ---- the pictures are painted, not built: one long strip, and the three highlights large, mouth shut and mouth open
    const pitch = LEN / N,
      BAND = FH * 1.27,
      half = 9 / 16 / (16 / 9) / 2,
      who = (i: number) => (Math.min(2, Math.floor(i / 4)) + art) % 3,
      clipX = (q: Clip) => clamp(q.face, half, 1 - half),
      shots = Array.from({ length: 3 }, () => c.board(NIL, 0.9)),
      canvas = (w: number, h: number) => {
        const cv = document.createElement("canvas");
        cv.width = w;
        cv.height = h;
        return cv.getContext("2d")!;
      },
      pen = canvas(2024, Math.round((2024 / LEN) * BAND)),
      wide = canvas(PW, PH),
      tall = canvas(Math.round(PW * half * 2), PH),
      // the film is one mesh of its own: up to 7 pieces, each a window on the long painting that slides as it runs
      gl = c.g.gl,
      PIECES = 7,
      data = new Float32Array(PIECES * 30),
      strip = {
        n: 0,
        glow: 0,
        t: null as WebGLTexture | null,
        b: c.g.vbo(data, gl.DYNAMIC_DRAW),
        vao: null as WebGLVertexArrayObject | null,
      };
    // for each highlight: the whole frame, and what the crop leaves of it, mouth shut and mouth open
    let cuts: WebGLTexture[][] = [];
    strip.vao = c.g.vao(() => {
      gl.bindBuffer(gl.ARRAY_BUFFER, strip.b);
      c.g.at(0, 3, null, false, 0, 20, 0);
      c.g.at(1, 2, null, false, 0, 20, 12);
    });
    const send = (x: Pen) => c.g.tex(x.canvas, { an: 8 });
    const drop = (t: WebGLTexture | null) => t && gl.deleteTexture(t);
    const shoot = (x: Pen, k: number, face: number, open: boolean) => {
      x.save();
      x.beginPath();
      x.rect(0, 0, PW, PH);
      x.clip();
      scene(x, k, PW, PH);
      x.translate(face * PW, 124);
      x.scale(0.96, 0.96);
      person(x, k, open);
      x.restore();
    };
    const paintFilm = (clips: Clip[]) => {
      const W = pen.canvas.width / N,
        H = pen.canvas.height,
        w = (W * FW) / pitch,
        h = (H * FH) / BAND;
      pen.fillStyle = "#171114";
      pen.fillRect(0, 0, W * N, H);
      for (let i = 0; i < N; i++) {
        const r = Math.sin(art * 12.9 + i * 78.2) * 43758.5,
          q = clips.find((x) => idx(x) === i);
        pen.fillStyle = "#f3e6bd";
        for (let j = 0; j < 7; j++)
          for (const y of [0.028, 0.922]) pen.fillRect(W * (i + (j + 0.28) / 7), H * y, W * 0.066, H * 0.05);
        pen.save();
        pen.translate(W * i + (W - w) / 2, (H - h) / 2);
        pen.scale(w / PW, h / PH);
        shoot(pen, who(i), q ? q.face : 0.3 + (r - Math.floor(r)) * 0.4, i % 2 > 0);
        pen.restore();
      }
      drop(strip.t);
      strip.t = send(pen);
    };
    const paintClips = (clips: Clip[]) => {
      cuts.flat().forEach(drop);
      cuts = clips.slice(0, 3).map((q) => {
        const k = who(idx(q));
        shoot(wide, k, q.face, false);
        return [
          send(wide),
          ...[false, true].map((open) => {
            tall.save();
            tall.scale(tall.canvas.width / (PW * half * 2), 1);
            tall.translate((half - clipX(q)) * PW, 0);
            shoot(tall, k, q.face, open);
            tall.restore();
            return send(tall);
          }),
        ];
      });
    };
    // which way is up for the film on each leg of its way
    const upOn = path.slice(1).map((q, i): V3 => {
      const d = V.norm(V.sub(q, path[i]));
      return [0, d[2], -d[1]];
    });
    /** the strip as far as it has run, without the frames that were cut from it */
    const runFilm = (holes: number[], e: number) => {
      const off = (1 - film) * LEN,
        ends = [...holes].sort((x, y) => x - y);
      let n = 0;
      for (let i = 1; i < path.length; i++) {
        let from = lens[i - 1];
        const stop = Math.min(lens[i], film * LEN),
          bit = (s0: number, s1: number) => {
            if (s1 - s0 < 0.004 || n >= PIECES) return;
            const end = (q: number): V3 => {
                const p = V.mix(path[i - 1], path[i], (q - lens[i - 1]) / (lens[i] - lens[i - 1]));
                return [p[0] + (i % 2) * 0.003, p[1], p[2]];
              },
              up = V.mul(upOn[i - 1], BAND / 2),
              p0 = end(s0),
              p1 = end(s1);
            const q = [V.sub(p0, up), V.sub(p1, up), V.add(p1, up), V.add(p0, up)],
              u0 = (s0 + off) / LEN,
              u1 = (s1 + off) / LEN,
              T = [
                [u0, 1],
                [u1, 1],
                [u1, 0],
                [u0, 0],
              ];
            [0, 1, 2, 0, 2, 3].forEach((k, j) => data.set([...q[k], ...T[k]], n * 30 + j * 5));
            n++;
          };
        for (const q of ends) {
          const h0 = q * pitch - off,
            h1 = h0 + pitch;
          if (h1 <= from || h0 >= stop) continue;
          bit(from, h0);
          from = h1;
        }
        bit(from, stop);
        // where it bends over a roller there is only dark film
        if (i > 1 && film * LEN > lens[i - 1] && !ends.some((q) => Math.abs((q + 0.5) * pitch - off - lens[i - 1]) < pitch / 2)) {
          const m = V.norm(V.add(upOn[i - 2], upOn[i - 1]));
          S.put([0.004, 0, 0], [0, -m[2] * 0.13, m[1] * 0.13], V.mul(m, BAND * 1.04), V.add(path[i - 1], [0.008, 0, 0]), INK);
        }
      }
      strip.n = n;
      strip.glow = e;
      gl.bindBuffer(gl.ARRAY_BUFFER, strip.b);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, n * 30);
    };
    /** one highlight: `x0..x1` is the part of the wide frame that is left, 0 to 1 */
    const frame = (k: number, p: V3, w: number, h: number, an: number, e: number, x0 = 0, x1 = 1, open = false) => {
      const cs = Math.cos(an),
        sn = Math.sin(an),
        mid = (x0 + x1) / 2,
        // to the left of the picture is +y
        at = (x: number, z: number): V3 => {
          const u = -(x - mid) * w,
            v = z * h;
          return [p[0], p[1] + u * cs - v * sn, p[2] + u * sn + v * cs];
        },
        b = shots[k];
      b.move([at(x0, -0.5), at(x1, -0.5), at(x1, 0.5), at(x0, 0.5)]);
      b.t = cuts[k]?.[x1 - x0 < 1 ? (open ? 2 : 1) : 0] ?? null;
      b.self = e;
    };
    let film = 1,
      vid = -1,
      drawn = "",
      art = 1,
      base0 = THREAD,
      turn = 0,
      B = 0,
      step = "",
      now = 0,
      glow = 0;
    const sheets: { k: number; t: number; p: V3; w: number; h: number; col: V3; v: number }[] = [],
      put = new Set<number>(),
      cut = new Set<number>();
    const idx = (q: Clip) => clamp(Math.round(((q.start + q.end) / 2) * N - 0.5), 1, N - 2);
    // she stands beside a frame, never behind it, and holds the rod it sits on
    const tend = (k: number) => {
      const q = stands[k];
      cutter.do([
        { to: V.add(q, [0.02, -0.03, -0.25]), side: "R", pace: 1.5, hold: 0.7, look: q, go: [floorX, q[1] - 0.42, 0] },
        { to: null, side: "R", go: null },
      ]);
    };
    let lit = false,
      asked = false;
    cutter.habits([
      // puts the scissors straight, thinks with a hand at her chin, looks along the film
      () => [
        { to: bench, side: "R", hold: 0.4, look: bench },
        { to: V.add(bench, [0.02, -0.1, 0]), side: "R", hold: 0.3 },
        { to: null, side: "R" },
      ],
      () => [
        { to: () => V.add(cutter.mouth(), [0, -0.03, -0.09]), side: "L", hold: 1.1 },
        { to: null, side: "L" },
      ],
      () => [{ to: null, look: on(LEN * 0.4).p, hold: 1.2 }],
    ]);
    return {
      step(dt, t) {
        now = t;
        const s = st(),
          pw = c.power();
        // after a cut it stays dark until she has the pressure lamp going
        if (pw.on) lit = asked = false;
        else {
          if (!asked) {
            asked = true;
            if (pw.since < 3) {
              const v = V.add(a.lampB, [0.02, -0.08, -0.11]);
              cutter.do([
                { to: v, side: "R", hold: 0.4, pace: 1.5, look: a.lampB, go: [floorX, v[1] - 0.36, 0], then: () => (lit = true) },
                { to: null, side: "R", go: null },
              ]);
            }
          }
          if (pw.since > 3 || c.reduced) lit = true;
        }
        B += ((lit ? 1 : 0) - B) * Math.min(1, dt * 3);
        glow += ((pw.on ? 1 : 0.13) - glow) * Math.min(1, dt * 7);
        if (!s) return;
        if (s.video.id !== vid) {
          // the film that hung there ready is the one that runs; the next one comes off the reel from the start
          base0 = step === "" || step === "idle" ? THREAD : 0;
          if (vid < 0 || !base0) art = s.video.id;
          vid = s.video.id;
          cut.clear();
          put.clear();
          if (s.step === "transcribing") {
            c.sound.play("till");
            cutter.do([{ to: null, look: hub, hold: 0.7 }, { to: null }]);
          }
        }
        const now3 = `${vid}:${s.clips.map((q) => q.id)}`;
        if (now3 !== drawn) {
          drawn = now3;
          paintFilm(s.clips);
          if (s.clips.length) paintClips(s.clips);
        }
        shots.forEach((b) => (b.t = null));
        // ---- the strip runs off the reel
        const out = s.step === "idle" ? THREAD : s.video.at === "table" ? mix(base0, 1, ease(s.video.p)) : base0;
        const was = film;
        film = c.reduced && s.video.at === "table" ? 1 : out;
        turn += clamp((film - was) * LEN, -0.4, 0.4) / 0.43;
        if (s.step === "transcribing" && !c.reduced) turn += dt * 0.25;
        reel.set(mul3(base, euler(0, 0, -turn)), hub);
        const gone = new Map(s.clips.map((q) => [idx(q), q])),
          read = s.transcript.p,
          reading = s.step === "transcribing" && read > 0 && read < 1;
        const holes: number[] = [];
        for (let i = 0; i < N; i++) {
          const at = (i + 0.5) * pitch - (1 - film) * LEN;
          if (at < 0.02) continue;
          const q = gone.get(i);
          if (!q) continue;
          const { p, an } = on(at),
            [cs, sn] = [Math.cos(an), Math.sin(an)];
          if (q.at !== "film" || q.p < 1) {
            // the hole it left: only the edges of the film are still there
            holes.push(i);
            for (const z of [-0.56, 0.56])
              S.put(
                [0.008, 0, 0],
                [0, pitch * cs, pitch * sn],
                [0, 0, 0.14 * FH],
                [p[0], p[1] - z * FH * sn, p[2] + z * FH * cs],
                INK,
              );
          } else {
            // picked: a bright edge round it before it drops
            for (const z of [-0.5, 0.5])
              S.put(
                [0.02, 0, 0],
                [0, FW * cs, FW * sn],
                [0, 0, 0.016],
                [p[0], p[1] - z * FH * sn, p[2] + z * FH * cs],
                CREAM,
                1.6 * glow,
              );
            for (const x of [-0.5, 0.5]) S.box([p[0], p[1] + x * FW, p[2]], [0.02, 0.016, FH], CREAM, 1.6 * glow);
          }
        }
        runFilm(holes, 1.05 * glow + 0.3 * B);
        // the light that reads it, and the horn that listens
        if (reading) {
          const { p } = on(read * LEN);
          S.box([p[0] - 0.03, p[1], p[2]], [0.02, 0.035, FH * 1.5], [1, 0.95, 0.75], 3);
          c.sprites.put([p[0] - 0.06, p[1], p[2]], 0.42, [1, 0.85, 0.5], 0.9);
          if (!c.reduced)
            for (let i = 0; i < 4; i++) {
              const f = (t * 1.6 + i / 4) % 1;
              c.sprites.put(
                [horn[0] - f * 0.3, horn[1] + f * 0.45 + Math.sin(t * 9 + i) * 0.03, horn[2] + 0.1 + f * 0.35],
                0.05 + f * 0.06,
                [1, 0.85, 0.5],
                0.7 * (1 - f),
              );
            }
        }
        // ---- the words, on paper
        const lines = Math.round(read * 14),
          long = read * 0.78;
        if (long > 0.01) {
          const lift = 0.05;
          S.box([paper[0] - lift / 2, paper[1], paper[2]], [lift, 0.4, 0.006], CREAM, 0.12);
          S.box([paper[0] - lift, paper[1], paper[2] - long / 2], [0.005, 0.4, long], CREAM, 0.16 + 0.12 * glow);
          for (let i = 0; i < lines; i++) {
            const z = paper[2] - long + 0.03 + i * 0.054,
              w = 0.2 + 0.13 * Math.abs(Math.sin(i * 2.3 + vid)),
              mark = s.clips.some((_, k) => i === 3 + k * 4);
            if (mark) S.box([paper[0] - lift - 0.004, paper[1], z], [0.004, 0.36, 0.044], [1, 0.72, 0.12], 0.7 * glow);
            S.box([paper[0] - lift - 0.007, paper[1] + (0.33 - w) / 2, z], [0.004, w, 0.016], INK);
          }
        }
        // ---- the three pieces
        s.clips.forEach((q, k) => {
          const i = idx(q),
            room = ROOM[who(i)],
            from = on((i + 0.5) * pitch).p,
            stand = stands[k],
            win = wins[k];
          if (q.at === "film") return;
          if (!cut.has(q.id)) {
            cut.add(q.id);
            c.sound.play("cut");
            // one job at a time: the frame nearest to her now, the last one when the words go on
            if (k === 1) tend(1);
          }
          const wide = 0.62,
            tall = 0.35;
          if (q.at === "bench") {
            const e = c.reduced ? 1 : ease(q.p),
              p = V.mix(from, stand, e);
            p[0] -= 0.22 * 4 * e * (1 - e);
            const an = c.reduced ? 0 : Math.sin(e * Math.PI) * 0.35 * (k % 2 ? 1 : -1),
              w = mix(FW, wide, e),
              h = mix(FH, tall, e);
            // the crop: blades close in on the face, then the sides drop
            const f = clipX(q),
              cr = q.crop.p,
              shut = ease(clamp(cr / 0.55)),
              fall = clamp((cr - 0.55) / 0.45),
              x0 = f - half,
              x1 = f + half,
              e2 = (0.95 + 0.2 * shut) * glow + 0.3 * B;
            if (fall <= 0) {
              frame(k, p, w, h, an, e2);
              if (cr > 0)
                for (const [edge, to] of [
                  [-0.06, x0],
                  [1.06, x1],
                ]) {
                  const x = mix(edge, to, shut);
                  S.box([p[0] - 0.035, p[1] - (x - 0.5) * w, p[2]], [0.02, 0.014, h * 1.35], RED, 0.9);
                }
              return;
            }
            if (!put.has(q.id)) {
              put.add(q.id);
              if (!c.reduced)
                for (const [y0, y1, d] of [
                  [0, x0, 1],
                  [x1, 1, -1],
                ])
                  if (y1 - y0 > 0.02)
                    sheets.push({
                      k: 0,
                      t: 0,
                      p: [p[0] - 0.02, p[1] - ((y0 + y1) / 2 - 0.5) * w, p[2]],
                      w: (y1 - y0) * w,
                      h,
                      col: room,
                      v: d,
                    });
              c.sound.play("plug");
            }
            const g = c.reduced ? 1 : ease(fall),
              z = mix(1, 1.95, g),
              c0: V3 = [p[0] - 0.02 * g, p[1] - (f - 0.5) * w * (1 - g), p[2] + 0.02 * g];
            tallOne(k, c0, w * z, h * z, e2, x0, x1, q.subtitles.p, s.step === "subtitles" ? t : -1);
            return;
          }
          // up to its window
          const e = c.reduced ? 1 : ease(q.p),
            f = clipX(q),
            p = V.mix(stand, [win[0] - 0.03, win[1], win[2]], e);
          p[0] -= 0.75 * Math.sin(e * Math.PI);
          const z = mix(1.95, 0.86 / tall, e);
          tallOne(k, p, wide * z, tall * z, 1.1 * glow + 0.3 * B, f - half, f + half, 1, -1);
          if (e >= 1) c.sprites.put([win[0] - 0.12, win[1], win[2]], 0.75, V.mix(room, [1, 1, 1], 0.3), 0.09 * glow);
          else c.sprites.put(p, 0.5, room, 0.14);
          if (q.p >= 1 && cut.has(q.id) && !cut.has(-q.id)) {
            cut.add(-q.id);
            c.sound.play("arrive");
            cutter.glance(win, 1.4);
          }
        });
        function tallOne(k: number, p: V3, w: number, h: number, e: number, x0: number, x1: number, sub: number, hot: number) {
          frame(k, p, w, h, 0, e, x0, x1, !c.reduced && Math.sin(now * 9 + k * 2.1) * Math.sin(now * 2.3 + k) > 0.12);
          const W = (x1 - x0) * w;
          for (const y of [-1, 1]) S.box([p[0] - 0.004, p[1] + (y * W) / 2, p[2]], [0.02, 0.012, h + 0.012], CREAM, 0.25 * e);
          for (const y of [-1, 1]) S.box([p[0] - 0.004, p[1], p[2] + (y * h) / 2], [0.02, W + 0.012, 0.012], CREAM, 0.25 * e);
          // two lines of words, burned in from the left
          for (let r = 0; r < 2; r++) {
            const on = clamp(sub * 2 - r),
              full = W * (r ? 0.56 : 0.8);
            if (on <= 0) continue;
            const y = p[1] + full / 2,
              z = p[2] - h * (0.24 + r * 0.1);
            S.box([p[0] - 0.022, y - (full * on) / 2, z], [0.006, full * on + 0.02, h * 0.078], INK, 0);
            for (let q = 0; q < 4; q++) {
              const a0 = q / 4 + 0.02,
                a1 = Math.min(on, (q + 1) / 4 - 0.03);
              if (a1 > a0)
                S.box(
                  [p[0] - 0.028, y - full * ((a0 + a1) / 2), z],
                  [0.006, full * (a1 - a0), h * 0.034],
                  [1, 0.86, 0.2],
                  1.6 * Math.max(0.3, glow),
                );
            }
            if (hot >= 0 && on < 1) {
              c.sprites.put([p[0] - 0.06, y - full * on, z], 0.13, [1, 0.6, 0.2], 1.6);
              if (!c.reduced)
                for (let q = 0; q < 2; q++) {
                  const f = (hot * 2.3 + q * 0.5) % 1;
                  c.sprites.put(
                    [p[0] - 0.08 - f * 0.1, y - full * on + Math.sin(q * 5 + hot * 7) * 0.06, z + f * 0.12 - f * f * 0.3],
                    0.009,
                    [1, 0.7, 0.3],
                    4 * (1 - f),
                    2,
                  );
                }
            }
          }
        }
        // ---- the sides that fell off
        for (let i = sheets.length - 1; i >= 0; i--) {
          const x = sheets[i];
          x.t += dt;
          const z = x.p[2] - 4.6 * x.t * x.t;
          if (z < 0.98) {
            sheets.splice(i, 1);
            continue;
          }
          const r = x.v * x.t * 2.6;
          S.put(
            [0.006, 0, 0],
            [0, x.w * Math.cos(r), x.w * Math.sin(r)],
            [0, -x.h * Math.sin(r), x.h * Math.cos(r)],
            [x.p[0] - x.t * 0.25, x.p[1] + x.v * x.t * 0.3, z],
            V.mul(x.col, 0.6),
            0.35 * glow,
          );
        }
        if (s.step !== step) {
          step = s.step;
          if (step === "subtitles") tend(2);
        }
        if (B > 0.05) c.sprites.put(a.lampB, 0.4, [1, 0.8, 0.5], 0.9 * B);
      },
      light: (ch) => (ch === "B" ? B : c.power().on ? 1 : 0),
      lamps: () => [
        B > 0.5
          ? [V.add(a.lampB, [-0.2, 0, 0]), [1.4, 0.95, 0.5]]
          : [
              [4.9, 70.4, 2.5],
              [1.5, 1.35, 1.1],
            ],
        [
          [4.1, 70.6, 2.2],
          [0.9 * glow, 0.72 * glow, 0.5 * glow],
        ],
      ],
      hits: (): Hit[] => [
        { id: "cut", p: hub, r: 0.55 },
        { id: "cut", line: path },
      ],
      draw(d) {
        if (!strip.n || !strip.t) return;
        const p = d.use("sign");
        gl.uniform1i(p.u("tX"), 0);
        gl.uniform1i(p.u("tL"), 1);
        gl.uniform1f(p.u("uSelf"), strip.glow);
        c.g.bind(0, strip.t);
        gl.bindVertexArray(strip.vao);
        gl.drawArrays(gl.TRIANGLES, 0, strip.n * 6);
      },
      dispose() {
        for (const b of shots) {
          b.t = null;
          b.free();
        }
        cuts.flat().forEach(drop);
        drop(strip.t);
        gl.deleteBuffer(strip.b);
        gl.deleteVertexArray(strip.vao);
      },
    };
  },
};

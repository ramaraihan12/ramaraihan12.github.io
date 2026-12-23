import type { Ctx, Hit, PlaceView, ViewModule } from "@/world/view";
import { clamp, ease, mix, V, type V3 } from "@/world/math";
import { signFont } from "@/world/sign";
import type { Bubble, State } from "./sim";
/**
 * What you see is the sim's state and nothing else: a message lights up the telephone in the ring lamp, the carver's mallet comes down,
 * and it goes up on the rail as a wooden bubble with its own words. The newest hangs on the left and moves the others along.
 * Five fit. The sixth pushes the oldest off its string and into the basket.
 */
type Hung = { u: number; z: number; a: number; va: number; slot: number; tex: number; born: number };
const W = 1.34,
  H = 0.56,
  CUT = 0.1,
  WOOD: V3[] = [
    [0.3, 0.135, 0.04],
    [0.36, 0.17, 0.055],
    [0.25, 0.105, 0.032],
  ],
  FACE = ["#d39a56", "#dda866", "#c98d4a"],
  CHIP: V3 = [0.85, 0.58, 0.28],
  STRING: V3 = [0.62, 0.55, 0.4],
  INKS = ["#7a1d10", "#0f3f58", "#23491c", "#5a1f55", "#6a3205"];
export const view: ViewModule = {
  stop: {
    eye: [-2.75, 78.75, 1.35],
    at: [4.1, 79.02, 2.32],
    w: 7.35,
    h: 5.2,
    phone: { eye: [-2.95, 78.8, 1.4], at: [4.1, 79.0, 2.36], w: 7.2, h: 5.1 },
  },
  tint: { A: [1.5, 1.2, 0.8], B: [3.4, 1.95, 0.8] },
  create(c: Ctx): PlaceView {
    const a = c.anchors,
      S = c.boxes,
      gl = c.g.gl,
      st = () => c.sim()?.state as State | undefined,
      [r0, r1] = a.rail as [V3, V3],
      bench = a.bench as V3,
      phone = a.phone as V3,
      basket = a.basket as V3,
      X = r0[0],
      carver = c.person("carver"),
      hung = new Map<number, Hung>();
    // newest first, from the left of the picture (+y) to the right, high and low by turns
    const slots = [0.24, 0.395, 0.555, 0.71, 0.87].map((f, i) => ({ u: mix(r0[1], r1[1], f), z: i % 2 ? 1.6 : 2.2 }));
    // ---- the words. Six boards, one for each bubble that can be on its way
    const at0: V3[] = [
        [X, 0, 0],
        [X, 0.01, 0],
        [X, 0.01, 0.01],
        [X, 0, 0.01],
      ],
      boards = Array.from({ length: 7 }, () => ({ b: c.board(at0, 0.9), id: -1 })),
      cv = document.createElement("canvas");
    cv.width = 560;
    cv.height = 208;
    const lay = (i: number, q: V3[]) => boards[i].b.move(q);
    /** our own small pictures for the emotes: a wave, a thumb, a laugh */
    const emote = (x: CanvasRenderingContext2D, name: string, cx: number, cy: number) => {
      x.save();
      x.translate(cx, cy);
      x.fillStyle = "#ffd24a";
      x.strokeStyle = "#4a2408";
      x.lineWidth = 6;
      x.lineCap = x.lineJoin = "round";
      x.beginPath();
      x.arc(0, 0, 45, 0, 7);
      x.fill();
      x.stroke();
      x.beginPath();
      if (name === "LUL") {
        for (const s of [-1, 1]) {
          x.moveTo(s * 26, -16);
          x.lineTo(s * 12, -8);
          x.lineTo(s * 26, -2);
        }
        x.moveTo(-22, 10);
        x.quadraticCurveTo(0, 44, 22, 10);
        x.closePath();
      } else if (name === "SeemsGood") {
        x.moveTo(-20, 22);
        x.lineTo(-20, -2);
        x.lineTo(-6, -4);
        x.lineTo(2, -28);
        x.quadraticCurveTo(14, -26, 8, -6);
        x.lineTo(24, -4);
        x.lineTo(18, 22);
        x.closePath();
      } else {
        x.moveTo(-14, -14);
        x.lineTo(-14, -8);
        x.moveTo(12, -14);
        x.lineTo(12, -8);
        x.moveTo(-18, 10);
        x.quadraticCurveTo(0, 26, 18, 10);
        x.moveTo(34, -34);
        x.lineTo(46, -50);
        x.moveTo(44, -22);
        x.lineTo(60, -30);
      }
      x.stroke();
      x.restore();
    };
    const paint = (i: number, b: Bubble) => {
      const x = cv.getContext("2d")!,
        f = (w: number, z: number) => (x.font = `${w} ${z}px ${signFont()}`);
      x.fillStyle = FACE[b.id % 3];
      x.fillRect(0, 0, 560, 208);
      // the grain
      x.lineWidth = 2.5;
      for (let q = 0; q < 15; q++) {
        x.strokeStyle = `rgba(110,58,18,${0.1 + 0.13 * Math.abs(Math.sin(q * 3.7 + b.id))})`;
        x.beginPath();
        for (let k = 0; k <= 14; k++)
          x.lineTo(k * 40, q * 15 + 7 * Math.sin(k * 0.5 + b.id * 1.7 + q * 0.22) + 4 * Math.sin(k * 0.21 + q));
        x.stroke();
      }
      const room = b.emote ? 418 : 520,
        put = (s: string, y: number, col: string) => {
          x.fillStyle = "rgba(255,226,170,.75)";
          x.fillText(s, 22, y + 3, room);
          x.fillStyle = col;
          x.fillText(s, 20, y, room);
        };
      f(800, 48);
      put(b.user, 72, INKS[b.id % 5]);
      // measured once: every new size of a font is slow the first time
      f(900, 74);
      f(900, Math.floor(clamp((74 * room) / x.measureText(b.text).width, 46, 74)));
      put(b.text, 158, "#241003");
      if (b.emote) emote(x, b.emote, 494, 108);
      boards[i].b.paint(cv);
      boards[i].id = b.id;
    };
    const seg = (p: V3, q: V3, r: number, col: V3, e = 0) => {
      const d = V.sub(q, p),
        x = V.norm(V.cross(Math.abs(d[2]) > Math.hypot(d[0], d[1]) * 3 ? [1, 0, 0] : [0, 0, 1], d));
      S.put(V.mul(x, r), V.mul(V.norm(V.cross(d, x)), r), d, V.mix(p, q, 0.5), col, e);
    };
    /** a bubble with its middle at p, leaning by an, k of its size */
    const draw = (b: Bubble, h: Hung, p: V3, an: number, k: number, e: number) => {
      const cs = Math.cos(an),
        sn = Math.sin(an),
        col = WOOD[b.id % 3],
        w = W * k,
        hh = H * k,
        at = (u: number, z: number, out: number): V3 => [p[0] - out, p[1] + u * cs - z * sn, p[2] + u * sn + z * cs],
        put = (u: number, z: number, bw: number, bh: number, out: number, th: number, cl: V3, t = 0) => {
          const ca = Math.cos(an + t),
            sa = Math.sin(an + t);
          S.put([th, 0, 0], [0, bw * ca, bw * sa], [0, -bh * sa, bh * ca], at(u, z, out), cl, e);
        },
        r = CUT * k;
      // the board with its corners cut off, the tail, and a pale edge where the saw went
      const pale = V.mix(col, CHIP, 0.55);
      for (const [g, out, th, cl] of [
        [0, 0, 0.05, pale],
        [0.022 * k, 0.012, 0.05, col],
      ] as [number, number, number, V3][]) {
        put(0, 0, w - 2 * r, hh - 2 * g, out, th, cl);
        put(0, 0, w - 2 * g, hh - 2 * r, out, th, cl);
        for (const s of [-1, 1])
          for (const q of [-1, 1])
            put(s * (w / 2 - r), q * (hh / 2 - r), 1.414 * r - 1.6 * g, 1.414 * r - 1.6 * g, out, th, cl, 0.785);
        put(w * 0.27, -hh / 2 + 0.005, 0.19 * k - 1.5 * g, 0.19 * k - 1.5 * g, out - 0.002, th, cl, 0.62);
      }
      if (h.tex >= 0) {
        const x = w * 0.455,
          z = hh * 0.36,
          o = 0.0385;
        // +y is the left of the picture
        lay(h.tex, [at(x, -z, o), at(-x, -z, o), at(-x, z, o), at(x, z, o)]);
      }
    };
    let strike = 9,
      ding = 0,
      B = 0,
      glow = 1,
      lit = false,
      asked = false,
      chips: { p: V3; v: V3; t: number }[] = [],
      first = true;
    const block: V3 = [bench[0], bench[1], bench[2]],
      // out to his own side, so the mallet never comes up in front of his face
      up: V3 = V.add(block, [0.05, 0.27, 0.2]),
      down: V3 = V.add(block, [0.03, 0.03, 0.13]),
      hold: V3 = V.add(block, [0.02, -0.13, 0.08]);
    // where the mallet lies while his hand is at the lamp
    const spot: V3 = V.add(block, [-0.02, 0.3, 0.05]);
    let laid = false,
      rest = 0;
    const knock = (n: number, pace: number) => {
      if (asked && !lit) return;
      laid = false;
      carver.reach(hold, "L", 2.5);
      carver.do([
        ...Array.from({ length: n }, () => [
          { to: up, side: "R" as const, pace: pace, hold: 0.01, look: block },
          { to: down, side: "R" as const, pace: pace * 1.7, hold: 0.02, look: block, then: () => (strike = 0) },
        ]).flat(),
        { to: null, side: "R" as const, then: () => carver.reach(null, "L") },
      ]);
    };
    carver.habits([
      () => {
        knock(4, 1.3);
        return [];
      },
      // brushes the chips off
      () => [
        { to: V.add(block, [0, 0.16, 0.04]), side: "R", hold: 0.05, look: block },
        { to: V.add(block, [-0.02, -0.2, 0.04]), side: "R", hold: 0.05, pace: 1.6 },
        { to: V.add(block, [0, 0.16, 0.05]), side: "R", hold: 0.05, pace: 1.6 },
        { to: null, side: "R" },
      ],
      () => [{ to: null, side: "R", look: phone, hold: 1.6, then: () => carver.nod() }],
    ]);
    return {
      step(dt, t) {
        const s = st(),
          pw = c.power();
        // after a cut it stays dark until he has turned up the oil lamp
        if (pw.on) lit = asked = false;
        else {
          if (!asked) {
            asked = true;
            if (pw.since < 2.6)
              carver.do([
                { to: spot, side: "R", hold: 0.05, pace: 1.8, look: a.flame, then: () => (laid = true) },
                {
                  to: V.add(a.flame, [0.02, -0.07, -0.04]),
                  side: "R",
                  hold: 0.35,
                  pace: 1.2,
                  look: a.flame,
                  then: () => (lit = true),
                },
                { to: spot, side: "R", hold: 0.08, look: spot, then: () => (laid = false) },
                { to: null, side: "R" },
              ]);
          }
          if (pw.since > 2.6 || c.reduced) lit = true;
        }
        B += ((lit ? 1 : 0) - B) * Math.min(1, dt * 3);
        glow += ((pw.on ? 1 : 0) - glow) * Math.min(1, dt * 7);
        ding = Math.max(0, ding - dt);
        strike += dt;
        if (strike === dt) {
          c.sound.play("tube");
          if (!c.reduced)
            for (let i = 0; i < (c.small ? 4 : 8); i++) {
              const w = i * 2.4 + t;
              chips.push({
                p: V.add(block, [0, 0, 0.05]),
                v: [-0.7 - 0.5 * Math.sin(w * 3), Math.cos(w) * 0.9, 1.3 + 0.7 * Math.sin(w * 1.7)],
                t: 0,
              });
            }
        }
        // what's on the bench: the blank being cut, the mallet, the chisel
        S.box([block[0], block[1], block[2] - 0.012], [0.26, 0.5, 0.045], [0.55, 0.32, 0.12], 0.04, 0.12);
        rest += ((laid ? 1 : 0) - rest) * (c.reduced ? 1 : Math.min(1, dt * 14));
        const R = V.mix(carver.hand("R"), spot, rest),
          L = carver.hand("L");
        seg(V.add(R, [0.04, 0.02, -0.02]), V.add(R, [-0.1, -0.06, 0.05]), 0.028, [0.32, 0.16, 0.06]);
        S.box(V.add(R, [-0.13, -0.075, 0.065]), [0.1, 0.17, 0.1], [0.42, 0.2, 0.07], 0.02, 0.5);
        seg(V.add(L, [0, 0, 0.09]), V.add(L, [-0.02, 0.05, -0.05]), 0.026, [0.5, 0.06, 0.04]);
        seg(V.add(L, [-0.02, 0.05, -0.05]), V.add(L, [-0.035, 0.09, -0.12]), 0.016, [0.6, 0.62, 0.66]);
        chips = chips.filter((q) => {
          q.t += dt;
          q.v[2] -= 6 * dt;
          q.p = V.add(q.p, V.mul(q.v, dt));
          if (q.t > 0.8 || q.p[2] < 0.32) return false;
          S.box(q.p, [0.035, 0.022, 0.008], CHIP, 0.08, q.t * 14);
          return true;
        });
        // the telephone: chat scrolls by, and it flashes with each message
        c.sprites.put(
          [phone[0] - 0.05, phone[1], phone[2]],
          0.42 + ding * 0.3,
          [1, 0.93, 0.82],
          (0.22 + ding * 1.2) * Math.max(glow, 0.25),
        );
        if (!s) return;
        // ---- the bubbles
        const live = new Set(s.bubbles.map((b) => b.id)),
          onScreen = s.bubbles.filter((b) => b.at !== "gone");
        for (const [id, h] of hung)
          if (!live.has(id)) {
            hung.delete(id);
            if (h.tex >= 0) free(h.tex);
          }
        s.bubbles.forEach((b) => {
          const order = b.at === "gone" ? 4 : onScreen.length - 1 - onScreen.indexOf(b),
            slot = slots[Math.min(4, order)];
          let h = hung.get(b.id);
          if (!h) {
            const tex = boards.findIndex((q) => q.id < 0);
            hung.set(b.id, (h = { u: slot.u, z: slot.z, a: 0, va: 0, slot: order, tex, born: t }));
            if (tex >= 0) paint(tex, b);
            if (!first && b.p < 1) {
              ding = 0.7;
              knock(3, 3.4);
            }
          }
          if (h.tex >= 0) boards[h.tex].b.self = 0.22 + 0.6 * glow + 0.22 * B;
          const e = 0.03 + 0.07 * glow;
          if (b.at === "gone") {
            // off its string and into the basket
            const f = clamp(b.p),
              p: V3 = [mix(X, basket[0], f), mix(h.u, basket[1], ease(f)), h.z + 0.25 * f - (h.z + 0.25 - basket[2]) * f * f];
            draw(b, h, p, h.a - f * 1.5, 1 - 0.45 * f, e);
            if (f < 0.5)
              for (const q of [-1, 1])
                seg(
                  [X, slot.u + q * 0.42, r0[2]],
                  [X, slot.u + q * (0.42 + f * 0.3), mix(h.z + H / 2, r0[2] - 0.1, f * 2)],
                  0.009,
                  STRING,
                );
            return;
          }
          if (b.p < 1 && b.at === "screen") {
            // cut on the bench, then up to the rail on its strings
            const f = c.reduced ? 1 : ease(clamp((b.p - 0.3) / 0.7)),
              p: V3 = V.mix(V.add(block, [-0.05, 0, 0.12]), [X, slot.u, slot.z], f);
            p[0] -= 0.35 * Math.sin(f * Math.PI);
            h.u = slot.u;
            h.z = slot.z;
            h.a = 0;
            h.va = -1.1;
            h.slot = order;
            draw(b, h, p, 0.5 * (1 - f), mix(0.36, 1, f), e + 0.5 * (1 - f));
            if (f > 0.4)
              for (const q of [-1, 1])
                seg([X, slot.u + q * 0.42, r0[2]], [p[0], p[1] + q * 0.42 * f, p[2] + (H / 2) * f], 0.009, STRING);
            return;
          }
          if (order !== h.slot) {
            // shoved along, so it swings
            h.va += c.reduced ? 0 : 0.8;
            h.slot = order;
          }
          const k = c.reduced ? 1 : 1 - Math.exp(-dt * 6);
          h.u = mix(h.u, slot.u, k);
          h.z = mix(h.z, slot.z, k);
          if (!c.reduced) {
            const wind = Math.sin(t * 0.9 + h.u * 0.8) * 0.16 + Math.sin(t * 2.3 + b.id) * 0.07;
            h.va += (-h.a * 13 - h.va * 0.95 + wind * 2.6) * dt;
            h.a = clamp(h.a + h.va * dt, -0.3, 0.3);
          }
          // it hangs from the rail on two strings
          const len = r0[2] - h.z,
            p: V3 = [X, h.u + Math.sin(h.a) * len, r0[2] - Math.cos(h.a) * len],
            lean = h.a * 0.85;
          draw(b, h, p, lean, 1, e);
          for (const q of [-1, 1]) {
            const top: V3 = [X, h.u + q * 0.42, r0[2]];
            seg(
              top,
              [
                X,
                p[1] + q * 0.42 * Math.cos(lean) - (H / 2) * Math.sin(lean),
                p[2] + q * 0.42 * Math.sin(lean) + (H / 2) * Math.cos(lean),
              ],
              0.009,
              STRING,
            );
            S.box(top, [0.075, 0.03, 0.075], [0.4, 0.24, 0.08]);
          }
        });
        first = false;
        if (B > 0.05) c.sprites.put(a.flame, 0.32, [1, 0.62, 0.25], 0.8 * B);
      },
      light: (ch) =>
        ch === "B"
          ? B * (c.reduced ? 1 : 0.95 + 0.05 * Math.sin(performance.now() * 0.0087) * Math.sin(performance.now() * 0.0049))
          : c.power().on
            ? 1
            : 0,
      lamps: () => [
        [
          [3.6, 79.0, 2.5],
          [1.5 * Math.max(glow, 0.12), 1.12 * Math.max(glow, 0.1), 0.7 * Math.max(glow, 0.1)],
        ],
        B > 0.5
          ? [V.add(a.flame, [-0.1, 0, 0.1]), [0.6, 0.38, 0.17]]
          : [V.add(phone, [-0.2, 0.2, 0.1]), [0.9 * glow, 0.85 * glow, 0.75 * glow]],
      ],
      hits: (): Hit[] => [
        { id: "say", p: V.add(block, [0, 0.12, 0.3]), r: 0.42 },
        { id: "emote", p: phone, r: 0.28 },
      ],
      dispose() {
        boards.forEach((q) => q.b.free());
      },
    };
    function free(i: number) {
      const q = boards[i];
      if (q.b.t) gl.deleteTexture(q.b.t);
      q.b.t = null;
      q.id = -1;
    }
  },
};

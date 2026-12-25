import type { Ctx, Hit, PlaceView, ViewModule } from "@/world/view";
import type { Move } from "@/world/rig";
import { ease, mix, V, type V3 } from "@/world/math";
import { signFont } from "@/world/sign";
import { paint } from "@/places/paint";
import { Stage } from "@/world/stage";
import type { Hit as Found, State } from "./sim";
/**
 * What you see is the sim's state and nothing else:
 *   the wall is the index: one binder for every piece of the three documents, one shelf a document
 *   a search runs along the shelves, and the closest binders come out and send a page to the stand under the green lamp
 *   a page over the cutoff stays and gets its line marked, one under it goes in the bin and the lamp goes out
 *   the clipboard has the question and the answer, with the same yellow number as the page and the binder it came from
 */
const ROW: V3[] = [
  [0.62, 0.05, 0.035],
  [0.05, 0.28, 0.5],
  [0.12, 0.36, 0.16],
];
const YELLOW: V3 = [1, 0.72, 0.05],
  PAPER: V3 = [0.86, 0.84, 0.76];
const PLACE: Record<string, number> = {
  "first section": 0,
  Akomodasi: 4,
  "Uang harian": 6,
  "closest match": 3,
};

export const view: ViewModule = {
  stop: {
    eye: [-2.6, 18.0, 1.35],
    at: [4.9, 18.85, 2.55],
    w: 7.9,
    h: 5.9,
    phone: { eye: [-3.0, 18.2, 1.35], at: [4.9, 18.85, 2.75], w: 6.7, h: 5.7 },
  },
  tint: { A: [1.55, 1.3, 0.95], B: [1.5, 1.75, 1.05] },
  create(c: Ctx): PlaceView {
    const a = c.anchors,
      st = () => c.sim()?.state as State | undefined,
      side = c.plot.side,
      rows = a.rows as {
        z: number;
        n: number;
        u: [number, number];
        d: number;
      }[],
      [lu, ld, lz] = a.lamp as V3,
      stage = new Stage(
        c,
        c.small ? 260 : 330,
        [
          [
            [side * 5.4, c.plot.y + 1.25, 2.7],
            [2.1, 1.65, 1.1],
          ],
          [
            [side * 5.4, c.plot.y + 2.95, 2.75],
            [2.1, 1.65, 1.1],
          ],
          [
            [side * 5.4, c.plot.y + 4.85, 2.7],
            [2.1, 1.65, 1.1],
          ],
          [
            [side * 3.4, c.plot.y + 3, 2.6],
            [0.7, 0.6, 0.4],
          ],
        ],
        0.3,
      ),
      at = stage.at;
    // ---- the board on the roof
    const sign = c.board(a.sign, 1);
    {
      const x = document.createElement("canvas").getContext("2d")!,
        W = c.small ? 1024 : 1536,
        H = Math.round(W / 2.803),
        k = H / 548,
        { ground, ink, accent } = paint["docs-rag-assistant"];
      x.canvas.width = W;
      x.canvas.height = H;
      x.scale(k, k);
      x.fillStyle = ground;
      x.fillRect(0, 0, 1537, 549);
      for (let i = 0; i < 90; i++) {
        x.fillStyle = i % 2 ? "rgba(255,255,255,.035)" : "rgba(60,20,0,.035)";
        x.fillRect(((i * 397) % 1536) - 200, (i * 211) % 548, 300 + ((i * 97) % 500), 3 + (i % 9));
      }
      // three lamps shine down on it
      for (const u of [0.11, 0.46, 0.83]) {
        const g = x.createRadialGradient(u * 1536, -40, 20, u * 1536, 60, 430);
        g.addColorStop(0, "rgba(255,244,190,.75)");
        g.addColorStop(1, "rgba(255,230,150,0)");
        x.fillStyle = g;
        x.fillRect(0, 0, 1536, 548);
      }
      x.strokeStyle = accent;
      x.lineWidth = 12;
      x.strokeRect(20, 20, 1496, 508);
      x.textBaseline = "alphabetic";
      const say = (t: string, px: number, y: number, w: number, col: string, wide: number) => {
        x.font = `${w} ${px}px ${signFont()}`;
        x.fillStyle = "rgba(90,30,0,.28)";
        if (w > 800) x.fillText(t, 66 + px * 0.035, y + px * 0.04, wide);
        x.fillStyle = col;
        x.fillText(t, 66, y, wide);
      };
      say("docs-rag-", 208, 190, 900, ink, 1100);
      say("assistant", 208, 384, 900, ink, 1100);
      say("answers with the page cited", 76, 484, 800, accent, 1060);
      // an open file, one line marked, and where it came from
      x.save();
      x.translate(1316, 268);
      x.rotate(-0.07);
      x.fillStyle = accent;
      x.fillRect(-152, -186, 304, 380);
      x.fillStyle = "#fffaf0";
      x.fillRect(-126, -168, 262, 340);
      x.fillStyle = "#c9bfa6";
      for (let i = 0; i < 7; i++) if (i !== 3) x.fillRect(-98, -132 + i * 42, i % 3 === 2 ? 130 : 206, 15);
      x.fillStyle = "#ffd21f";
      x.fillRect(-108, -20, 226, 40);
      x.fillStyle = ink;
      x.fillRect(-98, -8, 196, 16);
      x.fillStyle = "#ffd21f";
      x.fillRect(60, 70, 128, 104);
      x.fillStyle = ink;
      x.font = `900 84px ${signFont()}`;
      x.fillText("[1]", 74, 152);
      x.restore();
      sign.paint(x.canvas);
    }
    // ---- the stand and the clipboard
    const canvas = (w: number, h: number) => {
        const e = document.createElement("canvas");
        e.width = w;
        e.height = h;
        return e.getContext("2d")!;
      },
      stand = c.board(a.stand, 1),
      sx = canvas(c.small ? 640 : 1024, c.small ? 316 : 506),
      card = c.board(a.answer, 1),
      ax = canvas(c.small ? 448 : 704, c.small ? 350 : 550);
    sx.scale(sx.canvas.width / 1024, sx.canvas.width / 1024);
    ax.scale(ax.canvas.width / 704, ax.canvas.width / 704);
    const wrap = (x: CanvasRenderingContext2D, text: string, w: number) => {
      const out: string[] = [];
      let l = "";
      for (const k of text.split(" ")) {
        if (l && x.measureText(`${l} ${k}`).width > w) {
          out.push(l);
          l = k;
        } else l = l ? `${l} ${k}` : k;
      }
      return [...out, l];
    };
    /** the middle of page i of n on the stand, as a fraction of its width */
    const slotX = (i: number, n: number) => (n === 1 ? 0.5 : n === 2 ? 0.27 + i * 0.46 : (i + 0.5) / n),
      slotW = (n: number) => (n < 3 ? 0.4 : 0.94 / n);
    const paintStand = (s: State, land: number[], mark: number) => {
      const x = sx,
        n = s.hits.length;
      x.fillStyle = "#231208";
      x.fillRect(0, 0, 1024, 506);
      s.hits.forEach((h, i) => {
        if (!land.includes(h.id)) return;
        const w = slotW(n) * 1024,
          l = slotX(i, n) * 1024 - w / 2,
          row = s.docs.findIndex((d) => d.id === h.doc),
          low = h.score < s.cutoff,
          thin = n > 2;
        x.fillStyle = "#fffdf2";
        x.fillRect(l, 16, w, 474);
        x.fillStyle = ["#a3180f", "#14578a", "#2b7038"][row];
        x.fillRect(l, 16, w, thin ? 62 : 74);
        x.fillStyle = "#fff";
        x.textAlign = "left";
        x.font = `800 ${thin ? 30 : 46}px ${signFont()}`;
        x.fillText(h.place, l + 14, thin ? 58 : 70, w - 24);
        x.fillStyle = "#b9b2a2";
        for (let q = 0; q < 6; q++) x.fillRect(l + 18, 122 + q * 40, (w - 36) * (q === 5 ? 0.5 : q % 2 ? 0.93 : 1), 12);
        if (h.cited) {
          x.fillStyle = "#ffd21f";
          x.fillRect(l + 8, 190, (w - 16) * mark, 58);
          x.fillStyle = "#3a2a10";
          x.fillRect(l + 18, 202, w - 36, 12);
          x.fillRect(l + 18, 226, (w - 36) * 0.7, 12);
        }
        // how close it is, against the cutoff
        x.fillStyle = "#e6dfcc";
        x.fillRect(l + 18, 384, w - 36, 26);
        x.fillStyle = low ? "#c01f14" : "#1d8a4d";
        x.fillRect(l + 18, 384, (w - 36) * h.score, 26);
        x.fillStyle = "#1b120a";
        x.fillRect(l + 18 + (w - 36) * s.cutoff - 3, 370, 6, 54);
        x.fillStyle = low ? "#c01f14" : "#1b120a";
        x.font = `900 ${thin ? 50 : 62}px ${signFont()}`;
        x.fillText(h.score.toFixed(2), l + 16, 476);
        if (h.cited && mark > 0.9) {
          x.fillStyle = "#ffd21f";
          x.fillRect(l + w - (thin ? 74 : 104), thin ? 262 : 424, thin ? 66 : 94, 60);
          x.fillStyle = "#1b120a";
          x.font = `900 ${thin ? 42 : 54}px ${signFont()}`;
          x.fillText(`[${h.n}]`, l + w - (thin ? 70 : 96), thin ? 308 : 470);
        }
      });
      stand.paint(x.canvas);
    };
    const paintCard = (s: State, chars: number) => {
      const x = ax,
        no = s.question.step === "refused",
        text = s.answer.text.slice(0, chars);
      x.fillStyle = "#fffdf4";
      x.fillRect(0, 0, 704, 550);
      x.textAlign = "left";
      x.fillStyle = "#1c4f86";
      x.font = `700 41px ${signFont()}`;
      let y = 86;
      for (const l of wrap(x, s.question.text, 624)) {
        x.fillText(l, 40, y);
        y += 48;
      }
      x.fillStyle = "#d8cfb8";
      x.fillRect(40, y - 22, 624, 4);
      y += 38;
      x.font = `800 ${no ? 48 : 52}px ${signFont()}`;
      for (const l of wrap(x, text, 624)) {
        let q = 40;
        for (const part of l.split(/(\[\d\]\.?)/)) {
          const w = x.measureText(part).width;
          if (/^\[\d\]/.test(part)) {
            x.fillStyle = "#ffd21f";
            x.fillRect(q - 5, y - 46, w + 8, 60);
          }
          x.fillStyle = no ? "#a01a10" : "#1b120a";
          x.fillText(part, q, y);
          q += w;
        }
        y += 62;
      }
      card.paint(x.canvas);
    };
    // ---- the two at the counter
    const mas = c.person("mas"),
      ask = c.person("asker"),
      knobs = at(4.76, -0.34, 1.05),
      [bu, bd, bz] = a.bin as V3,
      cardMid = at(1.36, -0.1, 1.5),
      standMid = at(lu, -0.1, 1.45),
      over = at(0.86, 0.3, 1.2);
    mas.room = { x: [-0.05, 0.12], y: [-0.2, 0.2] };
    ask.room = { x: [-0.3, 0.3], y: [-0.15, 0.4] };
    // on this side of the street his right hand is at the copier and his left at the stand
    const pile = at(4.02, -0.26, 1.06);
    mas.habits([
      () => [
        { to: knobs, side: "R", look: knobs, hold: 0.3 },
        { to: V.add(knobs, [0, -0.06, 0]), side: "R", look: knobs, hold: 0.5 },
        { to: null, side: "R" },
      ],
      // smooths out the copy on the counter
      () => [
        ...[0.06, -0.05, 0.05].map((x): Move => ({ to: V.add(pile, [x * 0.4, x, 0]), side: "L", look: pile, hold: 0.12 })),
        { to: null, side: "L" },
      ],
      () => [{ to: null, hold: 1.6, look: () => ask.mouth() }],
    ]);
    ask.habits([
      () => [{ to: null, hold: 2, look: at(2.4, -1.4, 2.4) }],
      () => [
        {
          to: V.add(cardMid, [side * -0.14, -0.2, -0.05]),
          side: "L",
          look: cardMid,
          hold: 0.9,
          pace: 0.9,
        },
        {
          to: V.add(cardMid, [side * -0.14, 0.1, -0.05]),
          side: "L",
          look: cardMid,
          hold: 0.4,
          pace: 0.6,
        },
        { to: null, side: "L" },
      ],
      () => [
        {
          to: () => V.add(ask.mouth(), [side * -0.02, 0.05, -0.1]),
          side: "L",
          hold: 1.4,
          look: standMid,
        },
        { to: null, side: "L" },
      ],
    ]);
    // ---- binders
    const pull = rows.map((r) => new Float32Array(r.n)),
      bookOf = (s: State, h: Found): [number, number] => {
        const r = Math.max(
          0,
          s.docs.findIndex((d) => d.id === h.doc),
        );
        return [r, Math.min(rows[r].n - 1, PLACE[h.place] ?? Number(/\d+/.exec(h.place)?.[0] ?? 1) - 1)];
      },
      pitch = (r: number) => (rows[r].u[1] - rows[r].u[0]) / rows[r].n,
      // the reader starts at the left, which on this side of the street is the high end
      bookU = (r: number, i: number) => rows[r].u[1] - (i + 0.5) * pitch(r);
    const T = a.stand as V3[],
      onStand = (x: number, y: number, o = 0): V3 => {
        const p = V.mix(V.mix(T[0], T[1], x), V.mix(T[3], T[2], x), y);
        return V.add(p, V.mul(N, o));
      },
      N = V.norm(V.cross(V.sub(T[1], T[0]), V.sub(T[3], T[0]))),
      R = V.norm(V.sub(T[1], T[0])),
      U = V.norm(V.sub(T[3], T[0]));
    let B = 1,
      on = 1,
      key = "",
      cardKey = "",
      step = "",
      asked = -1;
    const page = (p: V3, r: V3, u: V3, w: number, h: number, col: V3, red = false) => {
      const n = V.cross(r, u);
      stage.boxes.put(V.mul(r, w), V.mul(u, h), V.mul(n, 0.006), p, PAPER, 0.35);
      stage.boxes.put(V.mul(r, w), V.mul(u, h * 0.15), V.mul(n, 0.01), V.add(p, V.mul(u, h * 0.42)), col, 0.3);
      for (let i = 0; i < 3; i++)
        stage.boxes.put(
          V.mul(r, w * 0.76),
          V.mul(u, h * 0.035),
          V.mul(n, 0.01),
          V.add(p, V.mul(u, h * (0.2 - i * 0.16))),
          red ? [0.6, 0.03, 0.02] : [0.4, 0.37, 0.3],
          0,
        );
    };
    return {
      step(dt, t) {
        const s = st(),
          p = c.power();
        stage.begin();
        const lv = p.on ? (c.reduced || p.since > 0.8 || p.since < 0 ? 1 : Math.sin(p.since * 40) > 0.1 ? 0.8 : 0.1) : 0;
        on += (lv - on) * Math.min(1, dt * 24);
        stage.k = on;
        sign.self = 0.06 + 0.86 * on;
        if (!s) return;
        const q = s.question,
          live = q.step !== "answered" && q.step !== "refused",
          lamp =
            q.step === "refused"
              ? 0
              : q.step === "asked"
                ? 0.12
                : q.step === "cutoff" && s.hits.every((h) => !h.kept)
                  ? 0.55 + 0.45 * Math.sin(t * 40) * (c.reduced ? 0 : 1)
                  : 1;
        B += (lamp - B) * Math.min(1, dt * (c.reduced ? 60 : 9));
        // in a power cut only the lamp over the stand burns, on its battery. What is near it still catches some of its light
        stage.rest = V.mul([0.36, 0.42, 0.24], B * mix(0.1, 0.4, on));
        if (q.id !== asked || q.step !== step) {
          const fresh = q.id !== asked && asked >= 0;
          asked = q.id;
          step = q.step;
          if (fresh) {
            // the slip goes over the counter
            ask.do([
              {
                to: over,
                side: "R",
                look: () => mas.mouth(),
                hold: 0.9,
                pace: 1.4,
              },
              { to: null, side: "R", look: standMid, hold: 0.8 },
            ]);
            mas.reach(null, "L");
            mas.reach(null, "R");
            mas.glance(ask.mouth(), 0.8);
          }
          if (q.step === "searching") {
            c.sound.play("known");
            mas.do([
              { to: knobs, side: "R", look: knobs, hold: 0.5, pace: 1.7 },
              { to: null, side: "R", look: standMid, hold: 0.4, pace: 1.3 },
            ]);
          }
          if (q.step === "answering")
            mas.do([
              {
                to: at(3.97, -0.32, 1.44),
                side: "L",
                look: standMid,
                hold: 1.4,
                pace: 1.3,
              },
              { to: null, side: "L", look: () => ask.mouth(), hold: 0.6 },
            ]);
          if (q.step === "answered") ask.nod();
          if (q.step === "refused") {
            // nothing here: both hands open
            mas.do([]);
            mas.reach(at(3.92, -0.4, 1.27), "L", 1.2);
            mas.reach(at(4.66, -0.38, 1.24), "R", 1.05);
            mas.glance(ask.mouth(), 3);
            ask.do([
              {
                to: () => V.add(ask.mouth(), [side * -0.02, 0.05, -0.1]),
                side: "L",
                look: cardMid,
                hold: 2,
                pace: 1.2,
              },
              { to: null, side: "L" },
            ]);
          }
        }
        if (q.step === "refused" && s.t - s.answer.since > 3.2 && mas.there("L")) {
          mas.reach(null, "L");
          mas.reach(null, "R");
        }
        // the shelves. A search runs along them; what is close comes out
        const out = new Map(s.hits.filter((h) => h.at !== "shelf" && h.at !== "dropped").map((h) => [bookOf(s, h).join(), h])),
          look = q.step === "searching" || q.step === "asked";
        rows.forEach((r, k) => {
          const w = pitch(k) * 0.9;
          for (let i = 0; i < r.n; i++) {
            const h = out.get(`${k},${i}`),
              x = i / r.n + k * 0.16,
              wave = look && !c.reduced ? Math.max(0, Math.sin((x - t * 1.9) * 6.283)) ** 6 * 0.2 : 0,
              goal = h ? (h.cited || live ? 0.2 : 0.06) : 0;
            pull[k][i] += (goal - pull[k][i]) * Math.min(1, dt * (goal ? 9 : 16));
            const o = pull[k][i] + wave,
              u = bookU(k, i),
              d = r.d - 0.16 + o,
              z = r.z + 0.235 + wave * 0.35,
              v = 0.86 + 0.14 * Math.sin(i * 2.4 + k),
              col = V.mul(ROW[k], v),
              hot = h?.cited ? 1 : 0,
              near = (1 - on) * B * 0.3 * Math.exp(-((u - lu) ** 2) * 0.55 - (z - 1.75) ** 2 * 4);
            stage.box(u, d, z, w, 0.3, 0.46, col, wave * 2.6 + hot * 0.16 + near);
            stage.box(u, d + 0.152, z + 0.06, w * 0.62, 0.006, 0.17, hot ? YELLOW : PAPER, 0.06 + wave * 5 + hot * 1.1);
            stage.box(u, d + 0.152, z - 0.14, 0.05, 0.006, 0.05, [0.03, 0.02, 0.02]);
            if (!c.small && !hot)
              for (const y of [0.03, -0.02]) stage.box(u, d + 0.156, z + 0.06 + y, w * 0.44, 0.004, 0.014, [0.3, 0.26, 0.2]);
            if (hot)
              stage.digits(
                String(h!.n),
                at(u, d + 0.158, z + 0.06),
                stage.dir(-side, 0, 0),
                [0, 0, 1],
                0.12,
                [0.02, 0.01, 0],
                0,
                0.2,
              );
          }
        });
        // pages on their way
        const n = s.hits.length,
          land: number[] = [];
        let mark = 0;
        s.hits.forEach((h, i) => {
          const [r, b] = bookOf(s, h),
            w = slotW(n) * V.len(V.sub(T[1], T[0])),
            hh = 0.74,
            spot = onStand(slotX(i, n), 0.5, 0.02),
            e = c.reduced ? 1 : ease(h.p);
          if (h.at === "table" && h.p < 1) {
            const from = at(bookU(r, b), rows[r].d + 0.1, rows[r].z + 0.24),
              m = V.mix(from, spot, e);
            m[0] -= side * Math.sin(e * Math.PI) * 0.35;
            m[2] += Math.sin(e * Math.PI) * 0.18;
            page(m, R, V.norm(V.mix([0, 0, 1], U, e)), mix(0.24, w, e), mix(0.34, hh, e), ROW[r]);
          } else if (h.at === "dropped") {
            if (e < 1) {
              // off the stand, over the edge of the counter, into the bin
              const f = c.reduced ? 1 : h.p,
                m = V.mix(spot, at(bu, bd, bz), f);
              m[2] = mix(spot[2], bz, f * f) + Math.sin(f * Math.PI) * 0.45;
              const turn = f * 5,
                rr: V3 = V.norm(V.add(V.mul(R, Math.cos(turn)), [0, 0, Math.sin(turn)])),
                uu = V.norm(V.cross(N, rr)),
                k = 1 - f * 0.62;
              page(m, rr, uu, w * k, hh * k, ROW[r], true);
            } else {
              const o = at(bu - 0.04, bd, bz + 0.05);
              stage.boxes.put([0.03, 0.2, 0.06], [-0.05, -0.03, 0.24], [0.006, 0, 0], o, PAPER, 0.12);
              stage.boxes.put(
                [0.03, 0.2, 0.06],
                [-0.01, -0.006, 0.05],
                [0.012, 0, 0],
                V.add(o, [-0.02, -0.012, 0.1]),
                ROW[r],
                0.1,
              );
            }
          } else if (h.at !== "shelf") land.push(h.id);
          if (h.cited) mark = Math.max(mark, h.at === "answer" ? h.p : 0);
        });
        const k1 = `${q.id}${land}${Math.round(mark * 8)}`;
        if (k1 !== key) {
          key = k1;
          paintStand(s, land, c.reduced ? Math.ceil(mark) : mark);
        }
        const chars = Math.round(s.answer.text.length * (c.reduced ? 1 : s.answer.p)),
          k2 = `${q.id}${q.step === "refused"}${Math.floor(chars / 3)}`;
        if (k2 !== cardKey) {
          cardKey = k2;
          paintCard(s, chars);
        }
        stand.self = 0.1 + 0.16 * on + 0.8 * B * mix(0.8, 1, on);
        card.self = 0.1 + 0.72 * on + 0.12 * B;
        // the lamp's own tube, and its pool
        stage.box(lu, ld, lz, 1.12, 0.05, 0.03, [0.9, 1, 0.75], 0.1 + 5 * B);
        for (let x = -0.45; x < 0.5; x += 0.15)
          c.sprites.put(at(lu + x, ld + 0.02, lz - 0.02), 0.42, [0.8, 1, 0.55], mix(0.2, 0.1, on) * B);
        // the copier reads while the search runs
        const [g0, g1, gb, gf, gz] = a.glass as number[],
          scan = q.step === "searching" ? (c.reduced ? 0.5 : 0.5 - 0.5 * Math.cos(t * 7)) : -1;
        stage.box(
          (g0 + g1) / 2,
          (gb + gf) / 2,
          gz - 0.012,
          g1 - g0,
          gf - gb,
          0.006,
          scan < 0 ? [0.05, 0.08, 0.08] : [0.2, 0.7, 0.4],
          scan < 0 ? 0 : 0.5,
        );
        if (scan >= 0) {
          const u = mix(g0, g1, scan);
          stage.box(u, (gb + gf) / 2, gz, 0.07, gf - gb, 0.02, [0.55, 1, 0.7], 7);
          c.sprites.put(at(u, gf - 0.1, gz + 0.1), 0.75, [0.35, 1, 0.6], 0.7);
        }
        stage.box(5.6, 0.008, 0.8, 0.05, 0.02, 0.03, live ? YELLOW : [0.1, 0.9, 0.35], on * 2.4);
        // the slip with the question
        {
          const hand = ask.hand("R"),
            o = V.add(hand, [side * 0.05, 0.02, 0.07]);
          stage.boxes.put([0, 0.17, 0], [side * 0.03, 0, 0.2], [0.004, 0, 0], o, YELLOW, 0.25);
          stage.boxes.put([0, 0.11, 0], [side * 0.003, 0, 0.02], [0.012, 0, 0], V.add(o, [0, 0, 0.04]), [0.08, 0.05, 0.02]);
          stage.boxes.put([0, 0.08, 0], [side * 0.003, 0, 0.02], [0.012, 0, 0], V.add(o, [0, 0.01, -0.01]), [0.08, 0.05, 0.02]);
        }
        // rain comes off the awning in a row of drops
        if (!c.reduced)
          for (let i = 0; i < (c.small ? 12 : 26); i++) {
            const u = 0.15 + ((i * 0.618) % 1) * 5.95,
              f = (t * (1 + ((i * 0.37) % 0.5)) + i * 0.29) % 1;
            c.boxes.box(at(u, 1.18, mix(2.68, 0.12, f * f)), [0.005, 0.005, 0.05 + f * 0.1], [0.6, 0.7, 0.72], 0.05);
          }
      },
      light: (ch) => (ch === "B" ? B * mix(0.5, 1, on) : on),
      lamps: () => [
        [at(3, 1.4, 2.4), V.mul([1.5, 1.2, 0.75], on)],
        [at(1.2, 0.7, 2.3), V.mul([1, 0.8, 0.5], on)],
      ],
      hits(): Hit[] {
        const row = (r: number) => at((rows[r].u[0] + rows[r].u[1]) / 2 + 1, rows[r].d, rows[r].z + 0.23);
        return [
          { id: "off-topic", p: at(0.5, 0.75, 1.2), r: 0.5 },
          { id: "off-topic", p: at(bu, bd, bz), r: 0.35 },
          { id: "leave", p: row(0), r: 0.45 },
          { id: "hotel", p: row(1), r: 0.4 },
          { id: "hotel", p: V.add(standMid, [0, 0, 0]), r: 0.45 },
        ];
      },
      draw: (d) => stage.draw(d),
      dispose() {
        stage.dispose();
        sign.free();
        stand.free();
        card.free();
      },
    };
  },
};

import type { Ctx, Hit, PlaceView, ViewModule } from "@/world/view";
import { clamp, ease, mix, V, type V3 } from "@/world/math";
import { signFont } from "@/world/sign";
import type { Move } from "@/world/rig";
import type { Issue, State } from "./sim";
/**
 * What you see is the sim's state and nothing else:
 *   a slip of paper = an issue, the letter box = where they come in, the stand = the model reading, the board = the open issues
 *   the torch going from slip to slip = the comparison, a coloured tag = a label
 *   red wool back to number 1 = "might be the same", yellow cards = what the comment asks for, a slip left crooked = not sure
 */
const PAPER: V3 = [0.86, 0.8, 0.64],
  WOOL: V3 = [0.8, 0.03, 0.02],
  TAG: Record<string, { css: string; ink: string; col: V3 }> = {
    bug: { css: "#d3341f", ink: "#fff6ea", col: [0.62, 0.05, 0.02] },
    enhancement: { css: "#1d6f8c", ink: "#f1fbff", col: [0.02, 0.2, 0.3] },
  },
  CARD: V3 = [0.95, 0.68, 0.08];
/** paper size, and how the six places share the board */
const W = 0.66,
  H = 0.84,
  N = 6;

export const view: ViewModule = {
  stop: {
    eye: [-3.0, 51.9, 1.62],
    at: [4.6, 53.35, 2.1],
    w: 9.1,
    h: 5.0,
    phone: { eye: [-3.2, 51.9, 1.6], at: [4.6, 53.4, 2.05], w: 8.5, h: 5.2 },
  },
  tint: { A: [1.95, 1.5, 0.95], B: [1.7, 1.75, 1.6] },
  create(c: Ctx): PlaceView {
    const a = c.anchors,
      st = () => c.sim()?.state as State | undefined,
      [b0, b1] = a.board as [V3, V3], // high y and low z, then low y and high z
      face = b0[0],
      yHigh = b0[1],
      yLow = b1[1],
      z0 = b0[2],
      z1 = b1[2],
      wide = yHigh - yLow,
      tall = z1 - z0,
      slot = a.slot as V3,
      stand = a.stand as V3;
    /** the middle of place i. The first place is beside the stand, and never changes hands. */
    const spot = (i: number): V3 => [face - 0.012, yHigh - (wide / N) * (i + 0.5), z1 - 0.09 - H / 2];
    // the stand leans back; its paper lies in this frame
    const UP: V3 = [0.26, 0, 0.965],
      OUT: V3 = [-0.965, 0, 0.26],
      desk: V3 = V.add(stand, V.mul(OUT, 0.012));

    // ---- the board and the slip on the stand are painted, and only when something on them changes
    const cv = document.createElement("canvas"),
      dv = document.createElement("canvas");
    cv.width = c.small ? 1280 : 2048;
    cv.height = Math.round((cv.width * tall) / wide);
    dv.width = c.small ? 200 : 300;
    dv.height = Math.round((dv.width * H) / W);
    const board = c.board(
        [
          [face, yHigh, z0],
          [face, yLow, z0],
          [face, yLow, z1],
          [face, yHigh, z1],
        ],
        1,
      ),
      half = V.mul(UP, H / 2),
      onDesk = c.board(
        [
          V.sub([desk[0], desk[1] + W / 2, desk[2]], half),
          V.sub([desk[0], desk[1] - W / 2, desk[2]], half),
          V.add([desk[0], desk[1] - W / 2, desk[2]], half),
          V.add([desk[0], desk[1] + W / 2, desk[2]], half),
        ],
        1,
      );
    const wrap = (x: CanvasRenderingContext2D, s: string, w: number) => {
      const out: string[] = [];
      let row = "";
      for (const q of s.split(" ")) {
        if (row && x.measureText(`${row} ${q}`).width > w) {
          out.push(row);
          row = q;
        } else row = row ? `${row} ${q}` : q;
      }
      return [...out, row];
    };
    /** one slip, k pixels to the metre, its top left corner at 0,0 */
    const slip = (x: CanvasRenderingContext2D, i: Issue, k: number) => {
      const w = W * k,
        h = H * k;
      x.fillStyle = "#f6ecd2";
      x.fillRect(0, 0, w, h);
      x.fillStyle = "#e3d3ac";
      x.fillRect(0, h * 0.965, w, h * 0.035);
      x.textAlign = "left";
      x.textBaseline = "alphabetic";
      x.fillStyle = "#8b2d10";
      x.font = `800 ${0.125 * k}px ${signFont()}`;
      x.fillText(`#${i.number}`, 0.055 * k, 0.15 * k);
      x.fillRect(0.055 * k, 0.185 * k, w - 0.11 * k, 0.008 * k);
      x.fillStyle = "#22130a";
      x.font = `700 ${0.095 * k}px ${signFont()}`;
      wrap(x, i.title, w - 0.08 * k).forEach((r, j) => x.fillText(r, 0.055 * k, (0.29 + j * 0.1) * k));
    };
    const lit = (x: CanvasRenderingContext2D, w: number, h: number, on: boolean) => {
      // the bulbs hang just above, so the light runs down the board
      x.globalCompositeOperation = "multiply";
      const g = x.createLinearGradient(0, 0, 0, h);
      if (on) {
        g.addColorStop(0, "#fff0d2");
        g.addColorStop(0.55, "#f0cf9c");
        g.addColorStop(1, "#c89a68");
      } else {
        g.addColorStop(0, "#c2c9c8");
        g.addColorStop(1, "#e6ebe4");
      }
      x.fillStyle = g;
      x.fillRect(0, 0, w, h);
      x.globalCompositeOperation = "source-over";
    };

    type Kept = { i: Issue; at: number; land: number; tags: number; cards: number; wool: number };
    const kept = new Map<number, Kept>(),
      falling: { p: V3; t: number }[] = [];
    let shown = "",
      deskKey = "",
      B = 0,
      heard = "";
    const crook = (k: Kept) => (k.i.kind === "unclear" ? 0.16 : ((k.i.number * 37) % 7) * 0.007 - 0.02);
    const cardText = (k: Kept) => (k.i.duplicateOf !== null ? [] : k.i.asks);
    /** where a card hangs under a slip, from the slip's middle: across, down */
    const cardAt = (j: number): [number, number, number] => [(j % 2 ? 0.05 : -0.05) + (j - 1) * 0.02, H / 2 + 0.185 + j * 0.112, (j - 1) * 0.05 + 0.02];
    const TAGZ = H / 2 + 0.04;

    const paintBoard = (on: boolean) => {
      const x = cv.getContext("2d")!,
        k = cv.width / wide;
      x.setTransform(1, 0, 0, 1, 0, 0);
      x.fillStyle = "#1f5240";
      x.fillRect(0, 0, cv.width, cv.height);
      let sd = 11;
      const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < 2600; i++) {
        x.fillStyle = r() > 0.5 ? "rgba(4,20,14,.4)" : "rgba(120,190,150,.16)";
        const s = 1 + r() * 0.012 * k;
        x.fillRect(r() * cv.width, r() * cv.height, s, s * 0.7);
      }
      // old staples and the paler marks where slips have hung before
      for (let i = 0; i < N; i++) {
        const X = ((i + 0.5) * cv.width) / N;
        x.fillStyle = "rgba(150,220,180,.10)";
        x.fillRect(X - (W / 2) * k, 0.09 * k, W * k, H * k);
        x.fillStyle = "rgba(20,10,6,.5)";
        x.fillRect(X - 0.02 * k, 0.12 * k, 0.04 * k, 0.006 * k);
      }
      for (const q of kept.values()) {
        if (!q.land) continue;
        const X = ((q.at + 0.5) * cv.width) / N,
          Y = (0.09 + H / 2) * k;
        x.setTransform(1, 0, 0, 1, X, Y);
        x.rotate(crook(q));
        x.fillStyle = "rgba(20,8,2,.42)";
        x.fillRect((-W / 2 + 0.022) * k, (-H / 2 + 0.03) * k, W * k, H * k);
        x.translate((-W / 2) * k, (-H / 2) * k);
        slip(x, q.i, k);
        x.translate((W / 2) * k, (H / 2) * k);
        x.beginPath();
        x.arc(0, (-H / 2 + 0.035) * k, 0.024 * k, 0, 7);
        x.fillStyle = q.i.number === 1 ? "#c4261a" : "#d58a1c";
        x.fill();
        if (q.tags)
          q.i.labels.forEach((l) => {
            const T = TAG[l] ?? TAG.bug;
            x.fillStyle = "rgba(20,8,2,.4)";
            x.fillRect((-W / 2 - 0.005) * k, (TAGZ - 0.05) * k, (W + 0.04) * k, 0.155 * k);
            x.fillStyle = T.css;
            x.fillRect((-W / 2 - 0.02) * k, (TAGZ - 0.075) * k, (W + 0.04) * k, 0.15 * k);
            x.fillStyle = T.ink;
            x.font = `800 ${(l.length > 6 ? 0.096 : 0.125) * k}px ${signFont()}`;
            x.textAlign = "center";
            x.fillText(l, 0, (TAGZ + 0.037) * k);
          });
        cardText(q)
          .slice(0, q.cards)
          .forEach((m, j) => {
            const [u, v, tilt] = cardAt(j);
            x.save();
            x.translate(u * k, v * k);
            x.rotate(tilt);
            x.fillStyle = "rgba(20,8,2,.4)";
            x.fillRect(-0.265 * k, -0.045 * k, 0.56 * k, 0.12 * k);
            x.fillStyle = "#f7c33a";
            x.fillRect(-0.28 * k, -0.06 * k, 0.56 * k, 0.12 * k);
            x.fillStyle = "#33190a";
            x.font = `800 ${0.094 * k}px ${signFont()}`;
            x.textAlign = "center";
            x.fillText(`${m}?`, 0, 0.032 * k);
            x.restore();
          });
      }
      x.setTransform(1, 0, 0, 1, 0, 0);
      lit(x, cv.width, cv.height, on);
      board.paint(cv);
    };
    const paintDesk = (i: Issue, on: boolean) => {
      const x = dv.getContext("2d")!;
      slip(x, i, dv.width / W);
      lit(x, dv.width, dv.height, on);
      onDesk.paint(dv);
    };
    const bare = () => {
      if (!onDesk.t) return;
      c.g.gl.deleteTexture(onDesk.t);
      onDesk.t = null;
    };

    const man = c.person("warden"),
      chin = (): V3 => V.add(man.mouth(), [-0.03, 0.02, -0.07]);
    // where he stands to touch a slip: off the paved step under the board, with the slip a bent arm away
    const by = (p: V3): V3 => [3.95, p[1] - 0.38, 0.1],
      last5 = spot(N - 1);
    // idle, he steps up and smooths down the last place on the board, or thinks
    man.habits([
      () => [
        { to: [last5[0] - 0.02, last5[1] - 0.2, last5[2] - 0.2], side: "L", go: by(last5), look: last5, hold: 0.25 },
        { to: [last5[0] - 0.02, last5[1] - 0.15, last5[2] - 0.45], side: "L", look: last5, hold: 0.2, pace: 0.8 },
        { to: null, side: "L", go: null, pace: 0.6 },
      ],
      () => [{ to: chin, side: "L", hold: 0.9 }, { to: null, side: "L" }],
    ]);

    /** the hand with the torch, held up toward something on the board */
    const chest = V.add(man.home(), [0, 0, 1.24]),
      aim = (p: V3): V3 => V.add(chest, V.mul(V.norm(V.sub(p, chest)), 0.46)),
      beam = { p: desk, till: -1, on: 0 },
      point = (p: V3, hold: number, then?: () => void): Move => ({
        to: aim(p),
        side: "R",
        look: p,
        hold,
        then: () => {
          beam.p = p;
          beam.till = clock + hold;
          then?.();
        },
      }),
      down: Move = { to: null, side: "R" },
      /** whatever he was at by the board, he's back on his spot for what comes next, at an old man's pace */
      back = () => {
        man.reach(null, "L");
        man.go(null, 0.6);
      };
    let clock = 0;

    /** a sheet of paper between two frames, both given as middle, up and out */
    const sheet = (p: V3, up: V3, out: V3, size: number, col: V3, roll = 0) => {
      const n = V.norm(out),
        side = V.norm(V.cross(up, n)),
        u = V.norm(V.cross(n, side)),
        cs = Math.cos(roll),
        sn = Math.sin(roll),
        A = V.add(V.mul(side, cs), V.mul(u, sn)),
        U = V.add(V.mul(u, cs), V.mul(side, -sn)),
        at = (x: number, y: number, z: number) => V.add(p, V.add(V.add(V.mul(A, x * size), V.mul(U, y * size)), V.mul(n, z)));
      c.boxes.put(V.mul(A, W * size), V.mul(U, H * size), V.mul(n, 0.008), p, col, 0.12);
      c.boxes.put(V.mul(A, W * 0.8 * size), V.mul(U, 0.012 * size), V.mul(n, 0.003), at(0, 0.21, 0.006), [0.35, 0.07, 0.02]);
      for (let j = 0; j < 3; j++) c.boxes.put(V.mul(A, W * (j === 2 ? 0.45 : 0.75) * size), V.mul(U, 0.045 * size), V.mul(n, 0.003), at(j === 2 ? -0.1 : 0, 0.1 - j * 0.12, 0.006), [0.09, 0.05, 0.03]);
    };
    const FLAT: V3 = [-1, 0, 0],
      Z: V3 = [0, 0, 1];
    /** red wool from slip k to number 1, hanging a little; q is how much of it is up */
    const wool = (k: Kept, q: number) => {
      const from = V.add(spot(k.at), [-0.03, 0.12, -H / 2 - 0.1]),
        to = V.add(spot(0), [-0.03, -0.2 + k.at * 0.03, -H / 2 - 0.1]),
        sag = 0.2 + k.at * 0.035,
        n = c.small ? 12 : 20,
        P = (t: number): V3 => [mix(from[0], to[0], t) - 0.03 * Math.sin(Math.PI * t), mix(from[1], to[1], t), mix(from[2], to[2], t) - sag * 4 * t * (1 - t)];
      let p = P(0);
      for (let j = 1; j <= n; j++) {
        if ((j - 1) / n >= q) break;
        const e = P(Math.min(q, j / n)),
          L = V.sub(e, p),
          d = V.norm(L);
        c.boxes.put(L, [0.012, 0, 0], [0, -d[2] * 0.016, d[1] * 0.016], V.mix(p, e, 0.5), WOOL, 0.55);
        p = e;
      }
      for (const [m, on] of [
        [from, 1],
        [to, q],
      ] as [V3, number][])
        if (on >= 1) c.boxes.box(m, [0.05, 0.05, 0.05], [0.9, 0.06, 0.03], 0.5);
      if (q < 1) c.boxes.box(p, [0.07, 0.09, 0.09], WOOL, 0.6);
    };

    return {
      step(dt, t) {
        const s = st(),
          pw = c.power(),
          on = pw.on;
        B += ((on || pw.since < 0.9 ? 0 : 1) - B) * Math.min(1, dt * 2.4);
        const A = this.light("A");
        board.self = 0.92 * A + 0.62 * B + 0.02;
        onDesk.self = 1.0 * A + 0.3 * B + 0.02;
        if (!s) return;

        // who hangs where
        const now = new Set(s.issues.map((i) => i.id));
        for (const [id, k] of kept)
          if (!now.has(id)) {
            if (k.land && !c.reduced) falling.push({ p: spot(k.at), t: 0 });
            kept.delete(id);
          }
        for (const i of s.issues) {
          let k = kept.get(i.id);
          if (!k) {
            const used = new Set([...kept.values()].map((q) => q.at));
            // number 1 beside the stand; repeats go far along, so the wool has a way to run, and the unclear one next to the man
            const want = i.number === 1 ? [0] : i.kind === "unclear" ? [5, 4, 3, 2, 1] : i.kind === "repeat" ? [4, 3, 5, 2, 1] : [1, 2, 3, 4, 5],
              at = want.find((q) => !used.has(q)) ?? 0;
            kept.set(i.id, (k = { i, at, land: i.at === "board" && i.p >= 1 ? -9 : 0, tags: 0, cards: 0, wool: 0 }));
          }
          k.i = i;
          if (!k.land && i.at === "board" && i.p >= 1) {
            k.land = s.t;
            c.sound.play("plug");
          }
          if (k.land) {
            const q = s.t - k.land;
            k.tags = i.labels.length && q > 0.22 ? 1 : 0;
            k.cards = clamp(Math.floor((q - 0.3) / 0.18), 0, i.asks.length);
            k.wool = i.duplicateOf === null ? 0 : c.reduced ? 1 : ease(clamp((q - 0.15) / 0.55));
          }
        }
        const key = [...kept.values()].map((k) => `${k.i.id}.${k.at}.${k.land ? 1 : 0}${k.tags}${k.cards}`).join() + on;
        if (key !== shown) {
          shown = key;
          paintBoard(on);
        }

        // ---- slips on their way
        const reading = s.issues.filter((i) => i.at === "desk" && i.p >= 1),
          top = reading[reading.length - 1],
          dk = top ? `${top.id}${on}` : "";
        if (dk !== deskKey) {
          deskKey = dk;
          if (top) paintDesk(top, on);
          else bare();
        }
        reading.slice(0, -1).forEach((_, j) => sheet(V.add(desk, V.mul(OUT, -0.008 - j * 0.004)), UP, OUT, 1, PAPER, 0.09 + j * 0.08));
        let moving: V3 | null = null;
        for (const i of s.issues) {
          const k = kept.get(i.id)!;
          if (i.at === "desk" && i.p < 1) {
            const q = ease(clamp(i.p)),
              m = V.add(V.mix(slot, desk, 0.5), [-0.35, 0, 0.55]),
              p = V.mix(V.mix(slot, m, q), V.mix(m, desk, q), q);
            sheet(p, V.mix(Z, UP, q), V.mix([-0.2, 1, 0], OUT, q), mix(0.55, 1, q), PAPER, (1 - q) * 0.4);
            moving = p;
          } else if (i.at === "board" && !k.land) {
            const q = ease(clamp(i.p)),
              e = spot(k.at),
              m = V.add(V.mix(desk, e, 0.45), [-1.1, 0, 0.35]),
              p = V.mix(V.mix(desk, m, q), V.mix(m, e, q), q);
            sheet(p, V.mix(UP, Z, q), V.mix(OUT, FLAT, q), 1, PAPER, Math.sin(Math.PI * q) * 0.35 - crook(k) * q);
            moving = p;
          }
          if (!k.land) continue;
          // tags and cards are slapped on, then stay as paint
          const q = s.t - k.land,
            e = spot(k.at),
            slap = (from: number, u: number, v: number, w: number, h: number, col: V3) => {
              const z = clamp((q - from) / 0.16);
              if (z <= 0 || z >= 1 || c.reduced) return;
              const g = mix(1.5, 1, z);
              c.boxes.box([e[0] - 0.45 * (1 - z), e[1] - u, e[2] - v], [0.012, w * g, h * g], col, 0.3);
            };
          if (k.land > 0) {
            i.labels.forEach((l) => slap(0.08, 0, TAGZ, W + 0.04, 0.15, (TAG[l] ?? TAG.bug).col));
            i.asks.forEach((_, j) => slap(0.33 + j * 0.18, cardAt(j)[0], cardAt(j)[1], 0.56, 0.12, CARD));
          }
          if (k.wool > 0) wool(k, k.wool);
        }
        for (const f of falling) {
          f.t += dt;
          const q = f.t;
          sheet([f.p[0] - 0.25 - q * 0.35, f.p[1] + Math.sin(q * 5) * 0.3, f.p[2] - q * q * 0.9 - q * 0.2], [Math.sin(q * 4) * 0.9, 0.2, 1], FLAT, 1, PAPER, Math.sin(q * 5) * 0.6);
        }
        while (falling.length && falling[0].t > 1) falling.shift();

        // ---- the torch goes over what's open already, and stops where it has seen this before
        const busy = [...s.issues].reverse().find((i) => i.step === "comparing" || i.step === "reading"),
          open = [...kept.values()].filter((k) => k.land).sort((p, q) => p.at - q.at);
        if (busy && open.length) {
          const same = busy.kind === "repeat",
            f = busy.step === "comparing" ? (c.reduced ? 0 : (t * 5.5) % open.length) : 0,
            k = busy.step === "comparing" ? open[Math.floor(f)] : same ? open[0] : null;
          if (k) {
            const p = spot(k.at),
              hot = busy.step === "reading";
            const x = p[0] - 0.035,
              g: V3 = hot ? [1, 0.16, 0.06] : [1, 0.85, 0.5];
            for (const q of [-1, 1]) {
              c.boxes.box([x, p[1] + q * (W / 2 + 0.03), p[2]], [0.02, 0.035, H + 0.1], g, 2.4);
              c.boxes.box([x, p[1], p[2] + q * (H / 2 + 0.03)], [0.02, W + 0.1, 0.035], g, 2.4);
            }
            c.sprites.put([x - 0.05, p[1], p[2]], 0.85, hot ? [1, 0.3, 0.12] : [1, 0.86, 0.55], 0.3);
            moving ??= p;
          }
        }
        // the reading lamp leans in while the model reads
        if (top) {
          const L = a.lamp as V3;
          c.sprites.put(L, 0.34, [0.8, 1, 0.7], top.step === "reading" ? 0.9 : 0.45);
          c.sprites.put(V.add(desk, V.mul(OUT, 0.06)), 0.75, [1, 0.9, 0.6], top.step === "reading" ? 0.28 + (c.reduced ? 0 : 0.08 * Math.sin(t * 7)) : 0.12);
        }
        if (on) for (const p of [...(a.bulbs as V3[]), ...(a.top as V3[])]) c.sprites.put(p, 0.17, [1, 0.62, 0.25], 0.5 * A);

        // ---- the man with the torch
        const last = s.issues[s.issues.length - 1],
          state = `${last.id}${last.step}${kept.get(last.id)?.land ? 1 : 0}`,
          first = [...kept.values()].find((k) => k.land && k.i !== last);
        clock = t;
        // while it's compared he shines along what's open already
        if (heard && state !== heard && last.step === "comparing" && first) {
          back();
          man.do([point(spot(1), 1.2), down]);
        }
        if (heard && state !== heard && last.step === "done" && kept.get(last.id)?.land) {
          const p = spot(kept.get(last.id)!.at);
          back();
          if (last.kind === "clear") {
            // a hand up to the street: this one is in order
            man.do([point(p, 0.5, () => man.nod()), down, { to: V.add(chest, [-0.3, 0.24, 0.14]), side: "L", look: [-3, 51.9, 1.6], hold: 1.1 }, { to: null, side: "L" }]);
            c.sound.play("arrive");
          } else if (last.kind === "repeat") {
            // this one, and the one it repeats
            man.do([
              point(p, 0.7),
              point(spot(0), 0.1, () => (beam.till = clock + 2.4)),
              { to: V.add(aim(spot(0)), [-0.3, 0, 0.12]), side: "L", look: spot(0), hold: 1.2, then: () => man.nod() },
              { to: null, side: "L" },
              down,
            ]);
            c.sound.play("known");
          } else if (last.kind === "thin") {
            man.do([point(p, 0.9), down, { to: chin, side: "L", look: p, hold: 1.6 }, { to: null, side: "L" }]);
            c.sound.play("known");
          } else if (last.kind === "unclear") {
            man.do([
              { to: [p[0] - 0.03, p[1] - 0.22, p[2] - 0.2], side: "L", go: by(p), look: p, hold: 0.4 },
              { to: chin, side: "L", look: p, hold: 2.2 },
              { to: null, side: "L", go: null, pace: 0.6 },
            ]);
          }
          else c.sound.play("known");
        }
        heard = state;
        beam.on += ((clock < beam.till ? 1 : 0) - beam.on) * Math.min(1, dt * 7);
        if (beam.on > 0.02) {
          c.sprites.put([beam.p[0] - 0.08, beam.p[1], beam.p[2]], 0.8, [1, 0.86, 0.55], 0.5 * beam.on);
          // the glass of the torch, which goes with his right forearm
          const M = man.bones.subarray(128, 144),
            tip = [0, 1, 2].map((k) => M[k] * 0.142 + M[4 + k] * 0.52 + M[8 + k] * 1.2 + M[12 + k]) as V3;
          c.sprites.put(tip, 0.16, [1, 0.92, 0.7], 0.9 * beam.on);
        }
        man.look(moving ?? (top ? desk : null));
      },
      light(ch) {
        if (ch === "B") return B < 0.01 ? 0 : B;
        const p = c.power();
        if (p.on) return p.since < 0.7 && p.since > 0 && !c.reduced ? (Math.sin(p.since * 40) > 0 ? 0.7 : 0.1) : 1;
        return 0.0001;
      },
      lamps: () =>
        c.power().on
          ? [
              [
                [3.55, 52.0, 2.5],
                [2.4, 1.5, 0.75],
              ],
              [
                [3.55, 55.0, 2.5],
                [2.4, 1.5, 0.75],
              ],
            ]
          : [
              [
                [3.1, 52.4, 1.8],
                [1.5 * B, 1.55 * B, 1.45 * B],
              ],
            ],
      hits(): Hit[] {
        const one = spot(0);
        return [
          { id: "clear", p: a.slot, r: 0.55 },
          { id: "repeat", p: one, r: 0.42 },
          { id: "thin", p: desk, r: 0.45 },
          { id: "unclear", p: [3.85, 50.3, 1.2], r: 0.7 },
        ];
      },
      dispose() {
        board.free();
        onDesk.free();
      },
    };
  },
};

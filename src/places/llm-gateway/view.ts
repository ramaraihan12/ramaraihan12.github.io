import type { Ctx, Hit, PlaceView, ViewModule } from "@/world/view";
import { clamp, ease, mix, V, type V3 } from "@/world/math";
import type { Provider, Request, State } from "./sim";
/**
 * What you see is the sim's state and nothing else:
 *   four coloured lines leave the roof, one per provider, tried from left to right
 *   each request = a card from a telephone to the board, then a light on the line it went out on
 *   the plug sits in the line being used. Cut line 1 and it tries three times, then moves over
 *   five lamps under each telephone = what its key has left, the pigeonholes = the cache, the paper strip = the cost log
 */
const LINES: Provider[] = ["openai", "gemini", "anthropic", "ollama"],
  C: V3[] = [
    [1, 0.56, 0.03],
    [0.03, 0.55, 0.42],
    [1, 0.09, 0.03],
    [0.42, 0.25, 0.95],
  ],
  PAPER: V3 = [0.86, 0.8, 0.62],
  KEYS = { "your app": 0, "shop app": 1 } as const,
  KEYC: V3[] = [
    [0.9, 0.55, 0.06],
    [0.85, 0.83, 0.76],
  ],
  RED: V3 = [1, 0.06, 0.03],
  N = 16,
  M = 10;
export const view: ViewModule = {
  stop: {
    eye: [-2.75, 26.0, 1.42],
    at: [4.2, 28.45, 2.52],
    w: 7.7,
    h: 5.9,
    phone: { eye: [-2.9, 26.3, 1.45], at: [4.2, 28.12, 2.6], w: 7.1, h: 5.3 },
  },
  tint: { A: [1.22, 1.24, 1.16], B: [2.1, 1.2, 0.5] },
  create(c: Ctx): PlaceView {
    const a = c.anchors,
      ins = a.ins as V3[],
      far = a.far as V3[],
      jack = a.jack as V3[],
      lamp = a.lamp as V3[],
      pipe = a.pipe as V3[],
      phone = a.phone as V3[],
      hole = a.hole as V3,
      desk = a.desk as V3,
      cache = a.cache as V3,
      tape = a.tape as V3,
      st = () => c.sim()?.state as State | undefined,
      S = c.boxes;
    // out of the wall is -x here, and "left" on the picture is +y
    const seg = (p: V3, q: V3, r: number, col: V3, e = 0) => {
      const d = V.sub(q, p),
        x = V.norm(V.cross(Math.abs(d[2]) > Math.hypot(d[0], d[1]) * 3 ? [1, 0, 0] : [0, 0, 1], d));
      S.put(V.mul(x, r), V.mul(V.norm(V.cross(d, x)), r), V.mul(d, 1.04), V.mix(p, q, 0.5), col, e);
    };
    const span = (i: number, t: number): V3 => {
      const p = V.mix(ins[i], far[i], t);
      p[2] -= 0.5 * 4 * t * (1 - t);
      return p;
    };
    // ---- line 1, once it is cut: a loose end over the front, and the rest falling away behind the roofs
    const top = ins[0],
      L = 4.15 / (N - 1);
    const home = (i: number) => span(0, (i * L) / V.len(V.sub(far[0], top)));
    let P = Array.from({ length: N }, (_, i) => home(i)),
      O = P.map((p) => [...p] as V3),
      was = true,
      join = 1,
      gone = 9,
      sparkT = 0,
      sparkAt: V3 = [...top];
    const op = c.person("operator"),
      who = c.person("caller"),
      note: V3 = [tape[0] + 0.34, tape[1] + 0.06, tape[2] + 0.27],
      stand = a.stand as V3,
      /** between the first two lines, with both sockets in reach: her place while line 1 is cut */
      mid: V3 = [stand[0] - 0.05, jack[1][1] + 0.5, 0];
    let hands = false,
      /** where her hand sits on the plug, wherever that is by now */
      held: V3 = jack[0],
      place: V3 | null = null;
    op.habits([
      () => [
        { to: note, side: "R", hold: 1.4, look: note },
        { to: null, side: "R" },
      ],
      () => [
        // feels whether the first plug sits tight. A hand at her headset hid her face
        { to: V.add(jack[0], [-0.2, 0.03, 0.02]), side: "L", hold: 0.3, look: jack[0], pace: 0.85 },
        { to: V.add(jack[0], [-0.17, 0.03, 0.05]), side: "L", hold: 0.5, look: jack[0], pace: 1.4 },
        { to: null, side: "L" },
      ],
    ]);
    // the caller has one hand free: it winds the cord, taps the sill, and waves a word along
    const cord: V3 = [phone[1][0] - 0.16, phone[1][1] - 0.2, phone[1][2] - 0.1],
      sill: V3 = [phone[1][0] - 0.1, phone[1][1] - 0.28, phone[1][2] - 0.26];
    who.habits([
      () => [
        { to: cord, side: "L", hold: 0.35, look: cord },
        { to: V.add(cord, [0, 0.05, 0.05]), side: "L", hold: 0.3, pace: 1.6 },
        { to: V.add(cord, [-0.05, 0, 0.02]), side: "L", hold: 0.3, pace: 1.6 },
        { to: null, side: "L" },
      ],
      () => [
        ...[0, 1, 2].flatMap(() => [
          { to: sill, side: "L" as const, hold: 0.06, pace: 2.4 },
          { to: V.add(sill, [0, 0, 0.09]), side: "L" as const, hold: 0.06, pace: 2.4 },
        ]),
        { to: null, side: "L", then: () => who.nod() },
      ],
    ]);
    const spark = (p: V3, s = 0.5) => {
      sparkAt = [...p];
      sparkT = s;
    };
    const loose = (dt: number, up: boolean) => {
      if (up !== was) {
        was = up;
        c.sound.play(up ? "plug" : "cut");
        if (up) join = 0;
        else {
          gone = 0;
          P = Array.from({ length: N }, (_, i) => home(i));
          // it whips back toward the street
          O = P.map((p, i) => V.sub(p, V.mul([-0.05, 0.012, 0.012], Math.min(1, i / 9))));
          spark(P[N - 1], 0.6);
          op.glance([2.6, top[1], 4.6], 1.5);
          who.glance([2.6, top[1], 4.6], 1.9);
        }
      }
      gone += dt;
      if (up) {
        join = Math.min(1, join + dt * 1.8);
        for (let i = 0; i < N; i++) P[i] = V.mix(P[i], home(i), join >= 1 || c.reduced ? 1 : ease(join) * 0.3);
        return;
      }
      if (c.reduced) {
        for (let i = 0; i < N; i++) P[i] = [top[0] - 0.52, top[1] + 0.03 * Math.sin(i), top[2] - i * L];
        P[0] = [...top];
        return;
      }
      const h = Math.min(dt, 0.033) / 3;
      for (let k = 0; k < 3; k++) {
        for (let i = 1; i < N; i++) {
          const v = V.mul(V.sub(P[i], O[i]), 0.9945);
          O[i] = [...P[i]];
          P[i] = V.add(P[i], v);
          P[i][2] -= 9.8 * h * h;
          // the canopy's edge and the rack keep it on the street side
          const lim = P[i][2] < top[2] - 0.12 ? 3.36 : 9;
          if (P[i][0] > lim) P[i][0] = mix(P[i][0], lim, 0.35);
        }
        for (let q = 0; q < 8; q++) {
          P[0] = [...top];
          for (let i = 0; i < N - 1; i++) {
            const d = V.sub(P[i + 1], P[i]),
              l = V.len(d) || 1,
              m = V.mul(d, ((l - L) / l) * 0.5);
            P[i] = V.add(P[i], m);
            P[i + 1] = V.sub(P[i + 1], m);
          }
        }
      }
    };
    // ---- things that settle into place
    const glow = [0, 0, 0, 0],
      bad = [0, 0, 0, 0];
    let plug = 0,
      slide = 0,
      tug = 0,
      out = 0,
      arm = 0,
      B = 0,
      live = 1,
      rest = 0,
      known = -1,
      lit = false,
      asked = false,
      rows = 0,
      roll = 1,
      limited = 0,
      stopT = 0,
      hit = -1,
      hitT = 0,
      away = 0;
    const perch = [0.13, 0.2, 0.42, 0.62, 0.7].map((f): V3 => {
      const p = V.mix(ins[0], ins[3], f);
      return [p[0], p[1], p[2] - 0.145];
    });
    const began = new Map<number, { key: string; t: number }>(),
      drips = Array.from({ length: c.reduced ? 0 : c.small ? 7 : 15 }, (_, i) => ({
        u: (i + 0.5 + Math.sin(i * 7.3) * 0.35) / 15,
        t: (i * 0.377) % 1,
      }));
    const hop = (p: V3, q: V3, t: number, h = 0.3): V3 => {
      const o = V.mix(p, q, ease(clamp(t)));
      o[2] += h * 4 * clamp(t) * (1 - clamp(t));
      return o;
    };
    const card = (p: V3, k: number, w = 1) => {
      S.box(p, [0.012, 0.2 * w, 0.13 * w], PAPER, 0.35);
      S.box([p[0] - 0.008, p[1], p[2] + 0.035 * w], [0.008, 0.2 * w, 0.035 * w], KEYC[k], 0.5);
    };
    /** a light on line i: 0 at the board, 1 at the roof, 2 out of sight. A cut line ends in the loose end. */
    const onLine = (i: number, v: number, s: State): V3 => {
      if (v < 1)
        return v < 0.45
          ? V.mix(jack[i], pipe[i], v / 0.45)
          : V.mix([pipe[i][0] - 0.6, ins[i][1], 3.96], ins[i], (v - 0.45) / 0.55);
      if (i || s.lines[0].up) return span(i, (v - 1) * 0.75);
      const f = clamp(v - 1) * (N - 1),
        q = Math.min(N - 2, Math.floor(f));
      return V.mix(P[q], P[q + 1], f - q);
    };
    const bead = (p: V3, col: V3, k = 1) => {
      S.box(p, [0.075, 0.075, 0.075], V.mix(col, [1, 1, 1], 0.45), 4);
      c.sprites.put(p, 0.26 * k, col, 1.1);
    };
    return {
      step(dt, t) {
        const s = st(),
          up = s ? s.lines[0].up : true;
        loose(dt, up);
        // ---- the four lines into the evening
        const n = c.small ? 6 : M;
        for (let i = 0; i < 4; i++) {
          const e = 0.1 + glow[i] * 1.1;
          if (i === 0 && !(up && join >= 1)) {
            for (let j = 0; j < N - 1; j++) seg(P[j], P[j + 1], 0.034, C[0], 0.12 + glow[0] * 0.4);
            const f = up ? 1 - join : clamp(gone / 0.9);
            if (f < 1)
              for (let j = 2; j < n; j++) {
                const q = (k: number): V3 => {
                  const p = span(0, k / n);
                  p[2] -= f * f * 9 * (1 - k / n);
                  return p;
                };
                seg(q(j), q(j + 1), 0.034, C[0], 0.1);
              }
          } else for (let j = 0; j < n; j++) seg(span(i, j / n), span(i, (j + 1) / n), 0.034, C[i], e);
        }
        if (!s) return;
        // ---- what each request is doing
        const seen = new Set<number>();
        let to = -1;
        for (let i = 0; i < 4; i++) {
          glow[i] = Math.max(0, glow[i] - dt * 2.6);
          bad[i] = Math.max(0, bad[i] - dt * 2.2);
        }
        const draw = (r: Request) => {
          const k = KEYS[r.key],
            mark = r.status + r.attempts.length;
          let b = began.get(r.id);
          if (!b || b.key !== mark) {
            if (b && r.attempts.length && r.status !== "answered" && !r.attempts[r.attempts.length - 1].ok) {
              const l = LINES.indexOf(r.attempts[r.attempts.length - 1].provider);
              if (Number(b.key.slice(-1)) < r.attempts.length) {
                bad[l] = 1;
                spark(l === 0 && !s.lines[0].up ? P[N - 1] : ins[l]);
                c.sound.play("cut");
              }
            }
            if (r.status === "answered") c.sound.play(r.cache === "hit" ? "known" : "arrive");
            began.set(r.id, (b = { key: mark, t: s.t }));
          }
          seen.add(r.id);
          const e = s.t - b.t,
            from: V3 = [phone[k][0], phone[k][1], phone[k][2] + 0.1],
            tray: V3 = [desk[0], desk[1], desk[2] + 0.16 + 0.02 * (r.id % 5)],
            box = (id: number): V3 => {
              const q =
                Math.max(
                  0,
                  s.cache.findIndex((x) => x.key === r.key && x.prompt === r.prompt),
                ) || id;
              return slot(q);
            };
          if (r.at === "desk") return card(hop(from, tray, r.p), k);
          if (r.at === "cache") return card(hop(tray, box(0), r.p, 0.15), k, 0.9);
          const l = LINES.indexOf(r.at as Provider);
          if (l >= 0) {
            if (to < 0 || r.key === "your app") to = l;
            const first = r.attempts.filter((x) => x.provider === LINES[l]).length === 0 && r.status === "trying";
            // the first try starts with the card's way to the board, later ones start from the plug
            if (first && r.p < 0.75) {
              const a0 = r.from === "desk" ? tray : jack[LINES.indexOf(r.from as Provider)];
              return card(hop(a0, [jack[l][0] - 0.12, jack[l][1], jack[l][2]], r.p / 0.75, 0.12), k, 0.85);
            }
            if (r.status !== "trying") return;
            glow[l] = Math.max(glow[l], 0.9);
            const go = first ? e - 0.3 : e,
              live = s.lines[l].up,
              v = live ? clamp(go / 0.3) + clamp((go - 0.3) / 0.35) : clamp(go / 0.2) + clamp((go - 0.2) / (first ? 0.15 : 0.28));
            if (v > 0 && v < 1.98) bead(onLine(l, v, s), C[l]);
            return;
          }
          // on the way back to the telephone, or turned away
          if (r.status === "limited") {
            const p = hop(tray, from, r.p, 0.42);
            S.box(p, [0.014, 0.2, 0.13], [0.9, 0.12, 0.08], 0.9);
            return;
          }
          const done = r.attempts[r.attempts.length - 1],
            i = done?.ok ? LINES.indexOf(done.provider) : -1;
          if (i < 0) return card(hop(box(0), from, r.p, 0.25), k);
          glow[i] = 1;
          if (e < 0.3) bead(onLine(i, 1.7 * (1 - e / 0.3), s), C[i], 1.25);
          else if (r.p < 1 || e < 0.75) card(hop([jack[i][0] - 0.1, jack[i][1], jack[i][2]], from, (e - 0.28) / 0.4, 0.3), k);
        };
        const slot = (q: number): V3 => [cache[0], cache[1] + 0.22 * (q % 4), cache[2] + 0.276 * (4 - Math.floor(q / 4))];
        s.requests.forEach(draw);
        for (const id of began.keys()) if (!seen.has(id)) began.delete(id);
        // ---- the plug and its cord
        const mine = s.requests.find((r) => LINES.includes(r.at as Provider) && (r.key === "your app" || to >= 0)),
          waits = mine?.status === "waiting",
          last = s.keys[0].last;
        if (to < 0) to = Math.max(0, LINES.indexOf(last as Provider));
        const apart = Math.abs(to - plug),
          // it waits in its socket until her hand is on it
          grip = hands && op.there("L");
        const pull = !grip ? 0 : apart > 0.06 ? 0.22 : waits ? 0.15 : 0;
        if (c.reduced) [plug, out] = [to, pull];
        else {
          tug += ((pull - out) * 70 - tug * 16) * dt;
          out += tug * dt;
          slide += ((grip && out > 0.1 ? (to - plug) * 18 : 0) - slide * 8.5) * dt;
          plug += slide * dt;
        }
        const i0 = Math.min(2, Math.floor(plug)),
          at = V.mix(jack[i0], jack[i0 + 1], plug - i0),
          shake = waits && grip && !c.reduced ? Math.sin(t * 46) * 0.008 : 0,
          tip: V3 = [at[0] - 0.02 - out, at[1] + shake, at[2]],
          bodyC: V3 = [tip[0] - 0.13, tip[1], tip[2] - 0.012];
        S.box([tip[0] - 0.01, tip[1], tip[2]], [0.12, 0.055, 0.055], [0.7, 0.5, 0.18], 0.15);
        S.box(bodyC, [0.17, 0.12, 0.12], C[Math.round(plug)], 0.35 + glow[Math.round(plug)] * 0.4);
        S.box([bodyC[0] - 0.1, bodyC[1], bodyC[2] - 0.004], [0.05, 0.08, 0.08], [0.03, 0.03, 0.035]);
        let prev: V3 = [bodyC[0] - 0.12, bodyC[1], bodyC[2] - 0.01];
        for (let q = 1; q <= 9; q++) {
          const f = q / 9,
            g = 1 - f,
            p: V3 = [
              g * g * (bodyC[0] - 0.12) + 2 * f * g * (bodyC[0] - 0.36) + f * f * hole[0],
              g * g * bodyC[1] + 2 * f * g * mix(bodyC[1], hole[1], 0.25) + f * f * hole[1],
              g * g * bodyC[2] + 2 * f * g * (hole[2] - 0.12) + f * f * hole[2],
            ];
          seg(prev, p, 0.034, [0.05, 0.035, 0.04]);
          prev = p;
        }
        // ---- a lamp over each line: its colour, brighter in use, red when a try fails
        for (let i = 0; i < 4; i++) {
          const dead = i === 0 && !up,
            col = bad[i] > 0.02 ? V.mix(C[i], RED, clamp(bad[i] * 3)) : dead ? RED : C[i],
            v =
              bad[i] > 0
                ? 0.6 + bad[i] * 2.4
                : dead
                  ? (c.reduced || t % 1.1 < 0.55 ? 0.8 : 0.08) * live
                  : 0.2 * live + glow[i] * 2.2,
            p = lamp[i];
          for (const [w, h] of [
            [0.21, 0.13],
            [0.13, 0.21],
            [0.18, 0.18],
          ])
            S.box([p[0] - 0.012, p[1], p[2]], [0.03, w, h], V.mul(col, 0.4), v);
          c.sprites.put(
            [p[0] - 0.05, p[1], p[2]],
            0.24 + 0.16 * glow[i] + bad[i] * 0.16,
            col,
            Math.max(0, 0.02 + 0.08 * live + (v - 0.2 * live) * 0.4),
          );
        }
        // ---- what each key has left
        s.keys.forEach((k, j) => {
          for (let q = 0; q < k.limit; q++) {
            const on = q < k.left,
              p: V3 = [a.tokens[j][0] - 0.01, a.tokens[j][1] + (2 - q) * 0.075, a.tokens[j][2]];
            S.box(
              p,
              [0.03, 0.05, 0.045],
              on ? [0.35, 1, 0.35] : [0.16, 0.03, 0.02],
              on ? 0.02 + 1.48 * live : k.left ? 0.05 : 1.3 * stopT,
            );
          }
        });
        // ---- the signal by the tray: down and red when a key is over its limit
        if (s.totals.limited !== limited) {
          if (s.totals.limited > limited) {
            stopT = 1;
            c.sound.play("known");
          }
          limited = s.totals.limited;
        }
        stopT = Math.max(0, stopT - dt * 0.55);
        arm += ((stopT > 0.05 ? 0 : 1) - arm) * (c.reduced ? 1 : Math.min(1, dt * 12));
        const post: V3 = [desk[0] + 0.05, desk[1], desk[2]],
          an = arm * 1.1,
          head: V3 = [post[0] - 0.02, post[1], post[2] + 0.5];
        S.box([post[0], post[1], post[2] + 0.27], [0.03, 0.03, 0.54], [0.75, 0.73, 0.66]);
        S.put(
          [0.016, 0, 0],
          V.mul([0, Math.cos(an), Math.sin(an)], 0.34),
          V.mul([0, -Math.sin(an), Math.cos(an)], 0.075),
          V.add(head, V.mul([0, Math.cos(an), Math.sin(an)], 0.15)),
          stopT > 0.05 ? [0.95, 0.08, 0.05] : [0.8, 0.78, 0.7],
          stopT > 0.05 ? 0.9 : 0.05,
        );
        S.box([head[0] - 0.02, head[1], head[2]], [0.04, 0.08, 0.08], stopT > 0.05 ? RED : [0.2, 1, 0.35], 1.4);
        // ---- remembered answers
        hitT = Math.max(0, hitT - dt);
        const hits = s.requests.find((r) => r.at === "cache" || (r.cache === "hit" && r.status === "answered" && r.p < 0.5));
        if (hits) {
          hit = s.cache.findIndex((x) => x.key === hits.key && x.prompt === hits.prompt);
          hitT = 0.7;
        }
        s.cache.forEach((x, q) => {
          const p = slot(q),
            on = q === hit && hitT > 0;
          S.box([p[0] + 0.02, p[1], p[2] + 0.0], [0.03, 0.15, 0.15], on ? [1, 0.85, 0.5] : PAPER, on ? 1.6 : 0.05);
          S.box([p[0] + 0.004, p[1], p[2] + 0.045], [0.01, 0.15, 0.035], KEYC[KEYS[x.key]], on ? 1.4 : 0.06);
          if (on) c.sprites.put([p[0] - 0.06, p[1], p[2]], 0.34, [1, 0.75, 0.35], 1.0 * Math.min(1, hitT * 3));
        });
        // ---- the cost log: one row per answer, in the colour of the line that gave it
        if (s.totals.logged !== rows) {
          if (rows) roll = 0;
          rows = s.totals.logged;
        }
        roll = c.reduced ? 1 : Math.min(1, roll + dt * 3.5);
        const have = s.log.length,
          len = 0.1 + 0.078 * (have - 1 + roll);
        S.box([tape[0] + 0.004, tape[1], tape[2] - len / 2], [0.006, 0.27, len], PAPER, 0.16);
        s.log.forEach((r, q) => {
          const z = tape[2] - 0.055 - 0.078 * (have - 2 - q + roll);
          if (z > tape[2] - 0.01) return;
          const col: V3 = r.provider ? C[LINES.indexOf(r.provider)] : [0.3, 0.3, 0.3];
          S.box([tape[0] - 0.002, tape[1] + 0.055, z], [0.006, 0.12, 0.04], col, 0.3);
          S.box([tape[0] - 0.002, tape[1] - 0.07, z], [0.006, 0.08, 0.014], [0.12, 0.12, 0.15]);
        });
        // ---- five sparrows on the rack; the bang sends them off, and they come back once it is quiet
        away = Math.max(0, Math.min(1, away + (up ? -dt * 0.5 : dt * 0.75)));
        for (let i = 0; i < 5; i++) {
          const f = c.reduced ? (away > 0.5 ? 1 : 0) : clamp(away * 1.5 - i * 0.09);
          if (f >= 1) continue;
          const b0 = perch[i],
            hopping = c.reduced ? 0 : Math.max(0, Math.sin(t * 1.3 + i * 2.1) - 0.93) * 0.4,
            p: V3 = [b0[0] - f * 3 - f * f * 5, b0[1] + f * (i - 1) * 2.6, b0[2] + 0.055 + hopping + f * 2.4 + f * f * 2.5],
            yaw = (i % 2 ? 0.7 : -0.5) + f * 2 + (c.reduced ? 0 : Math.round(Math.sin(t * 0.6 + i * 3)) * 0.5),
            col: V3 = [0.09, 0.06, 0.045],
            flap = f > 0 ? Math.sin(t * 38 + i) * 0.09 : 0;
          S.box(p, [0.075, 0.14, 0.075], col, 0, yaw);
          S.box(
            [p[0] - Math.sin(yaw) * 0.075, p[1] + Math.cos(yaw) * 0.075, p[2] + 0.05],
            [0.055, 0.06, 0.055],
            [0.16, 0.1, 0.07],
            0,
            yaw,
          );
          S.box([p[0] + Math.sin(yaw) * 0.1, p[1] - Math.cos(yaw) * 0.1, p[2] - 0.005], [0.03, 0.1, 0.02], col, 0, yaw);
          if (f > 0) S.box([p[0], p[1], p[2] + 0.03 + flap * 0.5], [0.3, 0.07, 0.015 + Math.abs(flap)], col, 0, yaw);
        }
        // ---- the operator: her hand is on the plug while your question is out or a line has to change, and she notes the
        // answer on the strip. She stays at the board for a moment, in case the next question is right behind
        const work = waits || apart > 0.06 || out > 0.05 || s.requests.some((r) => r.key === "your app" && r.status === "trying"),
          base = up && to === 0 && plug < 0.3 ? null : mid,
          spot = hands && place ? mid : base; // no walking off with a hand on the plug
        rest = work ? 0 : rest + dt;
        const free = hands || lit || !asked, // not while she's off to light the lantern
          busy = free && (work || (hands && rest < 0.6));
        held = [bodyC[0] - 0.05, bodyC[1] + 0.04, bodyC[2]];
        if (busy !== hands || (busy && spot !== place)) {
          hands = busy;
          place = spot;
          if (busy) op.do([{ to: () => held, side: "L", go: spot, look: () => jack[Math.round(plug)], pace: 0.9, hold: 60 }]);
          else
            op.do([
              { to: null, side: "L", go: base },
              { to: note, side: "R", hold: 0.7, look: note },
              { to: null, side: "R" },
            ]);
        }
        // line 1 is back: so is she
        if (!hands && place && !base && op.idle) {
          op.go(null, 0.8);
          place = null;
        }
        // a question she has seen before: the answer is in the pigeonholes
        const again = s.requests.find((r) => r.key === "your app" && r.cache === "hit");
        if (again && again.id !== known && free && !hands) {
          known = again.id;
          op.do([
            { to: V.add(spot ?? stand, [0.08, -0.55, 1.5]), side: "L", go: spot, look: slot(1), hold: 1.1 },
            { to: null, side: "L" },
          ]);
        }
        if (stopT > 0.98) op.glance(phone[0], 1.2);
        // ---- sparks where the line ends, and at the board when a try fails
        if (!up && !c.reduced && sparkT <= 0 && t % 2.3 < dt) spark(P[N - 1], 0.3);
        sparkT = Math.max(0, sparkT - dt);
        if (sparkT > 0 && !c.reduced) {
          const q = 0.5 - sparkT;
          c.sprites.put(sparkAt, 0.5, [1, 0.7, 0.35], sparkT * 3);
          for (let i = 0; i < (c.small ? 5 : 9); i++) {
            const w = i * 2.4;
            c.sprites.put(
              [
                sparkAt[0] + Math.cos(w) * q * (0.5 + (i % 3) * 0.4),
                sparkAt[1] + Math.sin(w) * q * (0.6 + (i % 2) * 0.5),
                sparkAt[2] + q * (0.5 + (i % 4) * 0.3) - q * q * 6,
              ],
              0.014,
              [1, 0.72, 0.3],
              6 * sparkT,
              2,
            );
          }
        }
        for (const d of drips) {
          d.t = (d.t + dt * 1.15) % 1;
          S.box(
            [3.38, mix(25.0, 31.2, d.u), 2.82 - 2.72 * d.t * d.t],
            [0.0035, 0.0035, 0.03 + d.t * 0.05],
            [0.55, 0.62, 0.7],
            0.03,
          );
        }
        const p = c.power();
        // dark with the rest of the street, until she has the lantern going
        if (p.on) lit = asked = false;
        else {
          if (!asked) {
            asked = true;
            if (p.since < 2.6 && !hands)
              op.do([
                { to: null, side: "L", go: null, look: a.flame },
                {
                  to: V.add(a.flame, [0, -0.07, -0.12]),
                  side: "R",
                  hold: 0.4,
                  pace: 0.85,
                  look: a.flame,
                  then: () => (lit = true),
                },
                { to: null, side: "R", go: base },
              ]);
          }
          if (p.since > 2.6 || c.reduced) lit = true;
        }
        live += ((p.on ? 1 : 0) - live) * Math.min(1, dt * 7);
        B += ((lit ? 1 : 0) - B) * Math.min(1, dt * 3);
        if (B > 0.05) c.sprites.put(a.flame, 0.36, [1, 0.62, 0.25], 0.8 * B);
      },
      light: (ch) =>
        ch === "B"
          ? B * (c.reduced ? 1 : 0.95 + 0.05 * Math.sin(performance.now() * 0.0087) * Math.sin(performance.now() * 0.0043))
          : c.power().on
            ? 1
            : 0,
      lamps: () => [
        B > 0.5
          ? [V.add(a.flame, [-0.25, -0.2, 0.25]), [1.5, 0.85, 0.35]]
          : [
              [4.6, 27.6, 2.6],
              [2.0, 2.0, 1.9],
            ],
        [
          [3.4, 28.4, 3.4],
          [0.9, 0.9, 0.9],
        ],
      ],
      hits(): Hit[] {
        const up = st()?.lines[0].up !== false,
          line: V3[] = up ? Array.from({ length: 7 }, (_, i) => span(0, i / 7)) : P;
        return [
          { id: up ? "cut" : "mend", line },
          { id: up ? "cut" : "mend", p: lamp[0], r: 0.2 },
          { id: "ask", p: V.add(phone[0], [0, 0, -0.18]), r: 0.24 },
          { id: "again", p: [cache[0], cache[1] + 0.3, cache[2] + 1.02], r: 0.36 },
          { id: "burst", p: V.mix(V.mix(lamp[2], lamp[3], 0.5), V.mix(jack[2], jack[3], 0.5), 0.5), r: 0.36 },
        ];
      },
      dispose() {},
    };
  },
};

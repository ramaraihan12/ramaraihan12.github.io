import { Loose, pose } from "@/world/loose";
import { clamp, ease, mix, V, type V3 } from "@/world/math";
import type { Ctx, Hit, PlaceView, ViewModule } from "@/world/view";
import type { Callback, State, Where } from "./sim";

/**
 * What you see is the sim's state and nothing else:
 *   a letter coming down the wire = a callback; the lens over the slot = its signature, green or red
 *   a pigeonhole = a stored callback; the eight pegs under it = the tries it has used
 *   the house next door = your app: lights out and shutter down while it is down
 *   the black tray = callbacks that used all eight tries, until someone turns the crank
 */
const LIT: V3 = [2.15, 1.5, 0.92],
  LANTERN: V3 = [2.5, 1.35, 0.55],
  STEEL: V3 = [0.055, 0.1, 0.105];
export const view: ViewModule = {
  stop: {
    eye: [2.75, 23.5, 1.15],
    at: [-4.45, 24.35, 2.4],
    w: 9.0,
    h: 5.0,
    phone: { eye: [2.9, 23.7, 1.25], at: [-4.45, 24.35, 2.32], w: 8.8, h: 5.0 },
  },
  tint: { A: [...LIT], B: [1.45, 1.7, 1.35] },
  create(c: Ctx): PlaceView {
    const a = c.anchors,
      st = () => c.sim()?.state as State | undefined,
      loose = new Loose(c, "webhook-inbox", 4200),
      slot: V3 = a.slot,
      [far, w1] = a.line as [V3, V3],
      near = V.mix(far, w1, 0.62),
      w0: V3 = [...far],
      [x0, x1] = a.across as [V3, V3],
      cells = a.cells as V3[],
      [t0, t1] = a.tray as [V3, V3],
      big = c.small ? 1.3 : 1.2;
    const sag = (p: V3, q: V3, s: number, t: number): V3 => {
      const v = V.mix(p, q, t);
      v[2] -= s * 4 * t * (1 - t);
      return v;
    };
    const cellOf = new Map<number, number>(),
      trayOf = new Map<number, number>(),
      take = (m: Map<number, number>, id: number, n: number) => {
        let i = m.get(id);
        if (i === undefined) {
          const used = new Set(m.values());
          for (i = 0; i < n - 1 && used.has(i); ) i++;
          m.set(id, i);
        }
        return i;
      };
    const spot = (k: Callback, w: Where): V3 => {
      if (w === "outside") return sag(w0, w1, 0.18, 0.18);
      if (w === "gate") return [slot[0] + 0.02, slot[1], slot[2] + 0.05];
      if (w === "app") return k.status === "delivered" ? a.hatch.inn : a.hatch.out;
      if (w === "dead letters") return V.mix(t0, t1, [0, 3, 6, 1.5, 4.5, 0.8, 5.2][take(trayOf, k.id, 7)] / 6);
      if (w === "turned away") return a.basket;
      return cells[take(cellOf, k.id, 8)];
    };
    type Drawn = { at: V3; yaw: number; roll: number; pitch: number; inn: number };
    const drawn = new Map<number, Drawn>();
    /** where a letter is on its way from one place to the next */
    const travel = (k: Callback): V3 => {
      const A = spot(k, k.from),
        B = spot(k, k.at),
        q = c.reduced ? 1 : k.p,
        e = ease(q);
      if (q >= 1) return B;
      if (k.from === "outside") {
        const s = clamp(q / 0.8);
        return s < 1 ? sag(w0, w1, 0.18, mix(0.18, 1, s)) : V.mix(w1, B, ease((q - 0.8) / 0.2));
      }
      if (k.at === "shelf" && k.from === "gate") return V.mix([A[0] - 0.28, A[1], A[2] - 0.1], B, e);
      if (k.at === "app" || k.from === "app") {
        // out of the pigeonhole, up to the wire, along it to the hatch; and the same way back
        const cell = k.at === "app" ? A : k.at === "shelf" ? B : cells[cellOf.get(k.id) ?? 3],
          u = k.at === "app" ? e : 1 - e,
          front: V3 = [cell[0] + 0.55, cell[1], cell[2] + 0.06];
        if (k.at === "dead letters") return V.mix(A, V.add(B, [0.12 * Math.sin(Math.PI * e), 0, 0.5 * Math.sin(Math.PI * e)]), e);
        if (u < 0.2) return V.mix(cell, front, u / 0.2);
        const l = sag(V.add(x0, [0.12, -0.2, -0.24]), a.hatch.out, 0.1, clamp((u - 0.42) / 0.58));
        return u < 0.42 ? V.mix(front, V.add(x0, [0.12, -0.2, -0.24]), (u - 0.2) / 0.22) : l;
      }
      if (k.at === "turned away") {
        const h: V3 = a.chute;
        return q < 0.45 ? V.mix([h[0] - 0.1, h[1], h[2] + 0.1], [h[0] + 0.22, h[1], h[2] - 0.12], q / 0.45) : V.mix([h[0] + 0.22, h[1], h[2] - 0.12], B, ((q - 0.45) / 0.55) ** 2);
      }
      return V.mix(A, V.add(B, [0.35 * Math.sin(Math.PI * e), 0, 0]), e);
    };
    let flap = 0,
      shut = st()?.app.up === false ? 1 : 0,
      B = 1 - shut,
      bump = 0,
      lens = 0,
      lensT = 0,
      crank = 0,
      took = 0,
      was: boolean | null = null,
      sent = -1,
      dark = 0,
      light = B,
      acks: number[] = [];
    const pak = c.person("postman"),
      bundle = c.part("bundle"),
      papers = (x: number, z: number) => (): V3 => V.add(pak.hand("R"), [0.03, x, z]),
      cap = (): V3 => V.add(pak.mouth(), [-0.02, -0.04, 0.17]),
      knob = (): V3 => {
        const o = a.crank as V3,
          r = -crank * crank * 13 + 0.6;
        return [o[0] + 0.08, o[1] - 0.18 * Math.sin(r), o[2] + 0.18 * Math.cos(r)];
      };
    // his own small jobs: he leafs through the letters, squares his cap, checks the crank
    pak.habits([
      () => [
        { to: papers(-0.05, 0.1), side: "L", look: papers(0, 0.04), hold: 0.35 },
        { to: papers(0.08, 0.13), side: "L", look: papers(0, 0.04), hold: 0.15, pace: 1.4 },
        { to: papers(-0.05, 0.1), side: "L", look: papers(0, 0.04), hold: 0.3, pace: 1.4 },
        { to: papers(0.09, 0.12), side: "L", look: papers(0, 0.04), hold: 0.5, pace: 1.4 },
        { to: null, side: "L" },
      ],
      () => [
        { to: cap, side: "L", hold: 0.45 },
        { to: null, side: "L" },
      ],
      () => [
        { to: knob, side: "L", look: knob, hold: 0.8 },
        { to: null, side: "L" },
      ],
    ]);
    const answered = new Set<number>(),
      tries = new Map<number, number>();
    return {
      step(dt, t) {
        const s = st(),
          S = c.boxes,
          pw = c.power();
        loose.begin();
        dark += ((pw.on || pw.since < 1.6 ? 0 : 1) - dark) * Math.min(1, dt * 2);
        const T = view.tint.A;
        for (let i = 0; i < 3; i++) T[i] = mix(LIT[i], LANTERN[i], dark);
        // the wires: from the street into the slot, and across to the app. The first one runs right past the stop next door,
        // so it's only let out once the camera is here
        const come = loose.eye ? ease(clamp((loose.eye[1] - 19.6) / 2.4)) : 0;
        for (let i = 0; i < 3; i++) w0[i] = mix(near[i], far[i], come);
        const pts = (p: V3, q: V3, d: number, n: number) => Array.from({ length: n + 1 }, (_, i) => sag(p, q, d, i / n));
        c.ropes.line(pts(V.add(w0, [0, 0, 0.2]), V.add(w1, [0, 0, 0.2]), 0.18, 10), 0.008, 0);
        c.ropes.line(pts(x0, V.add(x1, [0.06, 0, 0.34]), 0.1, 8), 0.008, 0);
        if (!s) return;
        const up = s.app.up;
        if (was !== null && was !== up) {
          c.sound.play(up ? "plug" : "cut");
          // he pushes his cap back at a shut shutter, and nods when it opens
          if (up) pak.nod();
          else pak.do([{ to: cap, side: "L", look: a.hatch.out, hold: 1.4, pace: 1.3 }, { to: null, side: "L" }]);
        }
        was = up;
        shut = c.reduced ? (up ? 0 : 1) : clamp(shut + (up ? -dt * 2.1 : dt * 3.6));
        const since = s.t - s.app.since,
          flick = !c.reduced && since < 0.45 && s.app.since > 0 ? (Math.sin(since * 70) > 0.1 ? 1 : 0.25) : 1;
        B += ((up ? 1 : 0) - B) * Math.min(1, dt * (up ? 5 : 11));
        if (B < 0.004) B = 0;
        light = B * (up ? flick : 1);
        bump = Math.max(0, bump - dt * 4);
        // the app's shutter comes down in slats
        const ha: V3 = a.hatch.a,
          hb: V3 = a.hatch.b,
          H = hb[2] - ha[2],
          n = 10,
          e = shut * shut * (3 - 2 * shut),
          sh = H / n;
        for (let i = 0; i < n; i++) {
          const z = hb[2] - e * H + (i + 0.5) * sh;
          if (z > hb[2] + 0.02) break;
          S.box([ha[0] + 0.015 + bump * 0.02 * Math.sin(i * 2 + t * 60), (ha[1] + hb[1]) / 2, z], [0.03, hb[1] - ha[1], sh * 0.84], i ? STEEL : [0.12, 0.13, 0.12]);
          S.box([ha[0] + 0.004, (ha[1] + hb[1]) / 2, z - sh * 0.46], [0.016, hb[1] - ha[1], sh * 0.14], [0.05, 0.08, 0.09]);
        }
        const red: V3 = [ha[0] + 0.1, hb[1] + 0.17, hb[2] - 0.18],
          on = !up && (c.reduced || t % 1.1 < 0.65);
        S.box(V.add(red, [-0.05, 0, 0]), [0.08, 0.1, 0.1], [0.12, 0.12, 0.12]);
        S.box(red, [0.03, 0.065, 0.065], up ? [0.1, 0.9, 0.4] : [1, 0.1, 0.05], up ? 2.2 : on ? 6 : 0.15);
        c.sprites.put(red, 0.3, up ? [0.2, 1, 0.5] : [1, 0.12, 0.06], up ? 0.18 : on ? 0.75 : 0);
        // the postman follows the letter that is on its way
        const flying = s.callbacks.find((k) => k.p < 1 && k.status !== "rejected") ?? s.callbacks.find((k) => k.status === "rejected");
        pak.look(flying ? (drawn.get(flying.id)?.at ?? null) : up ? null : a.hatch.out);
        const held = pak.hand("R");
        bundle.put([held[0] + 0.02, held[1], held[2] + 0.03], 0.3, -0.35);
        // the letters
        const live = new Set<number>();
        let mouth = 0;
        const L = s.callbacks;
        for (const k of L) {
          live.add(k.id);
          if (k.at !== "shelf" && k.at !== "app") cellOf.delete(k.id);
          if (k.at !== "dead letters" && k.from !== "dead letters") trayOf.delete(k.id);
          if (k.answeredAt !== null && !answered.has(k.id)) {
            answered.add(k.id);
            if (s.t - k.answeredAt < 0.3 && k.answeredAt > 0) {
              lens = k.signature === "good" ? 1 : -1;
              lensT = 1.5;
              if (lens > 0) acks.push(0);
              c.sound.play(lens > 0 ? "arrive" : "known");
            }
          }
          const m = k.attempts.length;
          if (m > (tries.get(k.id) ?? 0) && !k.attempts[m - 1].ok) {
            bump = 1;
            took = 1;
          }
          tries.set(k.id, m);
          const p = travel(k);
          let d = drawn.get(k.id);
          if (!d) drawn.set(k.id, (d = { at: [...p], yaw: 0, roll: 0, pitch: 0, inn: 0 }));
          const f = c.reduced ? 1 : 1 - Math.exp(-dt * 34),
            v = V.sub(p, d.at);
          d.at = V.mix(d.at, p, f);
          const moving = k.p < 1 && !c.reduced,
            air = moving && (k.at === "app" || k.from === "app" || k.from === "outside");
          const roll = k.at === "turned away" ? 0.55 : k.at === "dead letters" ? (((k.id * 37) % 11) - 5) * 0.045 : air ? clamp(v[1] * 1.6, -0.5, 0.5) : (((k.id * 29) % 7) - 3) * 0.02,
            pitch = k.at === "turned away" ? 0.5 : k.at === "dead letters" ? -0.22 : k.at === "gate" && !moving ? 0.9 : -0.08;
          d.roll += (roll - d.roll) * Math.min(1, dt * 12);
          d.pitch += (pitch - d.pitch) * Math.min(1, dt * 12);
          const gate = k.at === "gate" && (k.p > 0.8 || !moving);
          if (gate) mouth = 1;
          // half in, half out of the slot while its signature is read
          const at: V3 = gate ? [d.at[0] + 0.06, d.at[1], d.at[2]] : d.at,
            size = k.at === "dead letters" || k.at === "turned away" ? 0.92 : k.at === "app" && k.status === "delivered" ? mix(big, 0.8, ease(k.p)) : big;
          loose.put(k.source, pose(at, -Math.PI / 2, size, d.roll, d.pitch), k.status === "dead" ? 0.62 : 1);
          if (k.at === "dead letters" && k.p >= 1) S.box([at[0] + 0.03, at[1], at[2] + 0.02], [0.012, 0.47, 0.05], [0.02, 0.018, 0.02]);
          if (air) c.sprites.put(at, 0.42, k.from === "app" ? [1, 0.45, 0.18] : [1, 0.9, 0.7], 0.22);
          // eight pegs under its pigeonhole: a used try burns red, and the rail over them runs out until the next one goes
          const i = cellOf.get(k.id);
          if (i !== undefined && k.status !== "arriving" && k.status !== "checking") {
            const o = cells[i];
            for (let j = 0; j < 8; j++) {
              const used = j < k.tries - (k.status === "sending" ? 1 : 0),
                now = j === k.tries - 1 && k.status === "sending";
              S.box([o[0] + 0.175, o[1] + (j - 3.5) * 0.082, o[2] - 0.288], [0.02, 0.058, 0.058], used ? [1, 0.16, 0.05] : now ? [1, 0.8, 0.35] : [0.3, 0.22, 0.12], used ? 3.4 : now ? 3 : 0.12);
            }
            if (k.nextTryAt !== null && k.waitingSince !== null) {
              const r = clamp((k.nextTryAt - s.t) / (k.nextTryAt - k.waitingSince));
              S.box([o[0] + 0.185, o[1] - 0.33 * (1 - r), o[2] - 0.243], [0.012, 0.66 * r, 0.016], [1, 0.72, 0.25], 2.4);
            }
          }
        }
        for (const m of [drawn, cellOf, trayOf, tries]) for (const id of [...m.keys()]) if (!live.has(id)) m.delete(id);
        // knocking at a shut shutter
        took = Math.max(0, took - dt * 3.2);
        if (took > 0 && !c.reduced)
          for (let i = 0; i < 5; i++) {
            const q = 1 - took,
              r = i * 1.257 + s.t;
            c.sprites.put([ha[0] + 0.12 + q * 0.2, a.hatch.out[1] + Math.cos(r) * q * 0.4, a.hatch.out[2] + Math.sin(r) * q * 0.3], 0.04 + q * 0.07, [0.9, 0.7, 0.5], took * 0.7, 1, i * 0.3);
          }
        // the slot's flap, and the two lenses
        flap += (mouth - flap) * Math.min(1, dt * 16);
        const [f0, f1] = a.flap as [V3, V3],
          an = flap * 1.25,
          fh = 0.16;
        S.put([0, f1[1] - f0[1], 0], [Math.sin(an) * fh, 0, -Math.cos(an) * fh], [0.012, 0, 0], [f0[0] + (Math.sin(an) * fh) / 2, (f0[1] + f1[1]) / 2, f0[2] - (Math.cos(an) * fh) / 2], [0.36, 0.25, 0.09]);
        lensT = Math.max(0, lensT - dt);
        const reading = L.some((k) => k.status === "checking");
        [1, -1].forEach((g, i) => {
          const o = a.lens[i] as V3,
            lit = lensT > 0 && lens === g ? 1 : 0,
            col: V3 = g > 0 ? [0.12, 1, 0.35] : [1, 0.08, 0.04];
          S.box(o, [0.05, 0.2, 0.17], [0.06, 0.05, 0.05]);
          S.box(V.add(o, [0.03, 0, 0]), [0.02, 0.145, 0.12], lit ? col : reading ? [1, 0.75, 0.25] : V.mul(col, 0.12), lit ? 7 : reading ? 2.5 : 0.25);
          if (lit) c.sprites.put(V.add(o, [0.06, 0, 0]), 0.55, col, 0.9 * Math.min(1, lensT * 2));
        });
        // the sender's answer goes back up the wire
        acks = acks.map((q) => q + dt * 1.5).filter((q) => q < 1);
        for (const q of acks) {
          const p = V.add(sag(w0, w1, 0.18, 1 - q), [0, 0, 0.2]);
          S.box(p, [0.06, 0.06, 0.06], [0.3, 1, 0.45], 5);
          c.sprites.put(p, 0.3, [0.25, 1, 0.45], 0.9);
        }
        // the crank by the tray turns when they are sent again
        const jobs = L.reduce((x, k) => x + k.job - 1, 0);
        if (jobs > sent && sent >= 0) {
          crank = 1;
          pak.do([{ to: knob, side: "L", look: knob, hold: 0.9, pace: 2.4 }, { to: null, side: "L" }]);
          c.sound.play("till");
        }
        sent = jobs;
        crank = Math.max(0, crank - dt * 0.9);
        const o = a.crank as V3,
          r = -crank * crank * 13 + 0.6;
        S.put([0.02, 0, 0], [0, 0.03 * Math.cos(r), 0.03 * Math.sin(r)], [0, -0.2 * Math.sin(r), 0.2 * Math.cos(r)], [o[0], o[1] - 0.09 * Math.sin(r), o[2] + 0.09 * Math.cos(r)], [0.45, 0.31, 0.11]);
        S.box([o[0] + 0.05, o[1] - 0.18 * Math.sin(r), o[2] + 0.18 * Math.cos(r)], [0.1, 0.04, 0.04], [0.12, 0.05, 0.03]);
        const dead = L.some((k) => k.status === "dead");
        if (dead) c.sprites.put([o[0] + 0.05, o[1], o[2]], 0.4, [1, 0.7, 0.25], c.reduced ? 0.4 : 0.35 + 0.25 * Math.sin(t * 5));
        const A = V.mul(T, lamp());
        loose.lamps = [
          [[slot[0] + 0.55, 22.5, 2.05], V.mul(A, 1.5)],
          [[slot[0] + 0.7, 23.6, 3.6], V.mul(A, 1.3)],
          [[slot[0] + 0.55, 24.3, 1.4], V.mul(A, 0.9)],
          [[ha[0] + 0.1, 26.3, 1.9], [2.2 * light, 2.9 * light, 2.6 * light]],
        ];
      },
      light: (ch) => (ch === "A" ? lamp() : light),
      lamps: () => [
        [
          [-3.6, 22.6, 2.3],
          [2.0, 1.45, 0.95],
        ],
        [
          [-4.2, 26.4, 1.9],
          [1.6 * light, 2.1 * light, 1.9 * light],
        ],
      ],
      hits(): Hit[] {
        const s = st(),
          h = a.hatch;
        return [
          { id: s?.app.up === false ? "up" : "down", p: V.mix(h.a, h.b, 0.5), r: 0.85 },
          { id: "replay", p: a.crank, r: 0.3 },
          { id: "replay", p: V.mix(t0, t1, 0.5), r: 0.4 },
          { id: "send", p: slot, r: 0.5 },
          { id: "bad", p: a.basket, r: 0.42 },
        ];
      },
      draw: (d) => loose.draw(d),
      dispose: () => loose.dispose(),
    };
    function lamp() {
      return c.power().on ? 1 : 0.075 * dark;
    }
  },
};

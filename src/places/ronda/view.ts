import type { Ctx, Hit, PlaceView, ViewModule } from "@/world/view";
import { V, type V3 } from "@/world/math";
import { euler } from "@/world/rig";
/**
 * The end of the street. The watchmen keep an eye on the hill, where each of the 51 houses is one note.
 * A question on the wall and the man at the kentongan beats it: the houses that know something put their lights on.
 */
export const view: ViewModule = {
  stop: {
    eye: [1.7, 77.4, 1.5],
    at: [1.0, 87.2, 2.95],
    w: 8.6,
    h: 6.6,
    phone: { eye: [1.7, 77.2, 1.5], at: [1.0, 87.2, 2.85], w: 8.6, h: 6.6 },
  },
  tint: { A: [2.6, 1.42, 0.55], B: [0, 0, 0] },
  create(c: Ctx): PlaceView {
    const a = c.anchors,
      flame = a.flame as V3,
      coals = a.coals as V3,
      slit = a.slit as V3,
      lamp = a.satelamp as V3,
      watch = c.person("watch"),
      friend = c.person("friend"),
      seller = c.person("sate"),
      log = c.part("kentongan"),
      beater = c.part("beater"),
      hook = log.home(),
      grip = watch.meta?.rig?.j?.handR as V3 | undefined,
      up: V3 = V.add(slit, [-0.3, -0.3, 1]),
      hill: V3 = [26, 190, 24];
    let swing = 0,
      vs = 0,
      last = false,
      since = 1e9,
      near = 0,
      was = true,
      told = 9;
    const knock = () => {
      vs += 1.5;
      c.sound.play("kentongan");
    };
    // back a little, then to the slit: three beats, the last two close together
    const back = V.add(slit, [0.24, 0.02, 0.1]),
      beat = (pace: number, hold = 0.02) => [
        { to: back, side: "R" as const, pace, look: slit, hold: 0 },
        { to: slit, side: "R" as const, pace: pace * 1.7, look: slit, hold, then: knock },
      ],
      call = () =>
        watch.do([...beat(2.4, 0.16), ...beat(3.4), ...beat(3.4, 0.1), { to: null, side: "R", hold: 2.6, look: hill }]);
    // up to the step, not onto it
    watch.room = { x: [-0.38, 0.3], y: [-0.4, 0.4] };
    watch.habits([
      () => [{ to: null, side: "R", hold: 2.4, look: hill }],
      () => [{ to: null, side: "R", hold: 1.8, look: [1.5, 74, 1.4] }],
    ]);
    friend.habits([
      () => [{ to: null, side: "L", hold: 2.2, look: hill }],
      () => [{ to: null, side: "R", hold: 1.6, look: () => watch.mouth() }],
      () => [
        { to: V.add(friend.mouth(), [0.02, 0, -0.12]), side: "R", hold: 0.5 },
        { to: null, side: "R" },
      ],
    ]);
    // he fans the coals with short strokes, and now and then lets the smoke clear
    let fanT = 0;
    const fan = a.fan as V3,
      wave = (): V3 => {
        const k = Math.max(0, Math.min(1, Math.sin(fanT * 0.45) * 3 + 1.4));
        return V.add(fan, [Math.sin(fanT * 11) * 0.075 * k, 0.03, 0.05 + Math.cos(fanT * 11) * 0.03 * k]);
      };
    if (!c.reduced) seller.reach(wave, "R");
    seller.look(coals);
    return {
      step(dt, t) {
        near = 1;
        fanT += dt;
        const q = c.asked();
        if (q.on && (!last || q.since < since)) {
          if (!c.reduced) call();
          friend.glance(hill, 4);
        }
        last = q.on;
        since = q.since;
        // the street goes dark, or comes back: each of them notices in his own time
        const p = c.power();
        if (p.on !== was) {
          was = p.on;
          told = 0;
        }
        const now = (n: number, at: number) => told === n && p.since > at && !!++told;
        if (now(0, 0.6)) {
          if (p.on || c.reduced) watch.glance(up, 1.4, true);
          // the lantern is all they have now, so he turns it up; the beater stays in his other hand
          else
            watch.do([
              { to: null, side: "L", look: up, hold: 0.7 },
              { to: V.add(flame, [0.04, 0, 0.3]), side: "L", look: flame, hold: 1 },
              { to: null, side: "L", look: hill, hold: 1.2 },
            ]);
        }
        if (now(1, 1.4)) friend.glance(p.on ? up : flame, 1.7, true);
        if (now(2, 2)) seller.glance(up, 1.2, true);
        // the log hangs from its rope
        vs += (-swing * 26 - vs * 1.1) * dt;
        swing += vs * dt;
        const s = c.reduced ? 0 : swing * 0.24 + 0.012 * Math.sin(t * 0.8);
        log.set(euler(0, 0, -s), hook);
        if (grip) watch.onBone(8, grip, beater);
        // his fan: woven bamboo
        const h = seller.hand("R"),
          tip = Math.sin(fanT * 11 + 0.8) * 0.5;
        c.boxes.put(
          [0.24, 0.05, 0],
          [0, 0.012 * Math.sin(tip), 0.012],
          [-0.05 * tip, -0.24 * Math.cos(tip), 0.16 + 0.1 * Math.sin(tip)],
          V.add(h, [0, -0.12, 0.05]),
          [0.72, 0.54, 0.26],
        );
        const f = c.reduced ? 1 : 0.94 + 0.06 * Math.sin(t * 11) * Math.sin(t * 4.7);
        c.sprites.put(flame, 0.42, [1, 0.62, 0.24], 0.8 * f);
        c.sprites.put(lamp, 0.55, [1, 0.72, 0.36], 0.7);
        c.sprites.put(coals, 0.3, [1, 0.25, 0.06], 0.55 + 0.2 * Math.sin(t * 7));
        for (const p of (a.lamps ?? []) as V3[]) c.sprites.put(p, 1.0, [1, 0.62, 0.28], 0.55 * c.light());
        if (c.reduced) return;
        // smoke off the grill leans with the wind, steam off the glasses
        const n = c.small ? 7 : 13;
        for (let i = 0; i < n; i++) {
          const k = (t * 0.23 + i / n) % 1;
          c.sprites.put(
            [coals[0] - k * 0.9 + Math.sin(t * 0.9 + i) * 0.06, coals[1] + k * 0.3, coals[2] + 0.04 + k * 1.6],
            0.09 + k * 0.44,
            [0.85, 0.72, 0.6],
            0.34 * (1 - k) * Math.min(1, k * 7),
            1,
            i * 0.31,
          );
        }
        for (let i = 0; i < 4; i++) {
          const k = (t * 0.26 + i / 4) % 1,
            p = a.thermos as V3;
          c.sprites.put(
            [p[0] + 0.24, p[1] - 0.02 + k * 0.03, p[2] - 0.24 + k * 0.3],
            0.03 + k * 0.07,
            [0.85, 0.8, 0.7],
            0.2 * (1 - k) * Math.min(1, k * 6),
            1,
            i * 0.4,
          );
        }
        // moths round the lantern
        for (let i = 0; i < (c.small ? 3 : 6); i++) {
          const w = t * (2.4 + i * 0.31) + i * 2.1,
            r = 0.13 + 0.2 * Math.abs(Math.sin(t * 0.6 + i));
          c.sprites.put(
            [flame[0] + Math.cos(w) * r, flame[1] + Math.sin(w * 1.2) * r, flame[2] + 0.12 + Math.sin(w * 1.6) * r * 0.7],
            0.011,
            [1, 0.82, 0.55],
            1.4,
            2,
          );
        }
      },
      light: (ch) =>
        ch === "A"
          ? c.reduced || !near
            ? 1
            : 0.96 + 0.04 * Math.sin(performance.now() * 0.013) * Math.sin(performance.now() * 0.0051)
          : 0,
      lamps: () => [
        [flame, [2.6, 1.4, 0.55]],
        [lamp, [2.2, 1.35, 0.6]],
      ],
      hits: (): Hit[] => [{ id: "kentongan", ...a.hits.kentongan }],
      tap() {
        if (c.reduced) c.sound.play("kentongan");
        else call();
      },
      dispose() {},
    };
  },
};

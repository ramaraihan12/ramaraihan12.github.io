import type { Ctx, Hit, PlaceView, ViewModule } from "@/world/view";
import { clamp, ease, V, type V3 } from "@/world/math";
import type { Move } from "@/world/rig";
import { signFont } from "@/world/sign";
import type { Push, State } from "./sim";
/**
 * What you see is the sim's state and nothing else:
 *   the orange cable from the pole = the internet, and only the GitHub cabinet hangs on it
 *   the glow under the laptop = the model working, the rows on the big screen = the change being written
 *   a parcel = one git push, the boom = the permission gate, the shelves of the cabinet = the last three pushes that arrived
 */
const ORANGE: V3 = [1, 0.36, 0.08],
  CREAM: V3 = [0.85, 0.82, 0.7],
  GREEN: V3 = [0.25, 1, 0.45],
  RED: V3 = [1, 0.08, 0.04],
  AMBER: V3 = [1, 0.55, 0.1];
const LINKS = 15,
  SLACK = 1.2,
  OUT = 1.1,
  BACK = 1.5;
type Trip = { push: number; since: number; kind: "sent" | "no internet" | "denied" };

export const view: ViewModule = {
  stop: {
    eye: [-3.0, 61.7, 1.62],
    at: [4.6, 62.45, 2.3],
    w: 9.3,
    h: 5.4,
    phone: { eye: [-3.3, 61.7, 1.6], at: [4.6, 62.5, 2.35], w: 8.9, h: 5.6 },
  },
  tint: { A: [2.1, 1.45, 0.8], B: [0.8, 1.35, 1.5] },
  create(c: Ctx): PlaceView {
    const a = c.anchors,
      st = () => c.sim()?.state as State | undefined,
      [lo, hi] = a.screen as [V3, V3],
      [mid, mr] = a.screenU as [V3, V3],
      across = V.norm(V.sub(mid, mr)), // from the left of the screen to its right
      facing = V.norm(V.cross(across, [0, 0, 1])),
      wide = Math.hypot(hi[0] - lo[0], hi[1] - lo[1]),
      tall = hi[2] - lo[2];
    const { laptop, sill, gate, socket, pole, tea, door } = a as Record<string, V3>,
      boom = a.boom as [V3, V3],
      shelves = a.shelves as V3[],
      cab = a.cabinet as [V3, V3],
      keys = a.keys as V3[];

    // ---- the big screen: words are painted when the step changes, rows of code are boxes that grow
    const cv = document.createElement("canvas"),
      screen = c.board([lo, [hi[0], hi[1], lo[2]], hi, [lo[0], lo[1], hi[2]]], 1.15);
    cv.width = c.small ? 512 : 768;
    cv.height = Math.round((cv.width * tall) / wide);
    const paint = (s: State) => {
      const x = cv.getContext("2d")!,
        w = cv.width,
        h = cv.height,
        f = (px: number, wt = 700) => `${wt} ${px * w}px ${signFont()}`;
      x.fillStyle = "#0e1a20";
      x.fillRect(0, 0, w, h);
      x.fillStyle = "#1c313a";
      x.fillRect(0, 0, w, h * 0.13);
      x.textBaseline = "alphabetic";
      x.textAlign = "left";
      x.fillStyle = "#a9c2bd";
      x.font = f(0.05);
      x.fillText("agent, model on this laptop", w * 0.04, h * 0.09);
      if (s.gate) {
        x.fillStyle = "#ff9d57";
        x.fillRect(w * 0.05, h * 0.26, w * 0.9, h * 0.58);
        x.fillStyle = "#1c1206";
        x.textAlign = "center";
        x.font = f(0.135, 900);
        x.fillText(s.gate.command, w / 2, h * 0.53);
        x.font = f(0.078, 800);
        x.fillText("allow it once?", w / 2, h * 0.72);
      } else {
        x.fillStyle = "#ffb27a";
        // measured once: every new size of a font is slow the first time
        x.font = f(0.068, 800);
        x.font = f(0.068 * Math.min(1, (w * 0.92) / x.measureText(s.agent.task).width), 800);
        x.fillText(s.agent.task, w * 0.04, h * 0.26);
      }
      screen.paint(cv);
    };
    const onScreen = (u: number, v: number, out = 0.008): V3 => V.add(V.add([lo[0], lo[1], hi[2] - v * tall], V.mul(across, u * wide)), V.mul(facing, out));

    // ---- the cable: a chain of points that hangs, and swings when its end is let go
    const N = c.small ? 11 : LINKS,
      len = (V.len(V.sub(socket, pole)) * SLACK) / (N - 1),
      now: V3[] = Array.from({ length: N }, (_, i) => V.add(V.mix(pole, socket, i / (N - 1)), [0, 0, -Math.sin((Math.PI * i) / (N - 1)) * 0.55])),
      was: V3[] = now.map((p) => [...p] as V3);
    let plugged = true,
      pull = 1,
      from: V3 = socket;
    const swing = (dt: number, end: V3 | null) => {
      for (let i = 1; i < N; i++) {
        const p = now[i],
          v = V.mul(V.sub(p, was[i]), 0.992);
        was[i] = p;
        now[i] = [p[0] + v[0], p[1] + v[1], Math.max(0.13, p[2] + v[2] - 9.8 * dt * dt)];
      }
      for (let k = 0; k < 14; k++) {
        now[0] = pole;
        if (end) now[N - 1] = end;
        for (let i = 0; i < N - 1; i++) {
          const d = V.sub(now[i + 1], now[i]),
            l = V.len(d) || 1e-6,
            e = V.mul(d, ((l - len) / l) * 0.5);
          now[i] = V.add(now[i], e);
          now[i + 1] = V.sub(now[i + 1], e);
        }
      }
      now[0] = pole;
      if (end) now[N - 1] = end;
    };
    let owed = 0;
    for (let i = 0; i < 240; i++) swing(1 / 90, socket);

    // ---- the one who works here: types, drinks tea while the agent writes, and looks up when it asks
    const who = c.person("coder"),
      cup = c.part("tea"),
      near = who.hand("L")[0] < who.hand("R")[0] ? "L" : "R",
      far = near === "L" ? "R" : "L",
      type = (n: number): Move[] =>
        Array.from({ length: n }, (_, i) => ({
          to: V.add(keys[i % 2 ? 1 : 0], [((i * 0.37) % 1) * 0.03, ((i * 0.61) % 1) * 0.06 - 0.03, i % 3 ? 0.012 : 0.03]),
          side: i % 2 ? far : near,
          hold: 0.03,
          pace: 2.6,
        })),
      rest: Move[] = [
        { to: null, side: near },
        { to: null, side: far },
      ];
    let held = false;
    const HOLD: V3 = [0, 0, 0.055],
      sip = (hold: number): Move[] => [
        { to: V.add(tea, HOLD), side: near, look: tea, hold: 0.12, then: () => (held = true) },
        { to: () => V.add(who.mouth(), [0, 0.02, -0.06]), side: near, look: null, hold },
        { to: V.add(tea, HOLD), side: near, look: tea, hold: 0.12, then: () => (held = false) },
        { to: null, side: near },
      ];
    who.habits([() => [...type(9), ...rest], () => sip(0.9), () => [...type(5), ...rest]]);

    let face = "",
      heard = "",
      lift = 0,
      sorted = -1,
      trip: Trip | null = null,
      ask: Push | null = null;
    const bez = (p: V3, m: V3, q: V3, t: number): V3 => V.mix(V.mix(p, m, t), V.mix(m, q, t), t);
    const parcel = (p: V3, size = 1, yaw = 0, glow = 0.12) => {
      const S = c.boxes,
        n = Math.cos(yaw),
        k = Math.sin(yaw),
        off = (x: number, y: number, z: number): V3 => [p[0] + (n * x - k * y) * size, p[1] + (k * x + n * y) * size, p[2] + z * size];
      S.box(off(0, 0, 0.12), [0.24 * size, 0.34 * size, 0.24 * size], [0.95, 0.3, 0.06], glow, yaw);
      S.box(off(0, 0, 0.12), [0.246 * size, 0.06 * size, 0.246 * size], CREAM, glow, yaw);
      S.box(off(-0.122, 0.1, 0.15), [0.006 * size, 0.1 * size, 0.08 * size], CREAM, glow * 1.5, yaw);
    };
    /** out of the window, along the front and in over the boom */
    const toGate = (t: number): V3 => {
      const e = clamp(t),
        w: V3 = [sill[0] - 0.45, sill[1] + 0.25, 1.75];
      return e < 0.45 ? bez(laptop, [laptop[0] - 0.2, laptop[1] + 0.35, 1.9], w, ease(e / 0.45) * 0.5 + (e / 0.45) * 0.5) : bez(w, [door[0], door[1] - 0.6, 2.0], gate, (e - 0.45) / 0.55);
    };

    return {
      step(dt, t) {
        const s = st(),
          S = c.boxes,
          on = c.power().on;
        const palm = held ? who.hand(near) : null;
        cup.put(palm ? V.sub(palm, HOLD) : tea);
        if (!s) return;

        // ---- the cable
        if (s.internet.on !== plugged) {
          plugged = s.internet.on;
          pull = 0;
          from = now[N - 1];
          if (!plugged && !c.reduced) {
            was[N - 1] = V.add(now[N - 1], [0.03, 0.02, -0.03]);
            c.sound.play("cut");
          } else if (plugged) c.sound.play("plug");
          if (c.reduced) {
            // no swinging: straight to where it would come to rest
            for (let i = 0; i < 900; i++) {
              swing(1 / 90, plugged ? socket : null);
              for (let j = 0; j < N; j++) was[j] = V.mix(was[j], now[j], 0.04);
            }
            pull = 1;
          }
          who.glance(plugged ? socket : V.mix(pole, socket, 0.6), 1.5);
        }
        pull = Math.min(1, pull + dt / 0.45);
        if (!c.reduced) {
          owed = Math.min(0.05, owed + dt);
          while (owed >= 1 / 90) {
            swing(1 / 90, plugged ? V.mix(from, socket, ease(pull)) : null);
            owed -= 1 / 90;
          }
        }
        for (let i = 0; i < N - 1; i++) {
          const L = V.sub(now[i + 1], now[i]),
            d = V.norm(L),
            x = V.norm(V.cross(d, [0.01, 1, 0.02])),
            y = V.cross(d, x);
          S.put(V.mul(L, 1.06), V.mul(x, 0.03), V.mul(y, 0.03), V.mix(now[i], now[i + 1], 0.5), ORANGE, plugged ? 0.5 : 0.14);
        }
        const end = now[N - 1],
          tail = V.norm(V.sub(end, now[N - 2])),
          tx = V.norm(V.cross(tail, [0.01, 1, 0.02])),
          ty = V.cross(tail, tx);
        S.put(V.mul(tail, 0.13), V.mul(tx, 0.075), V.mul(ty, 0.075), end, [0.8, 0.8, 0.74], 0.12);
        S.put(V.mul(tail, 0.05), V.mul(tx, 0.045), V.mul(ty, 0.045), V.add(end, V.mul(tail, 0.085)), [0.7, 0.5, 0.15], 0.1);
        // bits run along it while it's in
        if (plugged && pull >= 1 && !c.reduced)
          for (let i = 0; i < 3; i++) {
            const q = ((t * 0.5 + i / 3) % 1) * (N - 1),
              k = Math.floor(q);
            c.sprites.put(V.mix(now[k], now[Math.min(N - 1, k + 1)], q - k), 0.07, [1, 0.7, 0.35], 1.1, 0);
          }
        const loose = s.t - s.internet.since;
        if (!plugged && loose < 0.4 && !c.reduced)
          for (let i = 0; i < 8; i++) c.sprites.put([socket[0] - loose * 0.8, socket[1] + Math.cos(i * 0.9) * loose * 1.3, socket[2] + Math.sin(i * 0.9) * loose * 1.1 - loose * loose * 3], 0.04, [1, 0.75, 0.35], 3 * (1 - loose / 0.4), 2);

        // ---- the cabinet, alive only on the cable
        const live = plugged && pull >= 0.9,
          cy = (cab[0][1] + cab[1][1]) / 2,
          cx = shelves[0][0];
        for (const p of shelves) S.box([cx + 0.15, cy, p[2] + 0.36], [0.1, 0.6, 0.02], live ? [0.9, 1, 0.85] : [0.05, 0.06, 0.06], live ? 3 : 0);
        S.box([cx + 0.17, cy, (cab[0][2] + cab[1][2]) / 2], [0.01, 0.64, cab[1][2] - cab[0][2] - 0.06], live ? [0.35, 0.8, 0.6] : [0.06, 0.07, 0.08], live ? 0.9 : 0);
        S.box([cab[1][0] - 0.02, cab[1][1] - 0.06, cab[1][2] - 0.02], [0.02, 0.05, 0.05], live ? GREEN : RED, c.reduced || live || t % 0.8 < 0.5 ? 4 : 0);
        if (live) c.sprites.put([cx - 0.35, cy, 1.4], 0.95, [0.5, 1, 0.75], 0.3);
        c.sprites.put([cab[1][0] - 0.05, cab[1][1] - 0.06, cab[1][2] - 0.02], 0.2, live ? GREEN : RED, 0.7);

        // ---- the push: waits behind the boom, goes out when you say so, comes back when it can't
        if (s.gate) {
          ask = s.gate.push;
          trip = null;
        } else if (ask) {
          const sent = s.pushes.find((p) => p.id === ask!.id);
          trip = { push: ask.id, since: s.t, kind: !sent ? "denied" : sent.result === "no internet" ? "no internet" : "sent" };
          ask = null;
        }
        const gone = trip ? s.t - trip.since : 99,
          home = s.pushes.filter((p) => p.result === "sent" || (trip?.kind === "sent" && trip.push === p.id));
        home.forEach((p, i) => {
          const to = V.add(shelves[2 - (i % 3)], [0, 0, 0.0]);
          if (trip?.push === p.id && gone < OUT) {
            const q = clamp((gone - 0.12) / (OUT - 0.12));
            parcel(q < 0.5 ? bez(gate, [door[0] + 0.6, gate[1], 1.35], door, q * 2) : bez(door, [door[0] + 0.1, to[1], to[2] + 0.5], to, ease(q * 2 - 1)), 1, 0, 0.3);
          } else parcel(to, 0.95);
        });
        if (trip && trip.kind !== "sent") {
          const long = trip.kind === "denied" ? 0.8 : BACK;
          if (gone < long) {
            let p: V3;
            if (trip.kind === "denied") p = toGate(1 - ease(gone / long));
            else {
              // as far as the dark cabinet, a bump, and home again
              const front: V3 = [cab[1][0] - 0.3, cy - 0.1, 1.2],
                q = gone / long;
              p = q < 0.4 ? bez(gate, door, front, ease(q / 0.4)) : q < 0.55 ? V.mix(front, door, ((q - 0.4) / 0.15) * 0.4) : bez(V.mix(front, door, 0.4), [sill[0] - 0.9, sill[1] + 0.4, 2.1], laptop, ease((q - 0.55) / 0.45));
            }
            parcel(p, gone > long - 0.15 ? Math.max(0.2, (long - gone) / 0.15) : 1, trip.kind === "denied" ? 0 : Math.sin(gone * 9) * 0.25, 0.3);
          } else trip = null;
        }
        if (s.gate) {
          const p = s.gate.push,
            q = p.at === "gate" ? p.p : 0,
            hop = c.reduced || q < 1 ? 0 : Math.max(0, Math.sin((s.t - s.gate.since) * 5)) ** 6 * 0.05;
          parcel(V.add(toGate(q), [0, 0, hop]), Math.min(1, 0.4 + q * 2), 0, 0.35);
        }

        // ---- the boom, its lamp and bell
        const open = trip && trip.kind !== "denied" && gone < 1.7 ? 1 : 0;
        lift += (open - lift) * Math.min(1, dt * (open ? 11 : 6));
        const ang = lift * 1.32,
          reach = boom[0][1] - boom[1][1],
          dir: V3 = [0, -Math.cos(ang), Math.sin(ang)],
          up: V3 = [0, Math.sin(ang), Math.cos(ang)];
        for (let i = 0; i < 7; i++)
          S.put([0.045, 0, 0], V.mul(dir, reach / 7), V.mul(up, 0.1), V.add(boom[0], V.mul(dir, (reach * (i + 0.5)) / 7)), i % 2 ? CREAM : [0.75, 0.05, 0.03], 0.22);
        S.put([0.1, 0, 0], V.mul(dir, 0.2), V.mul(up, 0.2), V.add(boom[0], V.mul(dir, -0.16)), [0.06, 0.08, 0.09], 0.05);
        const wait = !!s.gate && s.gate.push.at === "gate",
          flash = wait && (c.reduced || (s.t - s.gate!.since) % 0.7 < 0.42),
          lamp: V3 = [boom[0][0] - 0.02, boom[0][1], boom[0][2] + 0.24];
        S.box([lamp[0], lamp[1], lamp[2] - 0.08], [0.06, 0.06, 0.1], [0.06, 0.08, 0.09]);
        const col = open ? GREEN : wait ? AMBER : ([0.35, 0.12, 0.05] as V3);
        S.box(lamp, [0.12, 0.13, 0.13], col, open || flash ? 5 : 0.1);
        if (open || flash) c.sprites.put([lamp[0] - 0.08, lamp[1], lamp[2]], 0.55, col, 0.9);

        // ---- the model at work: the stand under the laptop glows, rows appear on the screen
        const step = s.agent.step,
          works = step === "thinking" || step === "writing",
          beat = works ? (c.reduced ? 1 : 0.75 + 0.25 * Math.sin(t * (step === "writing" ? 13 : 7))) : 0.22;
        S.box([laptop[0], laptop[1], laptop[2] - 0.08], [0.36, 0.42, 0.018], ORANGE, 4.5 * beat);
        c.sprites.put([laptop[0] - 0.22, laptop[1], laptop[2] - 0.05], 0.75, ORANGE, 1.1 * beat);
        const key = `${step}${s.agent.task}${!!s.gate}`;
        if (key !== face) {
          face = key;
          paint(s);
        }
        if (!s.gate)
          s.lines.forEach((l, i) => {
            const v = 0.37 + i * 0.098,
              indent = [0.05, 0.1, 0.15, 0.15, 0.1, 0.05][i % 6],
              w = l.width * 0.8 * clamp(l.p);
            if (w <= 0.004) return;
            const h = tall * 0.045,
              bit = (u0: number, u1: number, k: V3) => u1 > u0 && S.put(V.mul(facing, 0.004), V.mul(across, (u1 - u0) * wide), [0, 0, h], onScreen((u0 + u1) / 2, v), k, 1.5);
            const cut = Math.min(w, l.width * 0.8 * 0.36);
            bit(indent, indent + cut, [1, 0.45, 0.14]);
            bit(indent + cut + 0.015, indent + w, i % 2 ? [0.5, 0.95, 0.7] : [0.75, 0.88, 0.85]);
            if (l.p < 1) S.put(V.mul(facing, 0.004), V.mul(across, 0.02 * wide), [0, 0, h * 1.5], onScreen(indent + w + 0.025, v), [1, 1, 0.9], 3);
          });
        if (step === "thinking") {
          const n = c.reduced ? 3 : Math.floor(t * 5) % 4;
          for (let i = 0; i < n; i++) S.put(V.mul(facing, 0.004), V.mul(across, 0.03 * wide), [0, 0, 0.03 * tall * 1.7], onScreen(0.08 + i * 0.06, 0.4), [1, 0.55, 0.2], 2.5);
        }
        if (on) c.sprites.put(a.lamp as V3, 0.5, [1, 0.72, 0.36], 0.4);

        // ---- what it sounds like, and what the person does about it
        const line = `${step}|${s.gate ? "ask" : ""}|${s.pushes.length ? s.pushes[s.pushes.length - 1].id : 0}`;
        if (heard && line !== heard) {
          if (step === "thinking" && !heard.startsWith("thinking")) {
            if (!held) who.do([...type(8), ...rest, ...sip(1.5)]);
          } else if (step === "done" && heard.startsWith("writing")) {
            who.nod();
            c.sound.play("arrive");
          } else if (s.gate) c.sound.play("known");
        }
        heard = line;
        if (trip?.kind === "sent" && trip.push !== sorted && gone > OUT) {
          sorted = trip.push;
          c.sound.play("arrive");
        }
        who.look(s.gate ? gate : trip && gone < 1.3 ? door : works ? mid : null);
      },
      light(ch) {
        if (ch === "B") {
          const s = st();
          return s?.agent.step === "writing" && !c.reduced ? 1.05 + 0.12 * Math.sin(s.t * 21) : 1;
        }
        const p = c.power();
        if (p.on) return p.since < 0.7 && p.since > 0 && !c.reduced ? (Math.sin(p.since * 40) > 0 ? 0.7 : 0.1) : 1;
        return 0.0001;
      },
      lamps: () =>
        c.power().on
          ? [
              [a.lamp as V3, [2.4, 1.7, 1.0]],
              [
                [4.2, 64.7, 2.2],
                [1.9, 1.4, 0.85],
              ],
            ]
          : [
              [V.add(mid, V.mul(facing, 0.4)), [0.5, 0.8, 0.9]],
              [
                [3.7, 65.9, 1.6],
                [0.25, 0.4, 0.3],
              ],
            ],
      hits(): Hit[] {
        const s = st(),
          wire = { id: s?.internet.on === false ? "plug" : "unplug", line: now };
        return s?.gate
          ? [wire, { id: "allow", p: V.add(gate, [0, 0, 0.2]), r: 0.6 }, { id: "deny", p: mid, r: 0.55 }]
          : [wire, { id: "push", p: V.add(gate, [0, 0, 0.2]), r: 0.6 }, { id: "task", p: mid, r: 0.55 }, { id: "task", p: laptop, r: 0.35 }];
      },
      dispose() {
        screen.free();
      },
    };
  },
};

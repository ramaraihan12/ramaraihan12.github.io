import type { Ctx, Hit, PlaceView, ViewModule } from "@/world/view";
import { clamp, ease, mix, V, type V3 } from "@/world/math";
import type { Move } from "@/world/rig";
import { signFont } from "@/world/sign";
import { BACK, OUT, type WarungState } from "./sim";
/**
 * What you see is the sim's state and nothing else:
 *   each sale waiting on the device = one receipt, which bu Sri hooks onto the string under the eave
 *   the wire from the eave to the pole = the internet; the visitor can snap it
 *   the lit counter on the pole = the shop's books, somewhere else
 */
const PAPER: V3 = [0.86, 0.84, 0.76],
  N = 22;
export const view: ViewModule = {
  stop: {
    eye: [2.15, 3.7, 1.5],
    at: [-4.0, 8.1, 1.95],
    w: 7.9,
    h: 4.6,
    phone: { eye: [2.45, 2.75, 1.5], at: [-3.9, 7.95, 2.05], w: 6.9, h: 4.4 },
  },
  tint: { A: [0.98, 1.22, 1.0], B: [3.4, 2.25, 1.15] },
  create(c: Ctx): PlaceView {
    const a = c.anchors,
      st = () => c.sim()?.state as WarungState | undefined,
      top: V3 = [-3.5, 11.9, 4.75],
      eave: V3 = a.eave;
    const [s0, s1] = a.string as [V3, V3],
      peg = (i: number): V3 => {
        const t = (i + 0.6) / 12.4,
          p = V.mix(s0, s1, t);
        return [p[0], p[1], p[2] - 0.1 * 4 * t * (1 - t)];
      };
    // ---- the wire, as a chain of points
    const rest = (i: number): V3 => {
      const t = i / (N - 1),
        p = V.mix(eave, top, t);
      p[2] -= 0.16 * 4 * t * (1 - t);
      return p;
    };
    const P = Array.from({ length: N }, (_, i) => rest(i)),
      O = P.map((p) => [...p] as V3),
      seg = (V.len(V.sub(top, eave)) * 1.035) / (N - 1);
    let held = 1,
      was = true,
      sparkT = 0;
    const wire = (dt: number, on: boolean) => {
      if (on !== was) {
        was = on;
        c.sound.play(on ? "plug" : "cut");
        if (!on) sparkT = 0.45;
        if (!on)
          for (let i = 0; i < N; i++) {
            O[i] = V.sub(P[i], [0.01 * (1 - i / N), 0.034 * (1 - i / N), 0.012]);
          }
      }
      held = on ? Math.min(1, held + dt * 1.7) : 0;
      if (c.reduced) {
        for (let i = 0; i < N; i++)
          P[i] = on ? rest(i) : [top[0] - 0.05, top[1] - 0.02, Math.max(0.04, top[2] - i * 0 - (N - 1 - i) * seg)];
        return;
      }
      if (held >= 1) {
        for (let i = 0; i < N; i++) {
          P[i] = V.mix(P[i], rest(i), Math.min(1, dt * 14));
          O[i] = [...P[i]] as V3;
        }
        return;
      }
      const h = Math.min(dt, 0.033) / 3;
      for (let k = 0; k < 3; k++) {
        for (let i = 0; i < N; i++) {
          const v = V.mul(V.sub(P[i], O[i]), 0.994);
          O[i] = [...P[i]] as V3;
          P[i] = V.add(P[i], v);
          P[i][2] -= 9.8 * h * h;
          if (P[i][2] < 0.03) {
            P[i][2] = 0.03;
            O[i] = V.mix(O[i], P[i], 0.4);
          }
        }
        for (let q = 0; q < 9; q++) {
          P[N - 1] = [...top] as V3;
          if (on) P[0] = V.mix(P[0], eave, ease(held) * 0.5);
          for (let i = 0; i < N - 1; i++) {
            const d = V.sub(P[i + 1], P[i]),
              l = V.len(d) || 1,
              m = V.mul(d, ((l - seg) / l) * 0.5);
            P[i] = V.add(P[i], m);
            P[i + 1] = V.sub(P[i + 1], m);
          }
        }
      }
    };
    // ---- the till's screen and the counter on the pole
    const till = c.board(a.till, 2.0),
      cx = document.createElement("canvas");
    cx.width = 512;
    cx.height = 356;
    let shown = "";
    const paintTill = (s: WarungState) => {
      const x = cx.getContext("2d")!,
        f = (w: number, z: number) => (x.font = `${w} ${z}px ${signFont()}`);
      x.fillStyle = "#f4f6f0";
      x.fillRect(0, 0, 512, 356);
      x.fillStyle = "#17603d";
      x.fillRect(0, 0, 512, 58);
      x.fillStyle = "#fff";
      f(900, 34);
      x.fillText("warung-pos", 18, 41);
      x.fillStyle = s.online ? "#cfe9d4" : "#f7cf54";
      x.fillRect(0, 58, 512, 62);
      x.fillStyle = s.online ? "#17603d" : "#5a3a00";
      f(800, 29);
      x.fillText(s.online ? "Online" : "Offline. Sales are saved here.", 18, 100);
      x.fillStyle = "#10261b";
      f(900, 128);
      x.fillText(String(s.waiting.length), 22, 262);
      f(700, 30);
      x.fillText("waiting on", 210, 200);
      x.fillText("this device", 210, 236);
      x.fillStyle = "#17603d";
      x.fillRect(18, 288, 476, 50);
      x.fillStyle = "#fff";
      f(800, 28);
      x.fillText(`Rung up: ${s.rung}`, 36, 323);
      till.paint(cx);
    };
    const n = V.norm([0.52, -0.85, 0]),
      r = V.norm(V.cross([0, 0, 1], n)),
      big = c.small ? 1.45 : 1,
      mid: V3 = V.add([-3.62, 12, 2.02], V.mul(n, 0.335)),
      cor = (u: number, z: number): V3 => V.add(mid, [r[0] * u, r[1] * u, z]),
      W2 = 0.34 * big,
      H2 = 0.29 * big;
    const led = c.board([cor(-W2, -H2), cor(W2, -H2), cor(W2, H2), cor(-W2, H2)], 1.7),
      lx = document.createElement("canvas");
    lx.width = 384;
    lx.height = 328;
    let ledKey = "";
    const paintLed = (k: number, warn: boolean) => {
      const x = lx.getContext("2d")!;
      x.fillStyle = "#10130f";
      x.fillRect(0, 0, 384, 328);
      x.fillStyle = "#e9e4cf";
      x.fillRect(0, 0, 384, 86);
      x.fillStyle = "#17301f";
      x.textAlign = "center";
      x.font = `900 44px ${signFont()}`;
      x.fillText("SHOP'S BOOKS", 192, 58, 360);
      x.fillStyle = warn ? "#ffc23d" : "#7dff9a";
      x.font = `900 190px ${signFont()}`;
      x.fillText(String(k), 192, warn ? 236 : 262);
      if (warn) {
        x.font = `800 38px ${signFont()}`;
        x.fillText("already have it", 192, 304);
      }
      led.paint(lx);
    };
    // ---- bu Sri and her customer
    const sri = c.person("sri"),
      pak = c.person("pak"),
      glass = c.part("glass"),
      A = a.at as Record<string, V3> & { stick: V3[] },
      floor = a.floor as Record<string, V3>,
      saucer = glass.home(),
      grip: V3 = V.add(saucer, [0, 0, 0.055]);
    let drinks = 0,
      tip = 0,
      sip = 0;
    const drink = (): Move[] => [
      { to: grip, side: "R", look: grip, hold: 0.15, then: () => (drinks = 1) },
      { to: () => V.add(pak.mouth(), [0, 0, -0.045]), side: "R", look: null, hold: 1.5, pace: 0.8, then: () => (sip = 1.3) },
      { to: grip, side: "R", look: grip, hold: 0.12, pace: 0.85, then: () => (drinks = 0) },
      { to: null, side: "R", look: null },
    ];
    pak.habits([
      drink,
      () => [{ to: null, side: "R", hold: 1.6, look: A.till }],
      drink,
      () => [{ to: null, hold: 2, look: [0.5, 9, 0.6] }],
    ]);
    sri.habits([
      () => [
        { to: A.eggs, side: "L", hold: 0.7, look: A.eggs },
        { to: V.add(A.eggs, [0, 0.12, 0.01]), side: "L", hold: 0.5, look: A.eggs },
        { to: null, side: "L" },
      ],
      () => [
        { to: A.counter, side: "R", look: A.counter, pace: 1.1 },
        { to: V.add(A.counter, [0.05, 0.16, 0]), side: "R", look: A.counter, pace: 1.6 },
        { to: V.add(A.counter, [0.02, -0.1, 0]), side: "R", look: A.counter, pace: 1.6 },
        { to: null, side: "R" },
      ],
      () => [
        { go: floor.till, to: A.till, side: "L", look: A.till, hold: 0.9 },
        { go: null, to: null, side: "L", hold: 0.3 },
      ],
      () => [{ to: null, hold: 1.8, look: () => V.add(pak.mouth(), [0, 0, 0.1]) }],
    ]);
    // each receipt has a peg for as long as it hangs; the pegs nearest to her fill first
    const pegOf = new Map<number, number>(),
      hung = new Map<number, number>(),
      pegs = [7, 6, 8, 5, 9, 4, 10, 3, 11, 2, 1, 0];
    const born = new Map<number, V3>(),
      grown = new Map<number, number>();
    let queue: number[] = [],
      due = false,
      lit = false,
      looked = true,
      slip: number | null = null,
      lift = 0,
      stickUp = 0;
    const foot = A.stick[0],
      head = A.stick[1],
      LONG = V.len(V.sub(head, foot)),
      spot = (id: number): V3 => {
        const p = peg(pegOf.get(id) ?? 7);
        return [p[0], clamp(p[1], sri.hand("R")[1] - 1.05, sri.hand("R")[1] + 1.05), p[2]];
      };
    const next = (first: Move[] = []) => {
      const id = queue[0],
        pace = queue.length > 2 ? 1.9 : 1.2;
      sri.do([
        ...first,
        { go: floor.till, to: V.add(A.slot, [0, 0, 0.13]), side: "R", look: A.slot, pace, hold: 0.15, then: () => (slip = id) },
        { go: floor.stick, to: V.mix(foot, head, 0.32), side: "R", look: head, pace, hold: 0.1, then: () => (lift = 1) },
        { to: A.lift, side: "R", look: () => spot(id), pace, hold: 0.6 },
        { to: V.mix(foot, head, 0.32), side: "R", look: head, pace, hold: 0.1, then: () => (lift = 0) },
        // more of them? then straight back to the till
        ...(queue.length > 1 ? [] : [{ go: null, to: null, side: "R" as const, look: null }]),
      ]);
    };
    let dark = false,
      warnT = 0,
      ign = 0,
      books = 0,
      rung = 0,
      B = 0,
      out = 0;
    const drips = Array.from({ length: c.reduced ? 0 : c.small ? 12 : 26 }, (_, i) => ({
      u: (i + Math.sin(i * 7.3) * 0.4) / 26,
      t: (i * 0.377) % 1,
      v: 0.8 + ((i * 0.61) % 0.5),
    }));
    return {
      step(dt, t) {
        const s = st(),
          on = s ? s.online : true,
          S = c.boxes;
        wire(dt, on);
        c.ropes.line(P, 0.02, 0);
        c.ropes.line([top, [-3.5, 11.86, 3.5], [-3.52, 11.84, 2.42]], 0.014, 0);
        const str: V3[] = [];
        for (let i = 0; i <= 12; i++) {
          const q = i / 12,
            p = V.mix(s0, s1, q);
          p[2] -= 0.1 * 4 * q * (1 - q);
          str.push(p);
        }
        c.ropes.line(str, 0.004, 0);
        // tied to the roof at both ends
        for (const e of [s0, s1]) c.ropes.line([e, [e[0], e[1], 2.86]], 0.004, 0);
        // the box where the line comes in: green while it is up, red while it is not
        S.box([eave[0] + 0.03, eave[1], eave[2] - 0.02], [0.07, 0.16, 0.12], [0.75, 0.74, 0.68]);
        const lamp: V3 = on ? [0.2, 1, 0.4] : [1, 0.14, 0.08];
        S.box(
          [eave[0] + 0.07, eave[1] - 0.03, eave[2] - 0.02],
          [0.012, 0.035, 0.035],
          lamp,
          on || c.reduced || t % 1 < 0.6 ? 5 : 0.1,
        );
        c.sprites.put([eave[0] + 0.09, eave[1] - 0.03, eave[2] - 0.02], 0.16, lamp, on ? 0.25 : 0.5);
        sparkT = Math.max(0, sparkT - dt);
        if (sparkT > 0 && !c.reduced)
          for (let i = 0; i < 6; i++) {
            const q = 0.45 - sparkT,
              a = i * 1.9;
            c.sprites.put(
              [eave[0] + 0.1 + Math.cos(a) * q * 0.9, eave[1] + Math.sin(a) * q * 0.7, eave[2] + q * 0.8 - q * q * 6],
              0.035,
              [1, 0.72, 0.3],
              (3 * sparkT) / 0.45,
              2,
            );
          }
        // cabinet on the pole
        const yaw = Math.atan2(r[1], r[0]),
          cc = V.add([-3.62, 12, 2.02], V.mul(n, 0.2));
        S.box(cc, [0.78 * big, 0.24, 0.68 * big], [0.36, 0.38, 0.37], 0, yaw);
        S.box(V.add(cc, [0, 0, 0.37 * big]), [0.88 * big, 0.36, 0.04], [0.3, 0.32, 0.31], 0, yaw);
        if (!s) return;
        if (s.ignored !== ign) {
          if (s.ignored > ign) {
            warnT = 2.6;
            c.sound.play("known");
          }
          ign = s.ignored;
        }
        if (s.books.size !== books) {
          if (s.books.size > books) c.sound.play("arrive");
          books = s.books.size;
        }
        if (s.rung > rung) c.sound.play("till");
        rung = s.rung;
        warnT = Math.max(0, warnT - dt);
        const k = `${s.online}${s.waiting.length}/${s.rung}`;
        if (k !== shown) {
          shown = k;
          paintTill(s);
        }
        const l = `${books}${warnT > 0}`;
        if (l !== ledKey) {
          ledKey = l;
          paintLed(books, warnT > 0);
        }
        // a receipt comes out of the till; she takes it and hooks it on the string with her stick
        const trip = s.trip;
        for (const id of [...pegOf.keys()])
          if (!s.waiting.includes(id)) {
            pegOf.delete(id);
            hung.delete(id);
            queue = queue.filter((q) => q !== id);
            if (slip === id) slip = null;
          }
        for (const id of s.waiting)
          if (!pegOf.has(id)) {
            const used = new Set(pegOf.values());
            pegOf.set(id, pegs.find((q) => !used.has(q)) ?? 7);
            hung.set(id, 0);
            if (c.reduced) hung.set(id, 1);
            else queue.push(id);
          }
        // she steps over to the till and taps it in; with a receipt in her hand she finishes that first
        if (s.rung > out && !c.reduced && slip == null && !lift) {
          const tap: Move[] = [
            { to: A.till, go: floor.till, side: "L", look: A.till, hold: 0.35 },
            { to: null, ...(queue.length ? {} : { go: null }), side: "L", look: null },
          ];
          if (queue.length) next(tap);
          else sri.do(tap);
        }
        out = s.rung;
        if (due && !lift) {
          // she looks up at the tubes, feels for the lamp and lights it
          due = false;
          slip = null;
          sri.do([
            { to: null, side: "R", hold: 0.5, look: [-1.8, 6.5, 3] },
            { go: floor.lamp, to: A.lamp, side: "R", look: A.lamp, hold: 0.8, then: () => (lit = true) },
            // down past her side, not across her face
            {
              to: V.add(A.lamp, [0.1, Math.sign(A.lamp[1] - A.till[1]) * 0.22, -0.55]),
              side: "R",
              look: null,
              hold: 0,
              pace: 1.2,
            },
            { go: null, to: null, side: "R", look: null },
          ]);
        } else if (sri.idle && queue.length) next();
        stickUp += (lift - stickUp) * Math.min(1, dt * 9);
        // the stick: it leans by the shelf, or it is in her hand and points at the peg
        const R = sri.hand("R"),
          goal = slip != null ? spot(slip) : head,
          dir = V.norm(V.mix(V.norm(V.sub(head, foot)), V.norm(V.sub(goal, R)), ease(stickUp))),
          far = Math.min(LONG * 0.94, V.len(V.sub(goal, R))),
          tipAt = lift ? V.add(R, V.mul(dir, mix(LONG * 0.68, far, ease(stickUp)))) : head,
          mid2 = V.sub(tipAt, V.mul(dir, LONG / 2)),
          sx = V.norm(V.cross(dir, [1, 0, 0])),
          sy = V.cross(dir, sx);
        S.put(V.mul(sx, 0.017), V.mul(sy, 0.017), V.mul(dir, LONG), mid2, [0.42, 0.29, 0.13]);
        S.put(V.mul(sx, 0.006), V.mul(sy, 0.05), V.mul(dir, 0.012), tipAt, [0.5, 0.52, 0.55]);
        const paper = (p: V3, sw: number, sent: boolean, clip: boolean) => {
          S.put(
            [sw * 0.13, 0.13, 0],
            [0.004, 0, 0],
            [0, 0, 0.27],
            [p[0] + sw * 0.1, p[1], p[2] - 0.15],
            PAPER,
            sent ? 0.02 : 0.1,
          );
          for (let q = 0; q < 4; q++)
            S.box(
              [p[0] + sw * 0.1 + 0.006, p[1] - (q === 3 ? 0.02 : 0), p[2] - 0.08 - q * 0.045],
              [0.004, q === 3 ? 0.05 : 0.09, 0.012],
              q === 3 ? [0.45, 0.05, 0.03] : [0.12, 0.13, 0.15],
            );
          if (clip) S.box([p[0] + 0.004, p[1], p[2] - 0.005], [0.014, 0.02, 0.04], [0.55, 0.1, 0.05]);
        };
        let pile = 0;
        for (const id of s.waiting) {
          const h = hung.get(id)!,
            home = peg(pegOf.get(id)!);
          if (h > 0) {
            // on the string: it slides the last bit to its own peg and swings out
            const k = Math.min(1, h + dt * 1.6);
            hung.set(id, k);
            const from = born.get(id) ?? home,
              p = V.mix(from, home, ease(k)),
              sw = c.reduced ? 0 : Math.sin(t * 1.7 + id) * 0.05 + Math.sin(k * 14) * (1 - k) * 0.6;
            paper([p[0], p[1], home[2] + (p[2] - home[2]) * (1 - k)], sw, !!trip?.ids.includes(id), true);
          } else if (id === slip) {
            // from her fingers up along the stick
            const at = V.mix(R, tipAt, ease(clamp(stickUp * 1.4 - 0.4)));
            paper(V.add(at, [0.02, 0, 0.05]), Math.sin(t * 9) * 0.12, false, false);
            if (lift && stickUp > 0.97 && sri.there("R")) {
              born.set(id, tipAt);
              hung.set(id, 0.001);
              slip = null;
              queue.shift();
            }
          } else if (!c.reduced) {
            // still in the till's slot: they pile up if you are quicker than she is
            const p = A.slot,
              u = ease(grown.get(id) ?? 0);
            grown.set(id, Math.min(1, (grown.get(id) ?? 0) + dt * 3.4));
            S.box([p[0] + 0.02, p[1] + 0.012 * pile, p[2] - 0.07 + u * 0.13 + pile * 0.014], [0.05, 0.13, 0.004], PAPER, 0.12);
            S.box(
              [p[0] + 0.05, p[1] + 0.012 * pile, p[2] - 0.1 + u * 0.1 + pile * 0.014],
              [0.004, 0.13, 0.2 * u + 0.01],
              PAPER,
              0.12,
            );
            pile++;
          }
        }
        // his glass goes where his hand goes
        sip = Math.max(0, sip - dt);
        tip += ((sip > 0.15 ? 0.85 : 0) - tip) * Math.min(1, dt * 5);
        if (drinks) glass.put(V.add(pak.hand("R"), [0, 0, -0.055]), 0, tip);
        else glass.put(saucer);
        // a batch on the wire: one bright bead per sale, out to the books, then the answer back
        if (trip) {
          const out = trip.phase === "out",
            q = clamp(trip.t / (out ? OUT : BACK)),
            path = [...P, [-3.5, 11.86, 3.5] as V3, [-3.52, 11.84, 2.42] as V3],
            where = (v: number) => {
              const f = clamp(v) * (path.length - 1),
                i = Math.min(path.length - 2, Math.floor(f));
              return V.mix(path[i], path[i + 1], f - i);
            },
            m = out ? Math.min(8, trip.ids.length) : 1;
          for (let i = 0; i < m; i++) {
            const v = out ? q * 1.28 - (i * 0.28) / m : 1 - q;
            if (v > 0 && v < 1) {
              const p = where(v);
              S.box(p, [0.05, 0.05, 0.05], out ? (trip.again ? [1, 0.62, 0.16] : [1, 0.95, 0.75]) : [0.35, 1, 0.5], 5);
              c.sprites.put(p, 0.24, out ? (trip.again ? [1, 0.55, 0.12] : [1, 0.9, 0.65]) : [0.3, 1, 0.45], 0.8);
            }
          }
        }
        // steam from the kettle and his coffee, rain off the zinc
        if (!c.reduced) {
          for (let i = 0; i < 7; i++) {
            const q = (t * 0.3 + i / 7) % 1;
            c.sprites.put(
              [a.kettle[0] + q * 0.1, a.kettle[1] - q * 0.16 + Math.sin(t + i) * 0.02, a.kettle[2] + q * 0.75],
              0.07 + q * 0.2,
              [0.75, 0.86, 0.8],
              0.3 * (1 - q) * Math.min(1, q * 6),
              1,
              i * 0.37,
            );
            if (i < 4) {
              const z = (t * 0.22 + i / 4) % 1,
                g = glass.bones;
              c.sprites.put(
                [g[12], g[13] + z * 0.05, g[14] + 0.11 + z * 0.3],
                0.03 + z * 0.07,
                [0.8, 0.85, 0.8],
                0.2 * (1 - z) * Math.min(1, z * 6),
                1,
                i * 0.53,
              );
            }
          }
          for (const d of drips) {
            d.t += dt * d.v * 1.35;
            if (d.t > 1) d.t -= 1;
            const y = 4.2 + d.u * 5.8,
              z = 2.74 - 2.64 * d.t * d.t;
            S.box([-4.7 + 1.98, y, z], [0.0035, 0.0035, 0.03 + d.t * 0.05], [0.55, 0.62, 0.66], 0.03);
          }
        }
        // the street's power runs the till and the counter on the pole, so both go out with it. What they knew is still there after.
        const p = c.power(),
          live = c.light();
        // never quite 0: then a board takes the room's light, and the phone's coarser light map makes a dead screen look lit
        till.self = Math.max(0.006, 2.0 * live);
        led.self = Math.max(0.006, 1.7 * live);
        if (dark !== !p.on) {
          dark = !p.on;
          due = dark && !c.reduced;
          lit = dark && c.reduced;
          looked = false;
        }
        // the old man notices in his own time, and so does she when it comes back
        if (!looked && p.since > (dark ? 0.9 : 0.5)) {
          looked = true;
          pak.glance(dark ? A.lamp : [-4.5, 5.6, 2.9], dark ? 2.2 : 1.5, true);
          if (!dark) setTimeout(() => sri.glance([-1.8, 6.5, 3], 1.3, true), 500);
        }
        B += ((lit || (dark && p.since > 9) ? 1 : 0) - B) * Math.min(1, dt * 1.4);
      },
      light(ch) {
        if (ch === "B")
          return B < 0.01
            ? 0
            : B * (c.reduced ? 1 : 0.94 + 0.06 * Math.sin(performance.now() * 0.011) * Math.sin(performance.now() * 0.0047));
        return c.light();
      },
      lamps: () => [
        [
          [-4.2, 7.2, 2.6],
          [1.6, 2.1, 1.7],
        ],
        [
          [-3.2, 6.6, 2.5],
          [0.9, 1.1, 0.9],
        ],
      ],
      hits(): Hit[] {
        const s = st();
        return [
          { id: s?.online === false ? "plug" : "cut", line: P },
          { id: "resend", p: V.add(mid, [0, 0, 0]), r: 0.42 },
          { id: "sell", p: a.hits.sell.p, r: a.hits.sell.r },
        ];
      },
      dispose() {
        till.free();
        led.free();
      },
    };
  },
};

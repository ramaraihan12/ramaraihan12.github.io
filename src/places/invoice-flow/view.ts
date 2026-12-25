import type { Ctx, Hit, PlaceView, ViewModule } from "@/world/view";
import { clamp, ease, mix, V, type V3 } from "@/world/math";
import { signFont } from "@/world/sign";
import type { Flag, Invoice, Line, State } from "./sim";
/**
 * What you see is the sim's state and nothing else. Every invoice hangs from the wire and stops four times:
 *   under the lens, where its lines are read
 *   at the balance: what quantity times price should be on the left, what the invoice says on the right. A wrong line keeps it tipped
 *   in front of the clerk, where it stays until the stamp comes down
 *   behind the barrier, which only lifts for a stamped one: folded, sealed and off through the brass slot
 */
type Seen = { y: number; v: number; at: number; approved: number; flags: Flag[]; paid: boolean };
const PAPER: V3 = [0.84, 0.8, 0.68],
  INK: V3 = [0.09, 0.1, 0.12],
  TEAL: V3 = [0.02, 0.2, 0.22],
  RED: V3 = [1, 0.07, 0.03],
  GREEN: V3 = [0.12, 0.95, 0.3],
  GOLD: V3 = [0.62, 0.4, 0.12],
  W = 0.66,
  H = 0.74,
  money = (n: number) => n.toLocaleString("en-US");
export const view: ViewModule = {
  stop: {
    eye: [-2.75, 36.15, 1.4],
    at: [4.4, 36.95, 2.34],
    w: 7.5,
    h: 5.6,
    phone: { eye: [-2.95, 36.3, 1.4], at: [4.4, 36.92, 2.4], w: 7.1, h: 5.2 },
  },
  tint: { A: [1.62, 1.16, 0.7], B: [3.4, 1.9, 0.75] },
  create(c: Ctx): PlaceView {
    const a = c.anchors,
      S = c.boxes,
      st = () => c.sim()?.state as State | undefined,
      [w0, w1] = a.wire as [V3, V3],
      reader = a.reader as V3,
      checker = a.checker as V3,
      desk = a.desk as V3,
      gate = a.gate as V3,
      slot = a.slot as V3,
      beam = a.beam as V3,
      hinge = a.hinge as V3,
      lens = a.lens as V3,
      cord = a.cord as V3,
      clerk = c.person("clerk"),
      press = c.part("press"),
      page = c.board(a.sheet, 0.8),
      cv = document.createElement("canvas"),
      seen = new Map<number, Seen>();
    cv.width = 528;
    cv.height = 592;
    const seg = (p: V3, q: V3, r: number, col: V3, e = 0) => {
      const d = V.sub(q, p),
        x = V.norm(V.cross(Math.abs(d[2]) > Math.hypot(d[0], d[1]) * 3 ? [1, 0, 0] : [0, 0, 1], d));
      S.put(V.mul(x, r), V.mul(V.norm(V.cross(d, x)), r), d, V.mix(p, q, 0.5), col, e);
    };
    /** one page: `y` where its clip is, `tilt` how far it swings, `read` 0..1, `k` folds it flat */
    const sheet = (
      y: number,
      x: number,
      tilt: number,
      i: Invoice,
      o: { read: number; stamp?: boolean; flags: Flag[]; k?: number },
    ) => {
      const sn = Math.sin(tilt),
        cs = Math.cos(tilt),
        k = o.k ?? 1,
        top: V3 = [x, y, w0[2] - 0.06],
        at = (u: number, z: number, out: number): V3 => [top[0] - out, top[1] - u * cs + z * sn, top[2] + z * cs + u * sn],
        put = (u: number, z: number, w: number, h: number, col: V3, e = 0, out = 0.006) =>
          S.put([0.004, 0, 0], [0, -w * cs, w * sn], [0, h * k * sn, h * k * cs], at(u, z * k, out), col, e);
      S.box([x, y, w0[2] - 0.03], [0.03, 0.05, 0.1], GOLD, 0.05);
      put(0, -H / 2, W, H, PAPER, 0.24, 0);
      if (k < 0.7) return;
      put(0, -0.07, W - 0.06, 0.08, TEAL, 0.3);
      i.lines.forEach((l, q) => {
        const z = -0.21 - q * 0.095,
          on = o.read * 4.4 > q + 0.4,
          bad = o.flags.some((f) => f.line === l.id),
          col = on ? INK : V.mix(PAPER, INK, 0.25);
        if (bad) put(0, z, W - 0.05, 0.085, RED, 0.9);
        put(-0.12, z + 0.008, 0.28 + 0.04 * ((q * 7) % 3), 0.02, bad ? PAPER : col, bad ? 0.5 : 0, 0.011);
        put(0.21, z + 0.008, 0.15, 0.03, bad ? PAPER : col, bad ? 0.5 : 0, 0.011);
      });
      put(0.17, -0.65, 0.23, 0.04, o.read >= 1 ? INK : V.mix(PAPER, INK, 0.25));
    };
    // ---- the page in front of the clerk, with its real numbers
    let shown = "";
    const paint = (i: Invoice, flags: Flag[], stamped: boolean) => {
      const x = cv.getContext("2d")!,
        f = (w: number, z: number) => (x.font = `${w} ${z}px ${signFont()}`),
        t = (s: string, u: number, y: number, right = false) => {
          x.textAlign = right ? "right" : "left";
          x.fillText(s, u, y);
        };
      x.fillStyle = "#efe7d0";
      x.fillRect(0, 0, 528, 592);
      x.fillStyle = "#0a5d63";
      x.fillRect(24, 24, 480, 64);
      x.fillStyle = "#fff6dc";
      f(900, 38);
      t("INVOICE", 40, 70);
      f(700, 20);
      t(i.number, 490, 64, true);
      x.fillStyle = "#1c2326";
      f(800, 24);
      t(i.supplier, 28, 124);
      i.lines.forEach((l: Line, q) => {
        const y = 146 + q * 76,
          bad = i.flags.find((k) => k.line === l.id),
          was = i.correctedAt !== null && flags.find((k) => k.line === l.id);
        x.fillStyle = bad ? "#c8201a" : was ? "#cfe6c4" : q % 2 ? "#e6dcc0" : "#efe7d0";
        x.fillRect(20, y, 488, 70);
        x.fillStyle = bad ? "#fff" : "#1c2326";
        f(700, 21);
        x.fillText(l.text, 30, y + 27, 440);
        f(800, 26);
        t(`${l.qty} x ${money(l.unit)}`, 30, y + 58);
        f(900, 30);
        if (was) {
          x.fillStyle = "#a3241c";
          f(700, 22);
          t(money(was.got), 338, y + 58, true);
          x.fillRect(338 - x.measureText(money(was.got)).width, y + 49, x.measureText(money(was.got)).width, 3);
          x.fillStyle = "#0b6b2e";
          f(900, 30);
        }
        t(money(l.amount), 498, y + 59, true);
      });
      x.fillStyle = "#1c2326";
      x.fillRect(24, 458, 480, 4);
      f(700, 22);
      t("PPN 11%", 250, 492);
      t(money(i.ppn), 498, 492, true);
      f(900, 32);
      t("TOTAL", 210, 540);
      t(money(i.total), 498, 540, true);
      if (stamped) {
        x.save();
        x.translate(170, 470);
        x.rotate(-0.22);
        x.strokeStyle = x.fillStyle = "rgba(14,122,58,.9)";
        x.lineWidth = 11;
        x.beginPath();
        x.arc(0, 0, 100, 0, 7);
        x.stroke();
        x.textAlign = "center";
        f(900, 46);
        x.fillText("SETUJU", 0, 16);
        x.restore();
      }
      page.paint(cv);
    };
    const clear = () => {
      if (page.t) c.g.gl.deleteTexture(page.t);
      page.t = null;
      shown = "";
    };
    // ---- the balance swings like one
    let tip = 0,
      vt = 0,
      wrongT = 0,
      okT = 0,
      weighed = "",
      bar = 0,
      flap = 0,
      sent = -1,
      hit = 9,
      tug = 0,
      B = 0;
    const pan = (side: number, ang: number): V3 => [
      beam[0],
      beam[1] + side * 0.58 * Math.cos(ang),
      beam[2] - side * 0.58 * Math.sin(ang),
    ];
    // his own small stamp: from the pad to the slips in front of him, twice, and back
    const pad = a.stamp as V3,
      slips = a.slips as V3,
      small = c.part("stamp"),
      grip: V3 = [0, 0, 0.1];
    let held = false,
      at: V3 = [...pad];
    clerk.habits([
      () => {
        const up = V.add(slips, V.add(grip, [0.01, 0, 0.13])),
          on = V.add(slips, grip);
        return [
          { to: V.add(pad, grip), side: "R", hold: 0.12, look: pad, then: () => (held = true) },
          { to: up, side: "R", hold: 0.05, look: slips },
          { to: on, side: "R", hold: 0.16, pace: 1.3 },
          { to: up, side: "R", hold: 0.05 },
          { to: on, side: "R", hold: 0.16, pace: 1.3 },
          { to: V.add(pad, grip), side: "R", hold: 0.15, look: pad, then: () => (held = false) },
          { to: null, side: "R" },
        ];
      },
      // straightens his glasses by the side, so the hand stays off his face
      () => [
        { to: () => V.add(clerk.mouth(), [0.08, 0.13, 0.07]), side: "R", hold: 0.45 },
        { to: null, side: "R" },
      ],
    ]);
    // a cut leaves him in the dark until he has the lantern going
    let lit = false,
      asked = false;
    /** the hand needs this long to get to the cord, and the stamp waits for it */
    const PULL = 0.42;
    const drips = Array.from({ length: c.reduced ? 0 : c.small ? 7 : 15 }, (_, i) => ({
      u: (i + 0.5 + Math.sin(i * 5.1) * 0.35) / 15,
      t: (i * 0.377) % 1,
    }));
    return {
      step(dt, t) {
        const s = st();
        // the wire itself, running over its two wheels
        seg(w0, w1, 0.009, [0.3, 0.3, 0.3]);
        seg(V.add(w0, [0.02, 0, 0.2]), V.add(w1, [0.02, 0, 0.2]), 0.009, [0.25, 0.25, 0.25]);
        for (const d of drips) {
          d.t = (d.t + dt * 1.15) % 1;
          S.box(
            [4.1, mix(33.4, 40.2, d.u), 2.76 - 2.66 * d.t * d.t],
            [0.0035, 0.0035, 0.03 + d.t * 0.05],
            [0.62, 0.6, 0.58],
            0.03,
          );
        }
        const p = c.power();
        if (p.on) lit = asked = false;
        else {
          if (!asked) {
            asked = true;
            held = false;
            if (p.since < 2.6)
              clerk.do([
                {
                  to: V.add(a.flame, [0.09, 0.05, -0.05]),
                  side: "L",
                  hold: 0.35,
                  look: a.flame,
                  pace: 1.2,
                  then: () => (lit = true),
                },
                { to: null, side: "L" },
              ]);
          }
          if (p.since > 2.6 || c.reduced) lit = true;
        }
        B += ((lit ? 1 : 0) - B) * Math.min(1, dt * 3);
        at = held ? V.sub(clerk.hand("R"), grip) : V.mix(at, pad, c.reduced ? 1 : Math.min(1, dt * 14));
        small.put(at);
        page.self += ((p.on ? 0.8 : 0.34) - page.self) * Math.min(1, dt * 6);
        if (!s) return;
        // ---- where every invoice hangs
        const review = s.invoices.filter((i) => i.status === "review"),
          front = review[0],
          left = new Set(seen.keys());
        let stamping: Seen | null = null,
          open = false,
          atSlot = 0;
        // the next one waits its turn until the stamped sheet is on its way
        const wait = s.invoices.some((i) => i.approvedAt !== null && i.approvedAt >= 0 && s.t - i.approvedAt < 0.55 + PULL)
          ? 1
          : 0;
        for (const i of s.invoices) {
          let v = seen.get(i.id);
          if (!v) {
            if (i.status === "sent" && !seen.size && sent < 0) sent = s.sent;
            seen.set(
              i.id,
              (v = { y: w0[1] + 0.9, v: 0, at: s.t, approved: i.status === "sent" ? -9 : 0, flags: [], paid: false }),
            );
          }
          left.delete(i.id);
          if (i.flags.length) v.flags = i.flags;
          const q = review.indexOf(i);
          let y = w0[1];
          if (i.at === "reader") y = reader[1];
          else if (i.at === "checker") y = checker[1];
          else if (i.at === "desk") y = desk[1] + (q + wait > 0 ? 0.5 + (q + wait) * 0.27 : 0);
          if (i.approvedAt !== null) {
            const e = i.approvedAt < 0 ? 9 : s.t - i.approvedAt - PULL;
            if (!v.approved) {
              v.approved = 1;
              hit = -PULL;
              held = false;
              clerk.do([
                {
                  to: () => [cord[0], cord[1], cord[2] - tug * 0.09],
                  side: "L",
                  pace: 1.6,
                  hold: 0.45,
                  look: V.add(desk, [0, 0, -0.4]),
                },
                { to: null, side: "L" },
              ]);
            }
            if (e < 0.55) {
              stamping = v;
              y = desk[1];
              if (page.t && Math.abs(v.y - desk[1]) < 0.02) {
                if (e > 0.26 && shown !== `${i.id}ok`) {
                  shown = `${i.id}ok`;
                  paint(i, v.flags, true);
                  c.sound.play("breaker");
                }
                continue;
              }
            } else {
              // past the barrier it is folded, sealed, and gone
              if (shown === `${i.id}ok`) clear();
              open = e < 1.25;
              const go = clamp((e - 0.55) / 0.42),
                fold = clamp((e - 0.95) / 0.22),
                fly = clamp((e - 1.3) / 0.45);
              if (fly >= 1) {
                if (!v.paid && e < 8) {
                  v.paid = true;
                  flap = 1;
                  c.sound.play("arrive");
                }
                continue;
              }
              const y2 = mix(desk[1], gate[1] - 0.12, ease(go));
              if (fold < 1) {
                sheet(y2, w0[0] - 0.02, c.reduced ? 0 : -Math.sin(go * Math.PI) * 0.3, i, {
                  read: 1,
                  flags: [],
                  k: 1 - fold * 0.62,
                });
                if (go < 1) S.box([w0[0] - 0.03, y2 + 0.11, w0[2] - 0.62], [0.006, 0.2, 0.2], [0.04, 0.4, 0.14], 0.25, 0);
              } else {
                const f = ease(fly),
                  o = V.mix([w0[0] - 0.05, y2, w0[2] - 0.22], [slot[0] - 0.02, slot[1], slot[2]], f);
                o[2] += 0.2 * Math.sin(f * Math.PI);
                o[0] -= 0.4 * Math.sin(f * Math.PI);
                const w = mix(0.46, 0.24, f);
                S.box(o, [0.02, w, w * 0.62], [0.86, 0.72, 0.42], 0.35);
                S.box([o[0] - 0.012, o[1], o[2] + w * 0.12], [0.006, w * 0.96, 0.008], [0.4, 0.28, 0.1]);
                S.box([o[0] - 0.02, o[1], o[2] - w * 0.02], [0.02, w * 0.2, w * 0.2], [0.75, 0.03, 0.03], 0.5);
                atSlot = f;
              }
              continue;
            }
          }
          const was = v.y;
          v.y = c.reduced ? y : mix(v.y, y, 1 - Math.exp(-dt * 8.5));
          v.v = mix(v.v, dt > 0 ? (v.y - was) / dt : 0, Math.min(1, dt * 9));
          const swing = c.reduced ? 0 : clamp(v.v * -0.14, -0.5, 0.5) + Math.sin(t * 1.3 + i.id) * 0.012;
          // settled in front of the clerk it becomes the page you can read
          if (i === front && Math.abs(v.y - desk[1]) < 0.012) {
            v.y = desk[1];
            const k = `${i.id}/${i.flags.length}/${i.correctedAt}`;
            if (k !== shown) {
              shown = k;
              paint(i, v.flags, false);
            }
            S.box([w0[0], v.y, w0[2] - 0.03], [0.03, 0.05, 0.1], GOLD, 0.05);
            continue;
          }
          sheet(v.y, w0[0] + (q > 0 ? 0.05 * q : 0), swing, i, {
            read: i.status === "arriving" ? 0 : i.status === "reading" ? i.read.p : 1,
            flags: i.flags,
          });
        }
        for (const id of left) seen.delete(id);
        if (!front && !stamping && page.t) clear();
        // ---- the lens and its light, moving down the page
        const reading = s.invoices.find((i) => i.status === "reading"),
          L: V3 = reading ? [lens[0] - 0.02, reader[1], w0[2] - 0.12 - reading.read.p * 0.62] : [lens[0], lens[1] + 0.1, lens[2]];
        for (let q = 0; q < 10; q++) {
          const an = (q / 10) * 6.283,
            b = ((q + 1) / 10) * 6.283;
          seg(
            [L[0], L[1] + Math.cos(an) * 0.13, L[2] + Math.sin(an) * 0.13],
            [L[0], L[1] + Math.cos(b) * 0.13, L[2] + Math.sin(b) * 0.13],
            0.024,
            [0.6, 0.4, 0.13],
            0.1,
          );
        }
        seg([L[0], L[1], L[2] - 0.13], [lens[0], lens[1], lens[2] - 0.02], 0.016, [0.6, 0.4, 0.13]);
        if (reading) {
          S.box([L[0] + 0.05, L[1], L[2]], [0.004, W + 0.04, 0.03], [1, 0.95, 0.6], 2.2);
          c.sprites.put([L[0] - 0.04, L[1], L[2]], 0.3, [1, 0.85, 0.45], 0.9);
        }
        // ---- the balance: weighs line by line, and stays tipped for as long as a wrong line is waiting
        const weigh = s.invoices.find((i) => i.status === "checking"),
          stuck = s.invoices.find((i) => i.flags.length > 0);
        let l: Line | undefined, inv: Invoice | undefined;
        if (weigh) {
          const e = clamp((s.t - weigh.since - 0.25) / 0.72) * 3.99;
          l = weigh.lines[Math.floor(e)];
          inv = weigh;
          if (stuck === undefined && weigh.lines.some((x) => x.qty * x.unit !== x.amount) && e >= 2) l = weigh.lines[2];
        } else if (stuck) {
          l = stuck.lines.find((x) => x.id === stuck.flags[0].line);
          inv = stuck;
        } else {
          const done = s.invoices.filter((i) => i.correctedAt !== null && i.status === "review").at(-1);
          if (done && s.t - done.correctedAt! < 2.4) {
            l = done.lines.find((x) => seen.get(done.id)?.flags.some((f) => f.line === x.id));
            inv = done;
          }
        }
        const off = l ? l.amount - l.qty * l.unit : 0,
          key = l ? `${inv!.id}/${l.id}/${off}` : "";
        if (key !== weighed) {
          if (l && !off) {
            okT = 1;
            if (!c.reduced) vt += 0.9;
          }
          if (off) {
            wrongT = 1;
            c.sound.play("known");
            clerk.glance(beam, 1.6);
          }
          weighed = key;
        }
        okT = Math.max(0, okT - dt * 0.9);
        wrongT = off ? 1 : Math.max(0, wrongT - dt * 3);
        const goal = off ? 0.34 * Math.sign(off) : 0;
        if (c.reduced) tip = goal;
        else {
          vt += ((goal - tip) * 90 - vt * 5.2) * dt;
          tip = clamp(tip + vt * dt, -0.42, 0.42);
        }
        // +y is the left of the picture: what it should be. The heavy side is the right one, -y.
        const pl = pan(1, -tip),
          pr = pan(-1, -tip);
        seg(pl, pr, 0.045, GOLD, 0.12);
        S.box([beam[0] - 0.03, beam[1], beam[2]], [0.03, 0.11, 0.11], GOLD, 0.2);
        S.put(
          [0.02, 0, 0],
          [0, 0.022 * Math.cos(tip), -0.022 * Math.sin(tip)],
          [0, 0.3 * Math.sin(tip), 0.3 * Math.cos(tip)],
          [beam[0] - 0.05, beam[1] + 0.15 * Math.sin(tip), beam[2] + 0.15 * Math.cos(tip)],
          off ? RED : [0.8, 0.78, 0.7],
          off ? 0.9 : 0.1,
        );
        for (const [q, k] of [
          [pl, 1],
          [pr, -1],
        ] as [V3, number][]) {
          const base: V3 = [q[0], q[1], q[2] - 0.62];
          for (const u of [-0.2, 0.2]) seg(q, [base[0], base[1] + u, base[2]], 0.007, [0.5, 0.36, 0.15]);
          S.box(base, [0.3, 0.46, 0.022], GOLD, 0.12);
          S.box([base[0], base[1], base[2] - 0.02], [0.22, 0.32, 0.022], GOLD, 0.06);
          if (!l) continue;
          const full = 0.15 + 0.2 * Math.min(1, (l.qty * l.unit) / 4.4e6),
            n = Math.min(4, l.qty);
          if (k > 0)
            for (let j = 0; j < n; j++)
              S.box(
                [base[0], base[1], base[2] + 0.012 + (full / n) * (j + 0.5)],
                [0.2, 0.26, full / n - 0.012],
                j % 2 ? [0.9, 0.62, 0.08] : [0.95, 0.72, 0.16],
                0.14,
              );
          else {
            const h = full * Math.pow(l.amount / (l.qty * l.unit), 7);
            S.box(
              [base[0], base[1], base[2] + 0.012 + h / 2],
              [0.2, 0.26, h],
              off ? RED : [0.95, 0.72, 0.16],
              off ? 0.8 + (c.reduced ? 0 : Math.sin(t * 7) * 0.25) : 0.14,
            );
            if (off) c.sprites.put([base[0] - 0.14, base[1], base[2] + h / 2], 0.4, RED, 0.5);
          }
        }
        // its lamp: red while it's tipped, green when the two sides agree
        const lc: V3 = wrongT > 0.05 ? RED : okT > 0.05 ? GREEN : [0.5, 0.42, 0.25],
          lv = wrongT > 0.05 ? (c.reduced || t % 0.9 < 0.55 ? 3 : 0.5) : okT > 0.05 ? 2.4 * Math.min(1, okT * 3) : 0.06,
          lp: V3 = [beam[0], beam[1], beam[2] + 0.42];
        S.box([lp[0], lp[1], lp[2] - 0.075], [0.09, 0.09, 0.04], GOLD);
        S.box(lp, [0.11, 0.11, 0.11], V.mul(lc, 0.6), lv);
        c.sprites.put([lp[0] - 0.08, lp[1], lp[2]], 0.36, lc, lv * 0.3);
        // ---- the big stamp
        hit += dt;
        const down = c.reduced
          ? hit > 0 && hit < 0.5
            ? 1
            : 0
          : hit < 0.26
            ? ease(clamp(hit / 0.26))
            : 1 - ease(clamp((hit - 0.4) / 0.5));
        press.put(hinge, 0, mix(1.32, 0.0, down));
        tug = c.reduced ? 0 : ease(clamp((hit + 0.02) / 0.2)) * (1 - ease(clamp((hit - 0.32) / 0.3)));
        seg([cord[0], cord[1], cord[2] - tug * 0.09], [cord[0], cord[1], 2.9], 0.007, [0.7, 0.62, 0.45]);
        S.box([cord[0], cord[1], cord[2] - 0.02 - tug * 0.09], [0.04, 0.04, 0.07], [0.75, 0.08, 0.05], 0.1);
        // ---- the barrier lifts for a stamped one only
        bar += ((open || (stamping && hit > 0.4) ? 1 : 0) - bar) * (c.reduced ? 1 : Math.min(1, dt * 13));
        const an = bar * 1.45;
        for (let q = 0; q < 6; q++) {
          const r = 0.06 + q * 0.105;
          S.put(
            [0.03, 0, 0],
            [0, 0.105 * Math.cos(an), 0.105 * Math.sin(an)],
            [0, -0.11 * Math.sin(an), 0.11 * Math.cos(an)],
            [gate[0] - 0.02, gate[1] + r * Math.cos(an), gate[2] + r * Math.sin(an)],
            q % 2 ? [0.85, 0.83, 0.76] : [0.85, 0.08, 0.05],
            0.14,
          );
        }
        S.box([gate[0] - 0.05, gate[1], gate[2]], [0.05, 0.09, 0.09], bar > 0.5 ? GREEN : RED, 1.6);
        // ---- the slot swallows it
        flap = Math.max(0, flap - dt * 1.6);
        if (sent !== s.sent) sent = s.sent;
        if (atSlot > 0.6 || flap > 0) {
          S.box([slot[0] - 0.01, slot[1], slot[2]], [0.02, 0.3, 0.08], [1, 0.8, 0.35], 1.6 * Math.max(flap, atSlot));
          c.sprites.put([slot[0] - 0.08, slot[1], slot[2]], 0.4, [1, 0.75, 0.35], Math.max(flap, atSlot) * 0.9);
        }
        if (B > 0.05) c.sprites.put(a.flame, 0.35, [1, 0.6, 0.22], 0.7 * B);
      },
      light: (ch) =>
        ch === "B"
          ? B * (c.reduced ? 1 : 0.95 + 0.05 * Math.sin(performance.now() * 0.009) * Math.sin(performance.now() * 0.0041))
          : c.power().on
            ? 1
            : 0,
      lamps: () => [
        [B > 0.5 ? V.add(a.flame, [-0.4, 0.1, 0.35]) : [4.2, 36.25, 2.6], B > 0.5 ? [0.85, 0.48, 0.2] : [2.5, 1.75, 1.05]],
        [
          [4.0, 38.9, 2.5],
          [2.2, 1.55, 0.95],
        ],
      ],
      hits(): Hit[] {
        const s = st(),
          bad = s?.invoices.some((i) => i.flags.length > 0);
        return [
          { id: bad ? "correct" : "approve", p: V.add(desk, [0, 0, -0.42]), r: 0.4 },
          { id: "correct", p: beam, r: 0.55 },
          { id: "wrong", p: V.add(reader, [0, 0.1, -0.4]), r: 0.42 },
          { id: "right", p: [4.4, 39.0, 0.95], r: 0.35 },
        ];
      },
      dispose() {
        page.free();
      },
    };
  },
};

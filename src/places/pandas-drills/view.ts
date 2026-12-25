import type { Ctx, Hit, PlaceView, ViewModule } from "@/world/view";
import { clamp, ease, mix, V, type V3 } from "@/world/math";
import type { Move, Person } from "@/world/rig";
import { paintSign, signFont } from "@/world/sign";
import { paint } from "@/places/paint";
import { Stage } from "@/world/stage";
import type { State } from "./sim";
/**
 * What you see is the sim's state and nothing else:
 *   the board has the exercise's table and the answer as it is typed
 *   running it sweeps the table. A right answer lights the three columns, a wrong name leaves one dark and gets underlined
 *   the teacher's stick goes from the misspelled word to the column it should have been
 *   offline is the cable that drops off the box on the post. The board and the laptops don't notice
 */
const LED: V3 = [0.25, 0.75, 1],
  RED: V3 = [1, 0.04, 0.03],
  LIT: V3 = [1, 0.62, 0.12],
  MONO = "ui-monospace, 'Cascadia Mono', Consolas, Menlo, 'DejaVu Sans Mono', monospace";
const W = 1280,
  H = 500,
  // the table, the two lines of code
  TX = [44, 232, 494, 668],
  TY = 34,
  ROW = 45,
  CX = 44,
  CY = [336, 398],
  CH = 27.4,
  FS = 45.6;

export const view: ViewModule = {
  stop: {
    eye: [2.75, 66.0, 1.4],
    at: [-4.5, 66.45, 2.95],
    w: 8.6,
    h: 6.7,
    phone: { eye: [3.0, 66.2, 1.4], at: [-4.5, 66.4, 3.05], w: 7.6, h: 6.4 },
  },
  tint: { A: [1.65, 1.22, 0.72], B: [0.75, 1.05, 1.6] },
  create(c: Ctx): PlaceView {
    const a = c.anchors,
      st = () => c.sim()?.state as State | undefined,
      side = c.plot.side,
      X = (u: number, d: number, z: number): V3 => [side * (4.7 - d), c.plot.y + u, z],
      stage = new Stage(
        c,
        c.small ? 230 : 270,
        [
          [X(1.4, -0.2, 2.7), [1.5, 1.1, 0.65]],
          [X(4.2, -0.2, 2.7), [1.5, 1.1, 0.65]],
          [X(7.2, -0.1, 2.7), [1.5, 1.1, 0.65]],
          [X(4.2, -2.2, 3.1), [1.1, 0.85, 0.55]],
        ],
        0.3,
      ),
      at = stage.at,
      S = stage.boxes;
    const sign = c.board(a.sign, 1);
    {
      const [p, q, , r] = a.sign as V3[];
      sign.paint(
        paintSign(
          {
            title: "pandas-drills",
            line: "exercises that check themselves, even offline",
            bg: paint["pandas-drills"].ground,
            ink: paint["pandas-drills"].ink,
            edge: paint["pandas-drills"].accent,
          },
          V.len(V.sub(q, p)) / V.len(V.sub(r, p)),
          c.small ? 1024 : 1600,
        ),
      );
    }
    // ---- the board
    const board = c.board(a.board, 1),
      bx = document.createElement("canvas").getContext("2d")!,
      [f0, f1, g0, g1, fd] = a.face as number[],
      /** a point of the picture on the board, in the street */
      spot = (x: number, y: number, off = 0): V3 => at(mix(f0, f1, x / W), fd + off, mix(g1, g0, y / H));
    bx.canvas.width = c.small ? 800 : W;
    bx.canvas.height = Math.round((bx.canvas.width / W) * H);
    bx.scale(bx.canvas.width / W, bx.canvas.width / W);
    const split = (t: string) => {
      const i = t.indexOf("[[");
      return i < 0 ? [t, ""] : [t.slice(0, i + 2), "  " + t.slice(i + 2)];
    };
    const WORD = { from: 14, len: 9 }; // 'prodcut' with its quotes, on the second line
    const paintBoard = (s: State, chars: number, sweep: number, mark: number) => {
      const x = bx,
        { attempt: k, table, exercise } = s,
        typo = k.kind === "typo",
        judged = k.step === "grading" || k.step === "passed" || k.step === "hint";
      x.fillStyle = "#12332a";
      x.fillRect(0, 0, W, H);
      // yesterday's lesson, wiped with a dry cloth
      for (let i = 0; i < 26; i++) {
        x.fillStyle = `rgba(220,235,225,${0.012 + (i % 4) * 0.006})`;
        x.beginPath();
        x.ellipse((i * 337) % W, (i * 173) % H, 150 + ((i * 61) % 160), 26 + ((i * 17) % 40), -0.2 + (i % 5) * 0.1, 0, 7);
        x.fill();
      }
      x.textBaseline = "alphabetic";
      x.textAlign = "left";
      const right = TX[3] + 8;
      table.columns.forEach((n, i) => {
        const l = TX[i],
          w = (i < 2 ? TX[i + 1] : right) - l,
          miss = typo && i === 1;
        if (judged && !miss) {
          x.fillStyle = k.step === "passed" ? "rgba(70,214,120,.42)" : "rgba(255,213,70,.30)";
          x.fillRect(l - 10, TY - 6, w - 6, ROW * 5 + 6);
        }
        if (k.step === "hint" && miss) {
          x.strokeStyle = "#ffd546";
          x.lineWidth = 6;
          x.strokeRect(l - 10, TY - 6, w - 6, ROW + 4);
        }
        x.fillStyle = k.step === "hint" && miss ? "#ffd546" : "#ffffff";
        x.font = `800 34px ${signFont()}`;
        x.fillText(n, l, TY + 32);
        x.font = `600 33px ${signFont()}`;
        x.fillStyle = "#e4e9df";
        table.rows.forEach((r, j) => x.fillText(String(r[i]), l, TY + 32 + ROW * (j + 1)));
      });
      x.fillStyle = "rgba(240,245,235,.75)";
      x.fillRect(TX[0] - 10, TY + ROW, right - TX[0], 4);
      if (sweep >= 0) {
        x.fillStyle = "rgba(120,215,255,.34)";
        x.fillRect(TX[0] - 14, TY + 2 + ROW * 5 * sweep - ROW / 2, right - TX[0] + 8, ROW);
      }
      // which exercise this is
      x.fillStyle = "#ffd546";
      x.font = `900 40px ${signFont()}`;
      x.fillText(`${exercise.number} of ${exercise.of}`, 742, 70);
      x.fillStyle = "#ffffff";
      x.font = `800 46px ${signFont()}`;
      x.fillText("Pick the columns", 742, 128, 500);
      x.fillText("you need", 742, 180, 500);
      // the answer
      x.fillStyle = "rgba(240,245,235,.3)";
      x.fillRect(CX - 10, 280, W - 2 * CX + 20, 3);
      const lines = split(k.code.text);
      let left = chars;
      x.font = `700 ${FS}px ${MONO}`;
      lines.forEach((l, i) => {
        const part = l.slice(0, Math.max(0, i ? left + 2 : left));
        left -= i ? l.length - 2 : l.length;
        [...part].forEach((h, j) => {
          const wrong = k.step === "hint" && i === 1 && j >= WORD.from && j < WORD.from + WORD.len;
          x.fillStyle = wrong ? "#ff8f7a" : h === "'" || part.slice(0, j).split("'").length % 2 === 0 ? "#ffe08a" : "#ffffff";
          x.fillText(h, CX + j * CH, CY[i]);
        });
      });
      if (!k.code.text) {
        x.fillStyle = "rgba(240,245,235,.55)";
        x.fillText("result = ", CX, CY[0]);
      }
      if (k.step === "typing") {
        const one = chars <= lines[0].length,
          j = k.code.text ? (one ? chars : chars - lines[0].length + 2) : 9;
        x.fillStyle = "#ffd546";
        x.fillRect(CX + j * CH + 2, CY[k.code.text && !one ? 1 : 0] - 36, 5, 46);
      }
      if (k.step === "hint") {
        // a wavy red line, and what it should have been
        x.strokeStyle = "#ff4a36";
        x.lineWidth = 7;
        x.beginPath();
        const l = CX + WORD.from * CH,
          w = WORD.len * CH * mark;
        for (let q = 0; q <= w; q += 4) x.lineTo(l + q, CY[1] + 18 + Math.sin(q * 0.2) * 6);
        x.stroke();
        x.fillStyle = "#ffd546";
        x.font = `900 48px ${signFont()}`;
        x.globalAlpha = mark;
        x.fillText(k.hint ?? "", CX + 2, 474);
        x.globalAlpha = 1;
      }
      if (k.step === "passed") {
        x.strokeStyle = "#46e07c";
        x.lineWidth = 26;
        x.lineCap = x.lineJoin = "round";
        x.beginPath();
        x.moveTo(1010, 224);
        const q = clamp(mark * 3),
          e = clamp(mark * 1.5 - 0.5);
        x.lineTo(1010 + 52 * q, 224 + 46 * q);
        if (e) x.lineTo(1062 + 130 * e, 270 - 150 * e);
        x.stroke();
        x.fillStyle = "#46e07c";
        x.font = `900 48px ${signFont()}`;
        x.globalAlpha = mark;
        x.fillText("Correct", CX + 2, 474);
        x.globalAlpha = 1;
      }
      board.paint(x.canvas);
    };
    // ---- the class
    const guru = c.person("guru"),
      pupils = [1, 2, 3].map((i) => c.person(`pupil${i}`)),
      tops = a.laptops as { lid: V3[]; keys: V3 }[],
      keys = tops.map((l) => at(...l.keys)),
      across = tops.map((l) => V.norm(V.sub(l.lid[1], l.lid[0]))),
      router = at(...(a.router as V3)),
      mast = at(...(a.mast as V3)),
      boardMid = spot(500, 300),
      typing = (i: number, n: number, pace: number): Move[] => [
        ...Array.from({ length: n }, (_, j): Move => ({
          to: V.add(V.add(keys[i], V.mul(across[i], (j % 2 ? 1 : -1) * (0.03 + ((j * 7) % 5) * 0.018))), [
            0,
            0,
            j % 3 ? 0 : 0.025,
          ]),
          side: j % 2 ? "L" : "R",
          look: keys[i],
          pace,
          hold: 0.01,
        })),
        { to: null, side: "L" },
        { to: null, side: "R" },
      ],
      /** both arms up. They sit with their backs to us, so the left hand is the one on the right */
      cheer = (p: Person, up: boolean) =>
        (["L", "R"] as const).forEach((k, j) => {
          const h = p.home();
          p.reach(up ? [h[0] - 0.08, h[1] + (j ? -0.3 : 0.3), h[2] + 1.04 - j * 0.05] : null, k, 1.15 - j * 0.12);
        });
    pupils.forEach((p, i) =>
      p.habits([
        () => typing(i, 7, 2),
        () => [{ to: null, look: boardMid, hold: 1.8 }],
        () => typing(i, 5, 1.6),
        () => [
          { to: () => V.add(p.mouth(), [0.02, 0.04, -0.07]), side: "R", look: boardMid, hold: 1.7 },
          { to: null, side: "R" },
        ],
        () => [{ to: null, look: () => pupils[(i + 1) % 3].mouth(), hold: 1.3 }],
      ]),
    );
    /** the stick is a bamboo pole. At rest it stands on the floor beside her like a staff, to point she lays it on the board */
    const POLE = 1.6,
      foot = guru.home(),
      staff: V3 = [foot[0] + 0.24, foot[1] + 0.3, foot[2] + 1.08],
      shoulder: V3 = [foot[0] - 0.05, foot[1] + 0.17, foot[2] + 1.34],
      REST = (): V3 => {
        const h = guru.hand("R");
        return [h[0] + 0.03, h[1] + 0.05, foot[2] + POLE];
      };
    let tip: V3 | null = null,
      tipV: V3 = [0, 0, 0],
      aim: V3 | null = null,
      goalAt: V3 | null = null;
    const word = spot(CX + (WORD.from + 4.5) * CH, CY[1] + 30, 0.05),
      head = spot((TX[1] + TX[2]) / 2 - 40, TY + 40, 0.05),
      hold = () => V.add(shoulder, V.mul(V.norm(V.sub(goalAt!, shoulder)), 0.47)),
      point = (p: V3 | null) => {
        if (p === aim) return;
        aim = p;
        if (p) goalAt = p;
        guru.reach(p ? hold() : staff, "R", 1.1);
      };
    guru.room = { x: [-0.05, 0.1], y: [-0.1, 0.1] };
    guru.reach(staff, "R");
    guru.habits([
      () => [{ to: null, side: "L", hold: 1.8, look: () => pupils[0].mouth() }],
      // not while the other arm points: she would have to turn away from the board for it
      () =>
        aim
          ? [{ to: null, side: "L", hold: 1.8, look: () => pupils[1].mouth() }]
          : [
              { to: () => V.add(guru.mouth(), [0.03, 0.02, -0.06]), side: "L", look: boardMid, hold: 1.6 },
              { to: null, side: "L" },
            ],
      () => [{ to: null, side: "L", hold: 1.8, look: () => pupils[2].mouth() }],
    ]);
    let shown = "",
      step = "",
      id = -1,
      online = true,
      fall = 1,
      since = 0,
      cheered = false,
      on = 1,
      glow = 0.6;
    return {
      step(dt, t) {
        const s = st(),
          p = c.power();
        stage.begin();
        const lv = p.on ? (c.reduced || p.since > 0.9 || p.since < 0 ? 1 : Math.sin(p.since * 36) > 0 ? 0.75 : 0.1) : 0;
        on += (lv - on) * Math.min(1, dt * 26);
        stage.k = on;
        stage.rest = [0.04, 0.06, 0.1];
        sign.self = 0.07 + 0.9 * on;
        board.self = 0.2 + 0.72 * on;
        if (!s) return;
        const k = s.attempt;
        since += dt;
        if (k.id !== id || k.step !== step) {
          const fresh = id >= 0,
            again = k.id !== id;
          id = k.id;
          step = k.step;
          since = 0;
          cheered = fresh && k.step === "passed";
          if (fresh && again) {
            cheer(pupils[0], false);
            cheer(pupils[2], false);
            point(null);
            pupils[1].do(typing(1, 11, 2.4));
            guru.do([{ to: null, side: "L", look: () => pupils[1].mouth(), hold: 1.4 }]);
          } else if (fresh && k.step === "running") {
            c.sound.play("known");
            pupils.forEach((x) => x.glance(boardMid, 1.6));
            guru.do([{ to: null, side: "L", look: boardMid, hold: 1.4 }]);
          } else if (fresh && k.step === "hint") {
            c.sound.play("plug");
            point(word);
            guru.do([{ to: null, side: "L", look: () => pupils[1].mouth(), hold: 4 }]);
            pupils[1].do([
              { to: () => V.add(pupils[1].mouth(), [0.02, -0.1, 0.17]), side: "R", look: boardMid, hold: 2.6, pace: 1.1 },
              { to: null, side: "R", look: boardMid, hold: 0.4 },
            ]);
            pupils[0].glance(word, 3);
            pupils[2].glance(word, 3);
          } else if (fresh && k.step === "passed") {
            c.sound.play("arrive");
            point(null);
            guru.nod();
            pupils.forEach((x) => {
              x.do([]);
              x.glance(boardMid, 2.4);
            });
          }
        }
        // one after the other, the one who typed it first
        if (k.step === "passed" && cheered)
          pupils.forEach((x, i) => {
            const d = [0.28, 0, 0.45][i];
            for (const [w, up] of [
              [d, true],
              [d + 1.9, false],
            ] as const)
              if (since > w && since - dt <= w) cheer(x, up);
          });
        // the stick goes from the word that is wrong to the one that is right, and back
        if (k.step === "hint" && aim) point(since > 13 ? null : c.reduced || since % 6 > 2.6 ? head : word);
        if (s.online !== online) {
          online = s.online;
          c.sound.play(online ? "plug" : "cut");
          pupils.forEach((x) => x.glance(router, 1.3));
          guru.glance(router, 1.5);
        }
        const grip = guru.hand("R"),
          goal = aim ?? REST();
        if (!tip || c.reduced) [tip, tipV] = [goal, [0, 0, 0]];
        else {
          tipV = V.add(tipV, V.mul(V.sub(V.mul(V.sub(goal, tip), 46), V.mul(tipV, 13.5)), dt));
          tip = V.add(tip, V.mul(tipV, dt));
        }
        // it slides through her hand, always as long as it is
        const dirR = V.norm(V.sub(tip, grip)),
          sx = V.norm(V.cross(dirR, [0.3, 0.2, 1])),
          sy = V.cross(sx, dirR);
        S.put(V.mul(sx, 0.018), V.mul(sy, 0.018), V.mul(dirR, POLE), V.sub(tip, V.mul(dirR, POLE / 2)), [0.66, 0.42, 0.16], 0.12);
        S.box(tip, [0.035, 0.035, 0.035], RED, 0.5);
        // ---- the board
        const chars = Math.round(k.code.text.length * (c.reduced ? 1 : k.code.p)),
          sweep = k.step === "running" && !c.reduced ? clamp(since / 0.75) : -1,
          mark = k.step === "hint" || k.step === "passed" ? (c.reduced ? 1 : ease(clamp(since / 0.55))) : 0,
          key = `${k.id}${k.step}${chars}|${Math.round(sweep * 8)}|${Math.round(mark * 7)}`;
        if (key !== shown) {
          shown = key;
          paintBoard(s, chars, sweep, mark);
        }
        // ---- laptops. They do the running, so they are what lights up
        const run = k.step === "running" || k.step === "grading";
        glow += ((run ? 1.25 : 0.6) - glow) * Math.min(1, dt * 7);
        tops.forEach((q, i) => {
          const [o, r0, , u0] = q.lid,
            r = V.sub(r0, o),
            u = V.sub(u0, o),
            n = V.norm(V.cross(r, u)),
            put = (x: number, y: number, w: number, h: number, col: V3, e: number, lift = 0) =>
              S.put(
                V.mul(r, w),
                V.mul(u, h),
                V.mul(n, 0.004),
                V.add(V.add(V.add(o, V.mul(r, x)), V.mul(u, y)), V.mul(n, lift)),
                col,
                e,
              );
          put(0.5, 0.5, 1, 1, [0.1, 0.3, 0.45], 0.7 * glow);
          const n1 = i === 1 ? Math.ceil(clamp(chars / 52) * 4) : 4;
          for (let j = 0; j < n1; j++)
            put(
              0.36 + (j % 2) * 0.05,
              0.82 - j * 0.15,
              0.5 + ((j * 5 + i) % 3) * 0.08,
              0.06,
              k.step === "hint" && i === 1 && j === 1 ? RED : [0.9, 0.95, 1],
              1.5,
              0.004,
            );
          if (run && !c.reduced) put(0.5, 0.12, clamp(since / 0.8) * 0.9, 0.08, LIT, 3, 0.006);
        });
        // ---- fifteen lanterns, one an exercise
        const L = a.lanterns as V3[];
        L.forEach((q, i) => {
          const done = i < s.exercise.number - 1 || (i === s.exercise.number - 1 && s.exercise.done),
            open = i === s.exercise.number - 1 && !done,
            sway = c.reduced ? 0 : Math.sin(t * 1.3 + i * 0.7) * 0.012,
            o = at(q[0] + sway, q[1], q[2]),
            e = done ? 3.4 : open ? 0.35 + 0.3 * (c.reduced ? 1 : 0.5 + 0.5 * Math.sin(t * 2.6)) : 0.09;
          S.box(o, [0.14, 0.14, 0.17], done ? LIT : [0.85, 0.5, 0.2], e);
          for (const z of [-0.095, 0.095]) S.box(V.add(o, [0, 0, z]), [0.09, 0.09, 0.024], [0.42, 0.04, 0.04], 0.05);
          if (done) c.sprites.put(V.add(o, stage.dir(0, 0.06, 0)), 0.42, [1, 0.6, 0.15], 0.7);
        });
        // ---- the internet. The cable hangs in its box, or down from the mast
        fall += ((s.online ? 1 : 0) - fall) * (c.reduced ? 1 : Math.min(1, dt * (s.online ? 7 : 4.5)));
        const plug = V.add(router, stage.dir(0, 0.03, -0.12)),
          swing = c.reduced ? 0 : Math.sin(t * 2.4) * 0.12 * (1 - fall),
          loose = V.add(mast, [side * -0.32, 0.34 + swing, -2.05]),
          end = V.mix(loose, plug, fall),
          rope = (v: number): V3 => {
            const o = V.mix(mast, end, v),
              b = Math.sin(v * Math.PI);
            // out over the edge of the roof and in again under it
            o[0] -= side * b * (0.42 * fall + 0.18 * (1 - fall));
            o[1] += b * (0.12 * fall + swing * 0.5);
            return o;
          },
          N = 14;
        for (let i = 0; i < N; i++) {
          const o = rope(i / N),
            d = V.sub(rope((i + 1) / N), o),
            y = V.norm(V.cross(d, [1, 0, 0.2])),
            z = V.norm(V.cross(y, d));
          S.put(V.mul(y, 0.03), V.mul(z, 0.03), V.mul(d, 1.04), V.add(o, V.mul(d, 0.5)), [0.1, 0.36, 0.8], 0.35);
        }
        S.box(end, [0.07, 0.07, 0.11], [0.85, 0.85, 0.8], 0.2);
        const live = s.online && on > 0.3;
        if (live && fall > 0.9)
          for (let i = 0; i < 4; i++) {
            const v = c.reduced ? (i + 0.5) / 4 : (t * 0.5 + i / 4) % 1,
              o = rope(i % 2 ? v : 1 - v);
            S.box(o, [0.06, 0.06, 0.06], LED, 5);
            c.sprites.put(o, 0.24, LED, 0.6);
          }
        // three rings of signal over the mast, and the lamps on the box
        const top = V.add(mast, stage.dir(0, 0.02, 0.2));
        for (let q = 0; q < 3; q++) {
          const rr = 0.17 + q * 0.15,
            m = 5 + q * 2,
            w = live ? (c.reduced ? 1 : 0.55 + 0.45 * Math.sin(t * 5 - q * 1.1)) : 0;
          for (let i = 0; i < m; i++) {
            const f = -0.8 + (1.6 * (i + 0.5)) / m,
              r = stage.dir(Math.cos(f), 0, -Math.sin(f)),
              u = stage.dir(Math.sin(f), 0, Math.cos(f));
            S.put(
              V.mul(r, (1.66 * rr) / m),
              V.mul(u, 0.05),
              stage.dir(0, 0.02, 0),
              V.add(top, V.mul(u, rr)),
              live ? LED : [0.14, 0.15, 0.17],
              live ? 0.4 + 3 * w : 0.05,
            );
          }
        }
        c.sprites.put(V.add(top, [0, 0, 0.25]), 0.7, LED, live ? 0.22 : 0);
        if (!s.online) {
          // struck through
          const w = c.reduced || Math.sin(t * 4) > -0.4 ? 1 : 0.3,
            o = V.add(top, stage.dir(0, 0.04, 0.26));
          for (const q of [-1, 1]) {
            const r = stage.dir(0.707, 0, 0.707 * q),
              u = stage.dir(-0.707 * q, 0, 0.707);
            S.put(V.mul(r, 0.62), V.mul(u, 0.075), stage.dir(0, 0.02, 0), o, RED, 2.4 * w);
          }
          c.sprites.put(o, 0.7, RED, 0.4 * w);
        }
        for (let i = 0; i < 3; i++)
          S.box(
            V.add(router, stage.dir((i - 1) * 0.08, 0, 0.04)),
            [0.02, 0.04, 0.04],
            live ? LED : RED,
            live ? 3 + 2 * (c.reduced ? 0 : Math.sin(t * (9 + i * 4))) : s.online ? 0.05 : 4,
          );
        c.sprites.put(router, live ? 0.25 : 0.4, s.online ? LED : RED, live ? 0.4 : s.online ? 0 : 0.7);
        // rain off the long eave
        if (!c.reduced)
          for (let i = 0; i < (c.small ? 14 : 30); i++) {
            const f = (t * (1 + ((i * 0.37) % 0.5)) + i * 0.29) % 1,
              u = ((i * 0.618) % 1) * 8.5;
            c.boxes.box(at(u, 1.17, mix(3.16, 0.12, f * f)), [0.005, 0.005, 0.05 + f * 0.1], [0.6, 0.7, 0.72], 0.05);
          }
      },
      light: (ch) => (ch === "B" ? glow : on),
      lamps: () => [
        [at(4.2, 1.5, 2.6), V.mul([1.5, 1.1, 0.6], on)],
        [at(1.4, 1.1, 2.5), V.mul([0.9, 0.66, 0.36], on)],
      ],
      hits(): Hit[] {
        const s = st();
        return [
          { id: "typo", p: spot(520, 380), r: 0.55 },
          { id: "right", p: V.add(keys[1], [0, 0, 0.12]), r: 0.4 },
          { id: s?.online === false ? "online" : "offline", p: router, r: 0.45 },
          { id: s?.online === false ? "online" : "offline", p: V.add(mast, [0, 0, 0.2]), r: 0.5 },
        ];
      },
      draw: (d) => stage.draw(d),
      dispose() {
        stage.dispose();
        sign.free();
        board.free();
      },
    };
  },
};

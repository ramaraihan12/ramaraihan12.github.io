import { Loose, pose, type Pose } from "@/world/loose";
import type { Move } from "@/world/rig";
import { clamp, ease, mix, V, type V3 } from "@/world/math";
import type { Ctx, Hit, PlaceView, ViewModule } from "@/world/view";
import type { State, Where } from "./sim";

/**
 * What you see is the sim's state and nothing else:
 *   the paper on the overhead wire = the chat, red when the customer is upset
 *   the mill on the counter = the bot: eyes open and wheel turning while it has the chat, eyes shut once a person does
 *   the drawer that slides out = the order was found with that email; it stays shut when the email doesn't match
 *   the lamp over the ledger = a person has the chat; the orange tags on the wall = tickets opened so far
 */
const WARM: V3 = [2.55, 1.62, 0.9],
  LANTERN: V3 = [2.6, 1.35, 0.5];
export const view: ViewModule = {
  stop: {
    eye: [1.55, 18.75, 1.5],
    at: [-4.5, 15.85, 2.12],
    w: 7.1,
    h: 4.55,
    phone: { eye: [1.75, 18.3, 1.5], at: [-4.5, 15.85, 2.2], w: 7.2, h: 4.9 },
  },
  tint: { A: [...WARM], B: [2.5, 2.0, 1.35] },
  create(c: Ctx): PlaceView {
    const a = c.anchors,
      st = () => c.sim()?.state as State | undefined,
      loose = new Loose(c, "shop-support-bot", 5200),
      mas = c.person("mas"),
      mbak = c.person("mbak"),
      up = (p: V3, z: number): V3 => [p[0], p[1], p[2] + z],
      { mast, post, cab, take, mouth, wheel, drawer, bell, scale, beans } = a as Record<string, V3>,
      fwd = a.fwd as V3,
      rgt = a.rgt as V3,
      eyes = a.eyes as V3[],
      hooks = a.hooks as V3[],
      ledger = a.ledger as V3[],
      FACE = -1.08; // turns a paper to whoever stands at the kerb
    const sag = (p: V3, q: V3, t: number, s = 0.03): V3 => up(V.mix(p, q, t), -s * 4 * t * (1 - t));
    const end: Record<Where, V3> = { customer: post, bot: mast, orders: cab, person: take };
    /** the part of the trip that hangs from the wire: from one end through the mill's mast */
    const ride = (from: Where, to: Where, e: number): V3 => {
      const A = end[from],
        B = end[to];
      if (from === "bot" || to === "bot") return sag(A, B, e);
      return e < 0.5 ? sag(A, mast, e * 2) : sag(mast, B, e * 2 - 1);
    };

    // ---- the customer and the person at the back
    let held = false, // she has the paper in her hand
      scoop = false,
      full = false,
      pan = 0,
      angry = 0;
    // in front of her chest, a point that stays put: one that follows her mouth pulls her over the counter
    const read = V.add(mbak.home(), [0.36, 0.08, 1.08]),
      rest = (side: "L" | "R"): Move => ({ to: null, side }),
      ring = (): Move[] => [
        { to: up(bell, 0.13), side: "L", look: bell, pace: 2.6 },
        { to: bell, side: "L", pace: 3, then: () => ding() },
      ],
      ding = () => {
        angry = 1;
        c.sound.play("till");
      };
    mas.habits([
      () => [
        { to: up(bell, 0.02), side: "L", look: bell, hold: 0.6 },
        rest("L"),
      ],
      () => [{ to: () => V.add(mas.mouth(), [0.02, -0.05, 0.02]), side: "R", hold: 1.1, look: a.face }, rest("R")],
      () => [{ to: null, look: drawer, hold: 1.8 }],
    ]);
    mbak.habits([
      () => [
        { to: up(beans, 0.1), side: "L", look: beans, then: () => (scoop = true), hold: 0.1 },
        { to: up(beans, 0.02), side: "L", look: beans, hold: 0.35, then: () => (full = true) },
        { to: up(beans, 0.2), side: "L", look: beans, pace: 0.9 },
        {
          to: V.add(scale, [-0.02, -0.17, 0.12]),
          side: "L",
          look: scale,
          hold: 0.5,
          then: () => {
            full = false;
            pan = Math.min(1, pan + 0.5);
          },
        },
        { to: up(beans, 0.08), side: "L", look: scale, then: () => (scoop = false) },
        rest("L"),
      ],
      () => [
        { to: ledger[0], side: "R", look: ledger[0], hold: 0.3 },
        { to: ledger[1], side: "R", look: ledger[0], pace: 0.7 },
        { to: V.add(ledger[0], [-0.045, 0, 0]), side: "R", look: ledger[0], pace: 1.4 },
        { to: V.add(ledger[1], [-0.045, 0.03, 0]), side: "R", look: ledger[0], pace: 0.7, hold: 0.4 },
        rest("R"),
      ],
      () => [{ to: null, look: () => mas.mouth(), hold: 1.6 }],
    ]);

    let chat = -1,
      step = "",
      turn = 0,
      spin = 0.35,
      open = 1,
      blink = 3,
      slide = 0,
      rattle = 0,
      person = st()?.chat.holder === "person" ? 1 : 0,
      B = person,
      dark = 0,
      tags = st()?.handedOver ?? 0,
      swing = 9;
    let at: V3 | null = null,
      cart: V3 = up(post, -0.01);
    const gaze: V3 = [0, 0, 0];
    const flat = (o: V3, sx: number, sz: number): Pose => [V.mul(rgt, sx), fwd, [0, 0, sz], o];
    return {
      step(dt, t) {
        const s = st(),
          S = c.boxes,
          pw = c.power(),
          still = c.reduced;
        loose.begin();
        dark += ((pw.on || pw.since < 1.6 ? 0 : 1) - dark) * Math.min(1, dt * 2);
        for (let i = 0; i < 3; i++) view.tint.A[i] = mix(WARM[i], LANTERN[i], dark);
        for (const q of [post, cab, take])
          c.ropes.line(
            Array.from({ length: 7 }, (_, i) => sag(mast, q, i / 6)),
            0.003,
            0,
          );
        if (!s) return;
        const { chat: k } = s,
          upset = k.kind === "upset",
          slip = k.slip;
        // ---- what has just happened
        if (k.id !== chat) {
          if (chat >= 0) {
            held = false;
            if (person > 0.5) mbak.do([rest("R")]);
            mbak.look(null);
            c.sound.play("plug");
            mas.look(null);
            mas.do([
              { to: V.add(post, [0.06, 0.1, -0.16]), side: "L", go: [mas.home()[0], mas.home()[1] - 0.09, 0], look: post, pace: 1.6, hold: 0.1 },
              ...(upset ? [...ring(), ...ring(), ...ring(), { to: null, side: "L" as const, go: null, look: () => mbak.mouth() }] : [{ ...rest("L"), go: null }]),
            ]);
          }
          chat = k.id;
        }
        const now = `${k.id}${k.step}${k.order?.found}`;
        if (now !== step) {
          if (step) {
            if (k.step === "looking up" && k.order?.found === null) c.sound.play("tube");
            if (k.step === "looking up" && k.order?.found !== null) {
              if (!k.order?.found) rattle = 1;
              c.sound.play(k.order?.found ? "arrive" : "known");
            }
            if (k.step === "handing over") {
              c.sound.play("tube");
              mbak.do([
                ...(scoop ? [{ to: up(beans, 0.08), side: "L" as const, pace: 1.6, then: () => (scoop = full = false) }, rest("L")] : []),
                { to: up(take, -0.12), side: "R", look: take, pace: 1.7, hold: 0.45 },
                // down beside her first, so the slip doesn't cross her face
                { to: [take[0], take[1] + 0.08, 1.2], side: "R", look: take, pace: 1.3 },
                { to: read, side: "R", look: read, hold: 1.5 },
                { to: read, side: "R", look: () => mas.mouth(), hold: 1.2 },
                { to: up(ledger[0], 0.06), side: "R", look: ledger[0], hold: 0.2, then: () => (held = false) },
                { to: ledger[1], side: "R", look: ledger[0], hold: 0.4, pace: 0.8 },
                rest("R"),
              ]);
            }
            if (k.step === "done" && k.kind === "own") mas.nod();
            if (k.step === "done" && k.kind === "other")
              mas.do([{ to: () => V.add(mas.mouth(), [0.02, 0.21, 0.17]), side: "R", look: a.face, hold: 1.3 }, rest("R")]);
          }
          step = now;
        }
        const withPerson = k.holder === "person";
        person += ((withPerson ? 1 : 0) - person) * Math.min(1, dt * (withPerson ? 5 : 3));
        B += ((withPerson ? 1 : 0) - B) * Math.min(1, dt * (withPerson ? 9 : 4));
        if (withPerson && B < 0.6 && !still) B = Math.max(0, B + (Math.sin(s.t * 80) > 0.2 ? 0.05 : -0.05));
        if (s.handedOver > tags) swing = 0;
        tags = s.handedOver;
        swing += dt;
        angry = Math.max(0, angry - dt * 3);

        // ---- the paper
        const q = still ? 1 : slip.p,
          grip = (): V3 => V.add(mas.hand("L"), [0.03, 0, 0.07]);
        let p: V3,
          onWire = false;
        if (q >= 1 || slip.from === slip.at) {
          if (slip.at === "customer") p = grip();
          else if (slip.at === "bot") p = V.add(mouth, V.add(V.mul(fwd, 0.05), [0, 0, -0.05]));
          else if (slip.at === "orders") {
            p = up(cab, -0.17);
            onWire = true;
          } else {
            // on the wire's end until she takes it
            if (!held && mbak.there("R") && V.len(V.sub(mbak.hand("R"), take)) < 0.3) held = true;
            onWire = !held && V.len(V.sub(at ?? take, up(take, -0.17))) < 0.25;
            p = held ? V.add(mbak.hand("R"), [0.05, 0, 0.09]) : onWire || !at || slip.p < 1 || !still ? up(take, -0.17) : up(ledger[0], -0.02);
          }
        } else {
          const lift = slip.from === "orders" ? 0 : 0.16,
            land = slip.at === "customer" || slip.at === "bot" ? 0.2 : 0,
            A: V3 = slip.from === "customer" ? grip() : slip.from === "bot" ? V.add(mouth, V.mul(fwd, 0.07)) : end[slip.from],
            Z: V3 = slip.at === "customer" ? grip() : slip.at === "bot" ? V.add(mouth, V.mul(fwd, 0.07)) : end[slip.at];
          if (q < lift) p = V.mix(A, up(end[slip.from], -0.17), ease(q / lift));
          else if (q > 1 - land) p = V.mix(up(end[slip.at], -0.17), Z, ease((q - 1 + land) / land));
          else {
            const w = ride(slip.from, slip.at, ease((q - lift) / (1 - lift - land)));
            cart = w;
            onWire = true;
            p = up(w, -0.17);
          }
        }
        const f = still || !at ? 1 : 1 - Math.exp(-dt * 30),
          v = at ? V.sub(p, at) : ([0, 0, 0] as V3);
        at = at ? V.mix(at, p, f) : p;
        const flying = q < 1 && !still,
          shake = upset && !held ? 0.12 * Math.sin(t * 38) * (still ? 0 : 1) : 0;
        const kind = upset ? "angry" : k.order?.found && slip.at !== "orders" ? "found" : "slip",
          flatDown = slip.at === "person" && q >= 1 && !held && !onWire;
        if (!(slip.at === "person" && q >= 1 && !held && s.t - slip.since > 5))
          loose.put(kind, flatDown ? pose(V.add(ledger[0], [0, 0, -0.02]), -1.4, 1, 0, -1.55) : pose(at, FACE, 1, clamp(-v[1] * 3, -0.5, 0.5) + shake, -0.05), 1.15);
        if (flying) c.sprites.put(at, 0.34, upset ? [1, 0.2, 0.08] : [1, 0.85, 0.55], upset ? 0.55 : 0.3);
        loose.put("carrier", pose(cart, FACE));

        // ---- the mill
        const busy = { asking: 3.5, "handoff check": 5, "looking up": 11, replying: 5, "handing over": 0, done: 0.35 }[k.step];
        spin += ((withPerson ? 0 : busy) - spin) * Math.min(1, dt * 3.5);
        turn += still ? 0 : spin * dt;
        const co = Math.cos(turn),
          si = Math.sin(turn);
        loose.put("wheel", [V.add(V.mul(rgt, co), [0, 0, si]), fwd, V.add(V.mul(rgt, -si), [0, 0, co]), wheel], 0.62);
        blink -= dt;
        if (blink < -0.14) blink = 2.4 + ((s.t * 7.3) % 3);
        const check = k.step === "handoff check",
          lids = withPerson ? 0.06 : blink < 0 && !still ? 0.1 : check && upset ? 1.0 : k.step === "looking up" ? 0.72 : 0.9;
        open += (lids - open) * Math.min(1, dt * (blink < 0 ? 40 : 14));
        const eyeAt = withPerson ? a.face : k.step === "done" || k.step === "asking" ? mas.mouth() : (at ?? a.face),
          dir = V.norm(V.sub(eyeAt as V3, eyes[0]));
        for (let i = 0; i < 3; i++) gaze[i] += (dir[i] - gaze[i]) * Math.min(1, dt * 9);
        const gx = clamp(V.dot(gaze, rgt) * 0.05, -0.034, 0.034),
          gz = clamp(gaze[2] * 0.05, -0.03, 0.03),
          bright = (1 - person * 0.93) * (0.35 + 0.65 * Math.max(lamp(), 0.4));
        for (const o of eyes) {
          loose.put("lid", flat(V.add(o, V.mul(fwd, -0.012)), 1, 1));
          loose.put("eye", flat(o, 1, open), 1, bright);
          if (open > 0.25) loose.put("pupil", flat(V.add(V.add(o, V.mul(fwd, 0.006)), V.add(V.mul(rgt, gx), [0, 0, gz * open])), check ? 0.8 : 1, (check ? 0.8 : 1) * open));
          c.sprites.put(V.add(o, V.mul(fwd, 0.05)), 0.3, [1, 0.72, 0.3], 0.3 * bright * open);
        }

        // ---- the drawer
        rattle = Math.max(0, rattle - dt * 1.6);
        const looking = k.step === "looking up" && slip.at === "orders" && q >= 1,
          found = k.order?.found === true && (k.step === "looking up" || k.step === "replying");
        slide += ((found ? 1 : 0) - slide) * Math.min(1, still ? 1 : dt * (found ? 9 : 3));
        const jig = still ? 0 : looking && !found ? 0.012 * (1 + Math.sin(t * 50)) : rattle * 0.016 * (1 + Math.sin(t * 60));
        loose.put("drawer", pose(V.add(drawer, [slide * 0.2 + jig, 0, 0]), -Math.PI / 2), 0.5 + slide * 0.8, 0.04 + slide);
        if (slide > 0.05) c.sprites.put(V.add(drawer, [0.3, 0, 0.06]), 0.75, [0.45, 1, 0.5], 0.5 * slide);

        // ---- the tickets
        for (let i = 0; i < Math.min(tags, hooks.length); i++) {
          const last = i === Math.min(tags, hooks.length) - 1,
            w = last && !still ? Math.exp(-swing * 0.9) * Math.sin(swing * 9) * 0.6 : 0;
          loose.put("tag", pose(V.add(hooks[i], [0.02, 0, 0]), -Math.PI / 2, 1, w), 1.2);
        }

        // ---- her scoop and the balance
        pan = Math.max(0, pan - dt * 0.03);
        if (!mbak.idle && !scoop) full = false;
        const h = scoop ? mbak.hand("L") : V.add(beans, [0.08, 0.13, -0.2]);
        loose.put("scoop", pose(h, scoop ? 0.2 : 0.9, 1, 0, scoop ? (full ? 0.15 : -0.4) : 0));
        if (full) loose.put("heap", pose(V.add(h, [-0.03, 0.13, -0.03]), 0, 0.6));
        const tip = still ? 0.1 : 0.18 * (pan - 0.35) + 0.015 * Math.sin(t * 1.7);
        for (const x of [-1, 1]) {
          const o = V.add(scale, [0, x * 0.13, -x * tip * -0.13 - 0.16]),
            top = V.add(scale, [0, x * 0.13, x * tip * 0.13]);
          loose.put("pan", pose(o, 0));
          S.box(V.mix(o, top, 0.5), [0.004, 0.004, top[2] - o[2]], [0.5, 0.36, 0.14]);
          if (x < 0 && pan > 0.05) loose.put("heap", pose(o, 0, 0.5 + pan * 0.5));
        }
        S.put([0.012, 0, 0], [0, 0.27, tip * 0.27], [0, 0, 0.014], scale, [0.55, 0.4, 0.16]);

        // ---- the bell jumps when he hits it, and rain runs off the awning
        if (angry > 0)
          for (let i = 0; i < 6; i++) {
            const w = i * 1.047 + 0.4,
              r = 0.1 + (1 - angry) * 0.22;
            c.sprites.put(V.add(bell, [0.05, Math.cos(w) * r, 0.05 + Math.sin(w) * r * 0.8]), 0.05, [1, 0.8, 0.35], angry * 1.1);
          }
        if (!still) {
          const [d0, d1] = a.drip as [V3, V3];
          for (let i = 0; i < 14; i++) {
            const r = (i * 0.618) % 1,
              u = (t * (0.9 + r * 0.5) + i * 0.37) % 1.6;
            if (u < 0.68) S.box(up(V.mix(d0, d1, (i + 0.5) / 14 + (r - 0.5) * 0.03), -4.9 * u * u), [0.006, 0.006, 0.03 + u * 0.09], [0.55, 0.5, 0.45], 0.12);
          }
          for (let i = 0; i < 3; i++) {
            const w = (t * 0.32 + i / 3) % 1;
            c.sprites.put(V.add(a.cup, [0.01, Math.sin(w * 5 + i) * 0.015, w * 0.24]), 0.05 + w * 0.08, [0.9, 0.8, 0.7], 0.22 * Math.sin(Math.PI * w) * (0.3 + lamp()), 1, i);
          }
        }
        const L = lamp();
        loose.lamps = [
          [up(mast, 0.25), V.mul(view.tint.A, 1.25 * L)],
          [V.add(post, [0.5, 0, 0.5]), V.mul(view.tint.A, 0.9 * L)],
          [up(take, 0.45), V.mul(view.tint.B, 1.7 * glow())],
          [V.add(drawer, [0.8, 0, 0.5]), V.mul(view.tint.A, 0.9 * L)],
        ];
      },
      light: (ch) => (ch === "A" ? lamp() : glow()),
      lamps: () => [
        [V.add(post, [0.9, 0, 0.6]), V.mul(view.tint.A, 0.8 * lamp())],
        [up(take, 0.4), V.mul(view.tint.B, 0.8 * glow())],
      ],
      hits(): Hit[] {
        return [
          { id: "own", p: V.mix(eyes[0], eyes[1], 0.5), r: 0.42 },
          { id: "upset", p: bell, r: 0.22 },
          { id: "own", p: drawer, r: 0.55 },
          { id: "other", p: post, r: 0.26 },
          { id: "upset", p: V.add(mas.mouth(), [0, 0, -0.3]), r: 0.5 },
          { id: "upset", p: V.add(mbak.mouth(), [0, 0, -0.2]), r: 0.4 },
        ];
      },
      draw: (d) => loose.draw(d),
      dispose: () => loose.dispose(),
    };
    /** the shop's own lamps step back a little when the person's lamp comes on */
    function lamp() {
      return c.power().on ? 1 - person * 0.42 : 0.06 * dark;
    }
    function glow() {
      return c.power().on ? B : 0.35 * B;
    }
  },
};

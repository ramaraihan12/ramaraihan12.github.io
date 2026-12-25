import { drop, makeSim, plural, still, type Spot } from "../sim-kit";

export type Where = "outside" | "gate" | "shelf" | "app" | "dead letters" | "turned away";
export type Attempt = { job: number; n: number; at: number; ok: boolean };
export type Callback = Spot<Where> & {
  id: number;
  source: "midtrans" | "xendit" | "github";
  event: string;
  signature: "unchecked" | "good" | "bad";
  status: "arriving" | "checking" | "stored" | "sending" | "waiting" | "delivered" | "dead" | "rejected";
  /** When the sender got its answer. That's before anything is passed on. */
  answeredAt: number | null;
  /** A replay starts a new job and keeps the old attempts. */
  job: number;
  /** In this job, 8 at most. */
  tries: number;
  attempts: Attempt[];
  /** While it waits: when the last try failed and when the next one goes. */
  waitingSince: number | null;
  nextTryAt: number | null;
};
export type State = {
  t: number;
  app: { up: boolean; since: number };
  callbacks: Callback[];
  /** stored = delivered + whatever is on the shelf, on its way or dead. */
  totals: { stored: number; delivered: number; rejected: number };
};

const MAX_TRIES = 8;
/** Seconds after each failed try. The real ones start at about 2 s and grow up to an hour. */
const WAITS = [0.4, 0.5, 0.6, 0.75, 0.9, 1.1, 1.3];
const COMING = "A payment callback comes in. Its signature or token is checked first.";
const SOURCES = ["midtrans", "xendit", "github"] as const;

export const create = (seed = 1) =>
  makeSim<State>(seed, (k) => {
    /** A short-lived line that wins over the general one. */
    let news = "";

    const open = (s: State) => s.callbacks.filter((c) => c.status !== "delivered" && c.status !== "rejected");
    const by = (s: State, status: Callback["status"]) => s.callbacks.filter((c) => c.status === status);

    function make(source: Callback["source"], at: Where): Callback {
      const id = k.id();
      return {
        id,
        source,
        event: source === "github" ? `push-${200 + id}` : `order-${1040 + id}`,
        signature: "unchecked",
        status: "arriving",
        answeredAt: null,
        job: 1,
        tries: 0,
        attempts: [],
        waitingSince: null,
        nextTryAt: null,
        ...still<Where>(at),
      };
    }

    function send(s: State, c: Callback) {
      c.status = "sending";
      c.tries++;
      c.waitingSince = c.nextTryAt = null;
      k.go(c, "app", 0.4);
      k.after(0.4, () => {
        const ok = s.app.up;
        c.attempts.push({ job: c.job, n: c.tries, at: k.now(), ok });
        if (ok) {
          c.status = "delivered";
          s.totals.delivered++;
          k.after(1.4, () => drop(s.callbacks, c));
        } else if (c.tries === MAX_TRIES) {
          c.status = "dead";
          k.go(c, "dead letters", 0.6);
        } else {
          const pause = WAITS[c.tries - 1];
          c.status = "waiting";
          c.waitingSince = k.now();
          c.nextTryAt = k.now() + pause;
          k.go(c, "shelf", 0.35);
          k.after(pause, () => send(s, c));
        }
      });
    }

    function land(s: State, source: Callback["source"], good: boolean) {
      const c = make(source, "outside");
      s.callbacks.push(c);
      k.go(c, "gate", 0.5);
      k.script(
        [0.5, () => (c.status = "checking")],
        [0.45, () => {
          c.signature = good ? "good" : "bad";
          c.answeredAt = k.now();
          if (good) {
            if (news === COMING) news = "";
            c.status = "stored";
            s.totals.stored++;
            k.go(c, "shelf", 0.4);
            k.after(0.5, () => send(s, c));
          } else {
            c.status = "rejected";
            s.totals.rejected++;
            k.go(c, "turned away", 0.6);
            news = "The signature didn't match, so that one was turned away and never reached the app.";
            k.after(3, () => {
              drop(s.callbacks, c);
              news = "";
            });
          }
        }],
      );
    }

    const anySource = () => SOURCES[Math.floor(k.rand() * SOURCES.length)];

    function rhythm(s: State) {
      k.idle(5.5, () => {
        if (open(s).length < 3) land(s, anySource(), true);
        rhythm(s);
      });
    }

    return {
      start() {
        news = "";
        const c = make("midtrans", "app");
        Object.assign(c, {
          signature: "good", status: "delivered", answeredAt: 0, tries: 1, attempts: [{ job: 1, n: 1, at: 0, ok: true }],
        });
        const s: State = {
          t: 0,
          app: { up: true, since: 0 },
          callbacks: [c],
          totals: { stored: 1, delivered: 1, rejected: 0 },
        };
        k.idle(3, () => drop(s.callbacks, c));
        rhythm(s);
        return s;
      },
      actions(s) {
        const full = open(s).length >= 7;
        return [
          s.app.up
            ? { id: "down", label: "Take your app down", kind: "break" }
            : { id: "up", label: "Bring your app back", kind: "fix" },
          { id: "replay", label: "Replay the dead callbacks", kind: "fix", disabled: !s.app.up || !by(s, "dead").length },
          { id: "send", label: "Send a payment callback", kind: "do", disabled: full },
          { id: "bad", label: "Send one with a bad signature", kind: "do", disabled: full },
        ];
      },
      act: {
        down(s) {
          news = "";
          s.app = { up: false, since: k.now() };
          for (const sec of [0.2, 1.5]) if (open(s).length < 4) k.after(sec, () => land(s, "midtrans", true));
        },
        up(s) {
          news = "";
          s.app = { up: true, since: k.now() };
        },
        replay(s) {
          news = "";
          by(s, "dead").forEach((c, i) => {
            c.job++;
            c.tries = 0;
            c.status = "stored";
            k.go(c, "shelf", 0.5);
            k.after(0.6 + i * 0.25, () => send(s, c));
          });
        },
        send(s) {
          news = COMING;
          land(s, k.rand() < 0.5 ? "midtrans" : "xendit", true);
        },
        bad(s) {
          news = "Someone sends a callback with the wrong signature.";
          land(s, "midtrans", false);
        },
      },
      status(s) {
        const dead = by(s, "dead").length;
        const kept = open(s).filter((c) => c.signature === "good").length - dead;
        const them = dead === 1 ? "it" : "them";
        if (news) return news;
        if (!s.app.up) {
          if (dead) return `${plural(dead, "callback")} used all 8 tries and ${dead === 1 ? "is" : "are"} set aside. You can replay ${them} once the app is back.`;
          if (kept) return "Your app is down. Callbacks are stored and tried again, with a wait in between.";
          return "Your app is down. Callbacks keep coming in.";
        }
        if (dead) return `Your app is up. ${plural(dead, "callback")} set aside, ready to replay.`;
        if (kept && s.callbacks.some((c) => c.tries > 1 || c.job > 1)) return "Your app is back, and the stored callbacks are going through.";
        return "Your app is up. Each callback is checked, stored, then passed on.";
      },
      readouts: (s) => [
        { label: "app", value: s.app.up ? "up" : "down" },
        { label: "stored, not delivered", value: String(s.totals.stored - s.totals.delivered) },
        { label: "delivered", value: String(s.totals.delivered) },
        { label: "turned away", value: String(s.totals.rejected) },
      ],
    };
  });

import type { Action, Readout, Sim } from "./types";

/** Anything that takes time. `p` runs 0 to 1 in sim time, starting at `since`. */
export type Span = { p: number; since: number; dur: number };

/**
 * Where a thing is. While p < 1 it's on its way from `from` to `at`. A new trip can start before the
 * last one ends, so draw it easing from wherever it's drawn now.
 */
export type Spot<W extends string> = Span & { from: W; at: W };

export const rest = (): Span => ({ p: 1, since: 0, dur: 0 });
export const wait = (): Span => ({ p: 0, since: 0, dur: 0 });
export const still = <W extends string>(at: W): Spot<W> => ({ from: at, at, ...rest() });

export interface Kit {
  /** Seconds of sim time. The same number is in state.t. */
  now(): number;
  /** A new number each time, so an item keeps its id for as long as it exists. */
  id(): number;
  /** 0 to 1, the same sequence for the same seed. */
  rand(): number;
  run(span: Span, dur: number): void;
  go<W extends string>(spot: Spot<W>, to: W, dur: number): void;
  after(sec: number, fn: () => void): void;
  /** Like after, for the slow ordinary rhythm. A sim that only has these left counts as settled. */
  idle(sec: number, fn: () => void): void;
  /** Runs each function its number of seconds after the one before it. */
  script(...steps: [number, () => void][]): void;
  /** Drops what after and script still had to do. */
  cancel(): void;
}

export interface Rules<S> {
  start(): S;
  actions(s: S): Action[];
  act: Record<string, (s: S) => void>;
  status(s: S): string;
  readouts(s: S): Readout[];
}

type Timer = { at: number; order: number; idle: boolean; fn: () => void };

/** mulberry32 */
function random(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let x = Math.imul(a ^ (a >>> 15), a | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeSim<S extends { t: number }>(seed: number, build: (k: Kit) => Rules<S>): Sim<S> {
  let now = 0;
  let ids = 0;
  let order = 0;
  let rand = random(seed);
  let timers: Timer[] = [];
  let changed = true;
  const live = new Set<Span>();
  const fns = new Set<() => void>();

  const add = (sec: number, fn: () => void, idle: boolean) => {
    timers.push({ at: now + sec, order: order++, idle, fn });
  };
  const kit: Kit = {
    now: () => now,
    id: () => ++ids,
    rand: () => rand(),
    run(span, dur) {
      span.p = 0;
      span.since = now;
      span.dur = dur;
      live.add(span);
    },
    go(spot, to, dur) {
      spot.from = spot.at;
      spot.at = to;
      kit.run(spot, dur);
    },
    after: (sec, fn) => add(sec, fn, false),
    idle: (sec, fn) => add(sec, fn, true),
    script(...steps) {
      let sec = 0;
      for (const [gap, fn] of steps) add((sec += gap), fn, false);
    },
    cancel() {
      timers = timers.filter((x) => x.idle);
    },
  };

  const rules = build(kit);
  let state = rules.start();
  const face = () => JSON.stringify([rules.actions(state), rules.status(state), rules.readouts(state)]);
  let shown = face();
  /** A press and a reset always tell, so whoever moves the clock knows to start it again. */
  const tell = (always = false) => {
    const next = face();
    if (next === shown && !always) return;
    shown = next;
    for (const fn of [...fns]) fn();
  };

  return {
    get state() {
      return state;
    },
    actions: () => rules.actions(state),
    act(id) {
      if (!rules.actions(state).some((a) => a.id === id && !a.disabled)) return;
      rules.act[id](state);
      changed = true;
      tell(true);
    },
    tick(dt) {
      if (!(dt > 0) || !Number.isFinite(dt)) return changed || live.size > 0 || timers.some((x) => !x.idle);
      let moving = changed || live.size > 0;
      changed = false;
      const end = now + dt;
      // In time order, so one long tick ends up where many short ones do.
      for (;;) {
        let next: Timer | undefined;
        for (const x of timers) {
          if (x.at <= end && (!next || x.at < next.at || (x.at === next.at && x.order < next.order))) next = x;
        }
        if (!next) break;
        const due = next;
        timers = timers.filter((x) => x !== due);
        state.t = now = due.at;
        due.fn();
        moving = true;
      }
      state.t = now = end;
      for (const span of live) {
        span.p = Math.min(1, (now - span.since) / span.dur);
        if (span.p >= 1) live.delete(span);
      }
      tell();
      return moving || timers.some((x) => !x.idle);
    },
    status: () => rules.status(state),
    readouts: () => rules.readouts(state),
    reset() {
      now = ids = order = 0;
      rand = random(seed);
      timers = [];
      live.clear();
      changed = true;
      state = rules.start();
      tell(true);
    },
    subscribe(fn) {
      fns.add(fn);
      return () => {
        fns.delete(fn);
      };
    },
  };
}

/** Takes one thing out of a list in the state. */
export function drop<T>(list: T[], item: T) {
  const i = list.indexOf(item);
  if (i >= 0) list.splice(i, 1);
}

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** Rp 4,350,000 */
export const rupiah = (n: number) => `Rp\u00a0${n.toLocaleString("en-US")}`;

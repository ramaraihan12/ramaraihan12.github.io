import { sims } from "@/places";
import type { PlaceId, Sim } from "@/places/types";
import type { World } from "./world-api";

/*
  What's running right now, shared by the page and the scene: one instance of each place's sim, the
  scene itself once it's up, and the two street-wide switches.

  The page owns the clock, so a place behaves the same with the scene, without it, and never at
  double speed. The place you're at always ticks: a tick that returns false only means there's nothing
  to redraw right now, and some places have a slow rhythm of their own. A place you've left ticks on
  until it settles. A hidden tab gets no frames, so everything waits there. The scene only reads state,
  fresh each time (reset() makes a new one), and calls act().
*/

/** How long a sim that didn't load is left alone. The scene and the walk ask for it many times a second. */
const RETRY = 30_000;

const loading = new Map<PlaceId, Promise<Sim>>();
const failed = new Set<PlaceId>();
const running = new Map<PlaceId, Sim>();
const awake = new Set<Sim>();
let frame = 0;
let last = 0;
/** The place you're at. */
let here: PlaceId = "";

function step(now: number) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  const mine = running.get(here);
  for (const sim of [...awake]) if (!sim.tick(dt) && sim !== mine) awake.delete(sim);
  frame = awake.size ? requestAnimationFrame(step) : 0;
}

function wake(sim: Sim) {
  awake.add(sim);
  if (frame) return;
  last = performance.now();
  frame = requestAnimationFrame(step);
}

export function setHere(place: PlaceId) {
  here = place;
  const sim = running.get(place);
  if (sim) wake(sim);
}

/** The place's sim, loaded and started on the first call. `now` is for a press: it doesn't wait for RETRY. */
export function loadSim(place: PlaceId, now = false): Promise<Sim> | undefined {
  const make = sims[place];
  if (!make) return undefined;
  const known = loading.get(place);
  if (known && !(now && failed.has(place))) return known;
  failed.delete(place);
  const job = make().then((sim) => {
    running.set(place, sim);
    sim.subscribe(() => wake(sim));
    wake(sim);
    return sim;
  });
  loading.set(place, job);
  job.catch(() => {
    failed.add(place);
    setTimeout(() => loading.get(place) === job && loading.delete(place), RETRY);
  });
  return job;
}

export const simNow = (place: PlaceId) => running.get(place);

type Live = { world: World | null; sound: boolean; power: boolean };
let live: Live = { world: null, sound: false, power: true };
const start = live;
const fns = new Set<() => void>();

export function setLive(patch: Partial<Live>) {
  live = { ...live, ...patch };
  if (patch.world) patch.world.setAmbient({ sound: live.sound, power: live.power });
  else live.world?.setAmbient({ sound: live.sound, power: live.power });
  document.documentElement.toggleAttribute("data-dark", !live.power);
  fns.forEach((fn) => fn());
}
export const getLive = () => live;
export const getServerLive = () => start;
export function onLive(fn: () => void) {
  fns.add(fn);
  return () => void fns.delete(fn);
}

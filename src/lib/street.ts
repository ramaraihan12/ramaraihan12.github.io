import { stops } from "@/places/paint";
import type { PlaceId } from "@/places/types";
import { getLive } from "./live";

/*
  Scroll drives the walk.

  Every wall sits in a tall section. The stylesheet keeps the wall in place with position: sticky, so
  the browser does the pinning and nothing here moves a wall by hand. This file reads where those
  sections are, turns the scroll position into a position on the street for World.setPath, and says
  how far each wall has turned towards you.

  A wall's section, in scroll positions:
    from ....... it appears
    here ....... it has arrived. The camera holds from here
    leave ...... to here
    gone ....... it's out of the way, and the next one's `from` begins or has begun

  On a wide screen the wall turns like the side of an alley: edge-on while you walk, facing you when
  you stop.

  On a phone the page is plain flow: a picture, its wall, the next picture, its wall. The wall slides up
  over its own picture as you read, and the next picture comes up from below behind the wall's foot. All
  of that is CSS, so up is down played backwards. There's one picture, in .scene-track. While no picture
  is on screen this file moves it to the section you're heading for and cuts the camera to that place.
*/

type Leg = {
  id: string;
  pos: number;
  el: HTMLElement;
  wall: HTMLElement;
  side: 1 | -1;
  /** The gate: words on the picture, with no wall of their own to turn. */
  open: boolean;
  from: number;
  here: number;
  leave: number;
  gone: number;
  /** Phones: the scroll positions between which its picture is in view, and a little more. */
  first: number;
  last: number;
  /** Phones: how much of the sign is painted. It never goes back. */
  paint: number;
  shown: string;
};

export const PORTRAIT = "(max-aspect-ratio: 1/1), (max-width: 40rem)";
export const REDUCED = "(prefers-reduced-motion: reduce)";

let legs: Leg[] = [];
/** The ones with a picture. On a phone the list by the gate has none. */
let shots: Leg[] = [];
let portrait = false;
let reduced = false;
let vh = 0;
let band = 0;
let y = 0;
let eased = 0;
/** After a jump, how far short of the place the walk picks up. It runs out in about a second. */
let lead = 0;
let frame = 0;
let last = 0;
let pos = 0;
let covered = false;
/** Phones: where the picture has been put. */
let put = "";
/** Phones: which way you're going, and how far that got you. */
let back = false;
let turn = 0;
/** Where the camera was last sent. */
let shot = 0;

/** Phones: how far out of sight the picture is when it stops, in pixels. */
const SPARE = 60;

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (t: number) => t * t * (3 - 2 * t);

type Spot = { pos: number; index: number };
const fns = new Set<(s: Spot) => void>();
export function onWalk(fn: (s: Spot) => void) {
  fns.add(fn);
  fn({ pos, index: Math.round(pos) });
  return () => void fns.delete(fn);
}

let probe: HTMLElement | null = null;
/** svh, lvh and the height of a phone's picture, in pixels. innerHeight won't do: it changes as a phone's toolbar comes and goes. */
function units() {
  if (!probe) {
    probe = document.createElement("div");
    probe.style.cssText = "position:absolute;visibility:hidden;pointer-events:none;width:0;top:0;height:100svh;border-top:0 solid;";
    const inner = document.createElement("i");
    inner.style.cssText = "display:block;height:100lvh";
    const picture = document.createElement("i");
    picture.style.cssText = "display:block;height:var(--band)";
    probe.append(inner, picture);
    document.body.append(probe);
  }
  const [tall, picture] = probe.children as unknown as HTMLElement[];
  return { svh: probe.offsetHeight, lvh: tall.offsetHeight, band: picture.offsetHeight };
}

function measure() {
  portrait = matchMedia(PORTRAIT).matches;
  reduced = matchMedia(REDUCED).matches;
  const { svh, lvh, band: picture } = units();
  vh = svh;
  band = picture;
  const top = (el: HTMLElement) => el.getBoundingClientRect().top + window.scrollY;
  legs = [...document.querySelectorAll<HTMLElement>("[data-leg]")].map((el, i) => {
    const wall = el.querySelector<HTMLElement>(".wall")!;
    const run = el.querySelector<HTMLElement>(".run")!;
    const start = top(el);
    const base = { id: el.id, pos: Number(el.dataset.leg), el, wall, side: el.dataset.side === "right" ? (-1 as const) : (1 as const), open: el.id === "top", shown: "", first: 0, last: 0, paint: legs[i]?.paint ?? 0 };
    if (portrait) {
      // What a wide screen did to it.
      wall.style.transform = wall.style.opacity = "";
      el.removeAttribute("data-away");
      const gone = start + el.offsetHeight;
      return { ...base, from: start - svh, here: start, leave: gone - lvh, gone, first: start - lvh - SPARE, last: gone - wall.offsetHeight + SPARE };
    }
    // Tall walls: pinned at the top, then scrolled, then pinned again at the foot.
    run.style.setProperty("--run", `${run.offsetHeight}px`);
    const gone = start + el.offsetHeight - svh;
    const turn = svh * 0.6;
    return { ...base, from: start, here: i ? start + turn : 0, leave: gone - turn, gone };
  });
  legs.forEach((leg, i) => {
    if (!legs[i + 1]) leg.leave = leg.gone = Infinity;
  });
  shots = legs.filter((leg) => leg.el.id !== "work");
  wake();
}

/** The place on the street for a scroll position. */
function placeAt(at: number) {
  for (let i = 0; i < legs.length; i++) {
    const [a, b] = [legs[i], legs[i + 1]];
    if (!b || at <= a.leave) return a.pos;
    if (at < b.here) return a.pos + (b.pos - a.pos) * smooth(clamp((at - a.leave) / (b.here - a.leave)));
  }
  return 0;
}

/** Phones: paints the sign as its wall comes up. */
function letter(leg: Leg, at: number) {
  leg.paint = reduced || at >= leg.here ? 1 : Math.max(leg.paint, clamp((2.4 * (at - leg.from)) / (leg.here - leg.from) - 1.3));
  const key = leg.paint.toFixed(3);
  if (key === leg.shown) return;
  leg.shown = key;
  leg.wall.style.setProperty("--paint", key);
  leg.el.toggleAttribute("data-wet", leg.paint < 1);
}

/** Phones: keeps the picture in the section you see it in, and the camera at that section's place. */
function follow() {
  // A finger that trembles isn't turning round.
  if (back ? y > turn + 40 : y < turn - 40) back = !back;
  if (back ? y < turn : y > turn) turn = y;
  // Out of sight it's already waiting in the section you're heading for.
  const n = back ? shots.filter((l) => y > l.first).length - 1 : shots.filter((l) => y > l.last).length;
  const i = clamp(n, 0, shots.length - 1);
  const leg = shots[i];
  if (!leg) return;
  const box = `${leg.here}px ${(shots[i + 1]?.here ?? leg.here + leg.el.offsetHeight) - leg.here}px`;
  const track = document.querySelector<HTMLElement>(".scene-track");
  if (track && box !== put) {
    put = box;
    [track.style.top, track.style.height] = box.split(" ");
    // The still is a picture of the gate.
    track.toggleAttribute("data-past", i > 0);
  }
  // The camera is there from the first strip you see. A step short of a place, the sign next door is the one you'd read.
  shot = leg.pos;
  getLive().world?.setPath(shot);
  // Nothing to draw while you read.
  if (covered === (y > leg.first && y < leg.last)) {
    covered = !covered;
    document.documentElement.toggleAttribute("data-covered", covered);
  }
}

/** Turns each wall that's near. e is 0 when it faces you and 1 when it's edge-on. */
function pose(leg: Leg, at: number) {
  const out = at > leg.leave;
  const e = out ? clamp((at - leg.leave) / (leg.gone - leg.leave)) : leg.here > leg.from ? 1 - clamp((at - leg.from) / (leg.here - leg.from)) : 0;
  // The sign is dry by the time you can read it, about halfway round.
  const paint = out ? 1 : clamp(3.6 * (1 - e) - 0.44);
  const key = `${out ? 1 : 0}${e.toFixed(4)}`;
  if (key === leg.shown) return;
  const was = leg.shown;
  leg.shown = key;
  const { wall, side } = leg;
  const away = e >= 1;
  if (!was || away !== was.endsWith("1.0000")) leg.el.toggleAttribute("data-away", away);
  wall.style.setProperty("--paint", paint.toFixed(3));
  leg.el.toggleAttribute("data-wet", paint < 1);
  leg.el.toggleAttribute("data-out", out);
  if (reduced) {
    wall.style.transform = away ? "translateX(-200vw)" : "";
    wall.style.opacity = String(clamp(1.9 - e * 2));
    wall.style.setProperty("--paint", "1");
    return;
  }
  if (leg.open) {
    // You walk past the words: they grow, slide off low on the left and are gone when the wall has come round.
    wall.style.transformOrigin = "60% 40%";
    wall.style.transform = e ? `scale(${(1 + e * 0.7).toFixed(4)})` : "";
    wall.style.opacity = e ? clamp(1.5 - e * 1.55).toFixed(3) : "";
    return;
  }
  wall.style.opacity = "";
  // Both turn slowest while they can be read, and both pass the same way: down the street.
  const t = e ** 1.9;
  const w = window.innerWidth;
  const x = side * w * 0.5;
  const eye = out ? `calc(100% - ${(vh / 2).toFixed(0)}px)` : `${(vh / 2).toFixed(0)}px`;
  wall.style.transformOrigin = `${side > 0 ? "0" : "100%"} ${eye}`;
  wall.style.transform = e === 0 ? "" : `translateX(${(-side * t ** 3 * w * 0.16).toFixed(1)}px) translateX(${x}px) perspective(${(w * 0.9).toFixed(0)}px) translateX(${-x}px) translateZ(${((out ? 0.1 : -0.3) * w * t).toFixed(1)}px) rotateY(${(side * 86 * t).toFixed(2)}deg)`;
  wall.style.setProperty("--shade", (t * 0.55).toFixed(3));
  wall.style.setProperty("--turn", t.toFixed(3));
}

function step(now: number) {
  frame = 0;
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  // A mouse wheel moves in steps. This takes the steps out of the turn without falling far behind.
  const k = reduced || portrait ? 1 : 1 - Math.exp(-dt * 13);
  eased += (y - eased) * k;
  eased = clamp(eased, y - vh * 0.22, y + vh * 0.22);
  if (Math.abs(y - eased) < 0.4) eased = y;
  lead *= Math.exp(-dt * 4.2);
  if (Math.abs(lead) < 0.5 || reduced) lead = 0;

  const at = eased - lead;
  const next = placeAt(at);
  if (portrait) {
    legs.forEach((leg) => letter(leg, at));
    follow();
  } else {
    for (const leg of legs) if (leg.gone > at - vh * 3 && leg.from < at + vh * 3 || !leg.shown) pose(leg, at);
    shot = reduced ? Math.round(next) : next;
    getLive().world?.setPath(shot);
    if (covered) {
      covered = false;
      document.documentElement.removeAttribute("data-covered");
    }
  }
  if (next !== pos) {
    pos = next;
    fns.forEach((fn) => fn({ pos, index: Math.round(pos) }));
  }
  if (eased !== y || lead) wake();
}

function wake() {
  if (frame) return;
  // After a rest the first step has no real time behind it.
  if (performance.now() - last > 100) last = performance.now() - 16;
  frame = requestAnimationFrame(step);
}

/** Tells a scene that has just come up where we are. */
export function sync() {
  getLive().world?.setPath(shot);
}

const legOf = (el: Element) => legs.find((l) => l.el === el || l.el.contains(el));

/** The scroll position that shows el best: a place on arrival, or a part of a wall near its top. */
function scrollFor(el: Element, leg: Leg) {
  if (el === leg.el) return leg.here + (legs[0] === leg ? 0 : 4);
  const inWall = el.getBoundingClientRect().top - leg.wall.getBoundingClientRect().top;
  const room = vh * (portrait ? 0.06 : 0.07);
  if (portrait) {
    if (inWall < (vh - band) * 0.3) return leg.here + 4;
    return Math.max(leg.here + 4, Math.min(leg.last - SPARE + inWall - room, leg.leave));
  }
  return clamp(leg.here + inWall - room, leg.here, leg.leave);
}

export function goTo(id: string, how: "walk" | "cut" = "walk"): boolean {
  // On the site before this one a project was at #project-warung-pos.
  const el = document.getElementById(id.replace(/^project-(?!clipper$)/, ""));
  const leg = el && legOf(el);
  if (!el || !leg) return false;
  // Transforms would throw the measuring off.
  const held = leg.wall.style.transform;
  leg.wall.style.transform = "";
  const to = Math.round(scrollFor(el, leg));
  leg.wall.style.transform = held;
  const far = Math.abs(leg.pos - pos) > 1.2;
  if (!reduced && !far && how === "walk") {
    window.scrollTo({ top: to, behavior: "smooth" });
    return true;
  }
  window.scrollTo({ top: to, behavior: "instant" });
  y = eased = window.scrollY;
  // Far away, the street cuts to just before the place and you walk the last steps.
  if (how === "walk" && far && !reduced) lead = Math.min(leg.here - leg.from, vh * 0.5) * 0.9;
  wake();
  return true;
}

export function startStreet() {
  const stopping = new AbortController();
  const on = { signal: stopping.signal, passive: true } as const;
  history.scrollRestoration = "auto";

  y = eased = window.scrollY;
  measure();
  // Coming back to the page, or loading it again, the browser goes to where you were.
  const [visit] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
  if (location.hash && (!visit || visit.type === "navigate")) goTo(location.hash.slice(1), "cut");

  addEventListener("scroll", () => ((y = window.scrollY), wake()), on);

  // A phone's toolbar changes the height on every scroll, so only a new width or new content counts.
  let queued = 0;
  const again = () => {
    cancelAnimationFrame(queued);
    queued = requestAnimationFrame(() => {
      const at = legs.find((l, i) => !legs[i + 1] || y < (l.leave + legs[i + 1].here) / 2);
      const into = at ? (y - at.here) / Math.max(1, at.leave - at.here) : 0;
      const [was, wide] = [portrait, vh];
      measure();
      // Turning the phone rebuilds every section, so go back to the same place in the new layout.
      if (at && (was !== portrait || wide !== vh)) {
        const now = legs.find((l) => l.id === at.id);
        // The last wall is never left.
        const room = now && Number.isFinite(now.leave) ? now.leave - now.here : 0;
        if (now && y > 0) window.scrollTo({ top: now.here + room * clamp(into), behavior: "instant" });
      }
    });
  };
  const sized = new ResizeObserver(again);
  document.querySelectorAll(".run").forEach((el) => sized.observe(el));
  for (const q of [PORTRAIT, REDUCED]) matchMedia(q).addEventListener("change", again, on);
  addEventListener("resize", () => units().svh !== vh && again(), on);

  // Links to a part of the page land where that part reads best, not where its section starts.
  document.addEventListener(
    "click",
    (e) => {
      if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element).closest?.<HTMLAnchorElement>('a[href^="#"]');
      const id = a?.getAttribute("href")?.slice(1);
      const el = id && document.getElementById(id);
      if (!a || !el || !legOf(el)) return;
      // The street directory is a dialog. Closing it first lets the focus go where the link goes.
      a.closest("dialog")?.close();
      e.preventDefault();
      // Before moving, so the browser remembers where you were and not where you're going.
      history.pushState(null, "", `#${id}`);
      goTo(id);
      const target = el.matches("[data-leg]") ? (el.querySelector<HTMLElement>("h1, h2") ?? el) : el;
      if (!target.hasAttribute("tabindex")) target.tabIndex = -1;
      target.focus({ preventScroll: true });
    },
    { signal: stopping.signal },
  );
  // An address typed by hand. The browser scrolls by itself between the two events, to where a section
  // starts and its wall is still edge-on, so the last word has to be ours. Back and forward come with the
  // state their entry was made with, and the browser puts those where they were. When it has kept no
  // position it goes to the section's start too.
  const entry = history.state;
  let typed = false;
  // WebKit now and then forgets the position on a reload or on the way back from another page as well.
  let came = visit && visit.type !== "navigate" ? performance.now() : -1e9;
  const land = () => goTo(location.hash.slice(1) || "top", "cut");
  addEventListener(
    "popstate",
    (e) => {
      typed = !e.state;
      came = performance.now();
      if (!typed) return;
      land();
      history.replaceState(entry, "");
    },
    on,
  );
  addEventListener("hashchange", () => typed && land(), on);
  const short = () => {
    const leg = performance.now() - came < 500 && legs.find((l) => l.id === location.hash.slice(1));
    if (leg && Math.abs(window.scrollY - (portrait ? leg.here : leg.from)) < 1) land();
  };
  short();
  addEventListener("scroll", short, on);

  // Tabbing into a wall that has turned away brings it round.
  document.addEventListener(
    "focusin",
    (e) => {
      const el = e.target as HTMLElement;
      if (!el.matches(":focus-visible") || el.tabIndex < 0) return;
      const leg = legOf(el);
      if (!leg) return;
      const box = el.getBoundingClientRect();
      const turned = at(leg);
      if (turned || box.bottom > window.innerHeight - 64 || box.top < 0) goTo(anchor(el), "cut");
    },
    on,
  );
  const at = (leg: Leg) => !portrait && (eased < leg.here - 2 || eased > leg.leave + 2);
  let n = 0;
  const anchor = (el: HTMLElement) => (el.id ||= `f${++n}`);

  return () => {
    stopping.abort();
    sized.disconnect();
    cancelAnimationFrame(frame);
    cancelAnimationFrame(queued);
    frame = 0;
  };
}

export const indexOf = (place: PlaceId) => stops.indexOf(place as (typeof stops)[number]);

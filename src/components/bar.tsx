"use client";

import { type CSSProperties, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { barCopy as C } from "@/content/copy";
import { site } from "@/content/site";
import { getLive, getServerLive, onLive, setLive } from "@/lib/live";
import { onWalk } from "@/lib/street";
import { house, paint, startHere, stops } from "@/places/paint";
import { EmailLink } from "./email-link";

const anchor = (place: string) => (place === "gate" ? "#top" : `#${place}`);
/** chaBubbleTwitch has no hyphen to break at, so it gets a place to break. */
const breakable = (name: string) => name.split(/(?<=[a-z])(?=[A-Z])/).flatMap((part, i) => (i ? [<wbr key={i} />, part] : [part]));
const nameOf = (place: string) => (place === "gate" ? C.gate : place === "ronda" ? C.ronda : place);

/**
 * Where each house goes on the plan. Every sign is two rows tall, and one across the street from the
 * last can start a row higher, so the two sides interlock the way the houses do.
 */
const plan = (() => {
  const free = { left: 1, right: 1 };
  let row = 0;
  return stops.map((place) => {
    const side = house[place];
    row = Math.max(free[side], row + 1);
    free[side] = row + 2;
    return { place, side, row };
  });
})();
const planRows = Math.max(...plan.map((p) => p.row)) + 1;

/**
 * The road along the bottom of the screen: the kerb is the way through the street, one block a
 * place, and the button opens the directory with everything on it.
 */
export function Bar({ lines }: { lines: Record<string, string> }) {
  const board = useRef<HTMLDialogElement>(null);
  const plate = useRef<HTMLSpanElement>(null);
  const [here, setHere] = useState(0);
  const live = useSyncExternalStore(onLive, getLive, getServerLive);

  useEffect(
    () =>
      onWalk(({ pos, index }) => {
        plate.current?.style.setProperty("--at", ((pos + 0.5) / stops.length).toFixed(4));
        setHere(index);
      }),
    [],
  );

  const at = stops[here];
  const switches = (
    <>
      {live.world ? (
        <button type="button" className="switch" aria-pressed={live.sound} onClick={() => setLive({ sound: !live.sound })}>
          <span className="switch-lever" aria-hidden="true" />
          {C.sound}
        </button>
      ) : null}
      <button type="button" className="switch" aria-pressed={live.power} onClick={() => setLive({ power: !live.power })}>
        <span className="switch-lever" aria-hidden="true" />
        {C.power}
      </button>
    </>
  );

  return (
    <>
      <nav className="bar" aria-label={C.label}>
        <button type="button" className="bar-open needs-js" aria-haspopup="dialog" onClick={() => board.current?.showModal()}>
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <path d="M10 1v18M10 4.5H3.5v3H10M10 9.5h6.5v3H10" fill="none" stroke="currentColor" strokeWidth="2.2" />
          </svg>
          <span className="bar-long">{C.open}</span>
          <span className="bar-short">{C.openShort}</span>
        </button>
        <a className="bar-open no-js" href="#work">
          {C.open}
        </a>

        {/* The directory has the same links with words on them, so this strip stays out of the tab order. */}
        <div className="kerb" aria-hidden="true">
          {stops.map((place, i) => (
            <a key={place} href={anchor(place)} tabIndex={-1} data-here={i === here || undefined} data-end={i > 13 || undefined}>
              <span>{nameOf(place)}</span>
            </a>
          ))}
          <span ref={plate} className="kerb-at" />
        </div>
        <p className="bar-here" aria-hidden="true">
          {nameOf(at)}
        </p>

        <a className="bar-link" href={site.cv}>
          {C.cv}
        </a>
        <EmailLink className="bar-link" copiedLabel={C.copied}>
          {C.email}
        </EmailLink>
        <a className="bar-link bar-more" href={site.github}>
          {C.github}
        </a>
        <a className="bar-link bar-more" href={site.linkedin}>
          {C.linkedin}
        </a>
        <div className="bar-switches needs-js">{switches}</div>
      </nav>

      <dialog
        ref={board}
        className="board"
        aria-labelledby="board-title"
        onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
      >
        <div className="board-in">
          <header>
            <h2 id="board-title">{C.title}</h2>
            <p>{C.lead}</p>
            <button type="button" className="board-close" onClick={() => board.current?.close()}>
              {C.close}
            </button>
          </header>
          <p className="board-links">
            <a href={site.cv}>{C.cv}</a>
            <EmailLink copiedLabel={C.copied}>{C.email}</EmailLink>
            <a href={site.github}>{C.github}</a>
            <a href={site.linkedin}>{C.linkedin}</a>
          </p>
          <ol className="plan" style={{ "--rows": planRows } as CSSProperties}>
            {plan.map(({ place, side, row }, i) => (
              <li
                key={place}
                data-side={side}
                style={{ gridRow: `${row} / span 2`, "--ground": paint[place].ground, "--ink": paint[place].ink } as CSSProperties}
              >
                <a href={anchor(place)} aria-current={i === here ? "location" : undefined}>
                  <strong>
                    {breakable(nameOf(place))}
                    {startHere.includes(place) ? <span className="plan-first"> {C.first}</span> : null}
                  </strong>
                  <span className="plan-line">{place === "gate" ? C.gateLine : place === "ronda" ? C.rondaLine : lines[place]}</span>
                </a>
                {i === here ? (
                  <span className="plan-here">
                    <span className="sr-only">{C.here}</span>
                  </span>
                ) : null}
              </li>
            ))}
          </ol>
          <div className="board-switches">{switches}</div>
        </div>
      </dialog>
    </>
  );
}

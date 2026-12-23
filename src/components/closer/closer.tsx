"use client";

import { type KeyboardEvent, useEffect, useRef, useState } from "react";
import closer from "@/content/closer.json";
import retrieval from "@/content/retrieval.json";
import { getLive } from "@/lib/live";
import { createRun, isRight, type Pair, type Side, STREAK_GOAL } from "./rounds";
import { strings as S } from "./strings";

/** localStorage key for the best streak. */
const BEST_KEY = "rr:closer:best";
/**
 * Milliseconds a press is ignored after a pick or a new pair, so the second tap of a double tap
 * can't skip the scores it just revealed, or pick blind in the pair after.
 */
const SETTLE = 350;
/** Scores closer than this get the "barely split them" line. */
const CLOSE_CALL = 0.05;

const points = retrieval.points;
const deal = () => createRun(closer, points, Math.floor(Math.random() * 2 ** 31));
const fmt = (score: number) => score.toFixed(3);

function readBest(): number {
  try {
    return Number(localStorage.getItem(BEST_KEY)) || 0;
  } catch {
    return 0;
  }
}
function writeBest(n: number) {
  try {
    localStorage.setItem(BEST_KEY, String(n));
  } catch {
    // Private mode or blocked storage. The game still works, it just forgets.
  }
}

/** Why the model went the other way on the last pair. */
function whyLine(pair: Pair) {
  const win = fmt(pair.scores[pair.answer]);
  const lose = fmt(pair.scores[1 - pair.answer]);
  if (pair.trap) return S.over.why.trap(pair.trap.words, win, lose);
  if (pair.gap < CLOSE_CALL) return S.over.why.close(win, lose, fmt(pair.gap));
  return S.over.why.plain(win, lose);
}

/**
 * Closer: one question, two of my notes, and the player picks the one the embedding model scores
 * closer to it. A right call lights a window, the first wrong one ends the run. The pairs get closer
 * as the streak grows (rounds.ts). Mounted when someone presses Play.
 */
export function Closer() {
  const [game, setGame] = useState(() => {
    const run = deal();
    return { run, pair: run.next() };
  });
  const [phase, setPhase] = useState<"pick" | "reveal" | "over">("pick");
  const [pick, setPick] = useState<Side | null>(null);
  const [streak, setStreak] = useState(0);
  const [best, setBest] = useState(readBest);
  const [before, setBefore] = useState(best);
  const [said, setSaid] = useState(() => S.announce.start(game.pair.question.text));
  const settled = useRef(0);
  const question = useRef<HTMLParagraphElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  const result = useRef<HTMLHeadingElement>(null);

  const { pair } = game;
  const right = pick !== null && isRight(pair, pick);

  // A phone fits a whole round once what's above it is out of the way, so bring it up if it doesn't show.
  const root = useRef<HTMLDivElement>(null);
  const bring = () => {
    const box = root.current?.getBoundingClientRect();
    if (!box || (box.top >= 0 && box.bottom < window.innerHeight - 56)) return;
    root.current?.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  };

  useEffect(() => {
    question.current?.focus({ preventScroll: true });
    bring();
  }, [pair]);
  useEffect(() => {
    if (phase === "reveal") next.current?.focus({ preventScroll: true });
    if (phase === "over") {
      result.current?.focus({ preventScroll: true });
      bring();
    }
  }, [phase]);

  const early = (now: number) => now < settled.current;

  function choose(side: Side, now: number) {
    if (phase !== "pick" || early(now)) return;
    settled.current = now + SETTLE;
    setPick(side);
    setPhase("reveal");
    // The hill shows how all 51 notes did, once it can't give the answer away.
    getLive().world?.ask(closer.questions[pair.question.index]?.scores ?? null);
    const [win, lose] = [fmt(pair.scores[pair.answer]), fmt(pair.scores[1 - pair.answer])];
    if (!isRight(pair, side)) return setSaid(S.announce.wrong(win, lose));
    const n = streak + 1;
    setStreak(n);
    if (n > best) {
      setBest(n);
      writeBest(n);
    }
    setSaid(S.announce.right(win, lose, n) + (n === STREAK_GOAL ? ` ${S.announce.goal(n)}` : ""));
  }

  function advance(now: number) {
    if (phase !== "reveal" || early(now)) return;
    settled.current = now + SETTLE;
    getLive().world?.ask(null);
    if (!right) return setPhase("over");
    const dealt = game.run.next();
    setGame({ ...game, pair: dealt });
    setPick(null);
    setPhase("pick");
    setSaid(dealt.fresh ? S.announce.newQuestion(dealt.question.text) : "");
  }

  function again() {
    const run = deal();
    const first = run.next();
    setGame({ run, pair: first });
    setBefore(best);
    setPick(null);
    setStreak(0);
    setPhase("pick");
    setSaid(S.announce.start(first.question.text));
  }

  // Keys only while focus is in the game, so the page keeps its own keys everywhere else.
  function onKeys(e: KeyboardEvent) {
    if (phase !== "pick" || e.repeat || e.altKey || e.ctrlKey || e.metaKey) return;
    const side = e.key === "1" || e.key === "ArrowLeft" ? 0 : e.key === "2" || e.key === "ArrowRight" ? 1 : null;
    if (side === null) return;
    e.preventDefault();
    choose(side, e.timeStamp);
  }

  const windows = Math.max(STREAK_GOAL, streak);
  return (
    <div ref={root} className="closer" data-phase={phase} onKeyDown={onKeys}>
      <div className="closer-row" aria-hidden="true">
        {Array.from({ length: windows }, (_, i) => (
          <i key={i} data-lit={i < streak || undefined} />
        ))}
      </div>
      {phase === "over" && best <= streak ? null : <p className="closer-streak">{S.streak(streak, best)}</p>}

      {phase === "over" ? (
        <div className="closer-over">
          <h3 ref={result} tabIndex={-1} className="big">
            {S.over.head(streak)}
          </h3>
          <p>
            <b>{S.over.line(streak, STREAK_GOAL, closer.dims)}</b> {streak > 0 ? S.over.best(best, best > before) : null}
          </p>
          <p>{whyLine(pair)}</p>
          <button type="button" className="paint-btn" onClick={again}>
            {S.over.again}
          </button>
        </div>
      ) : (
        <>
          <p ref={question} tabIndex={-1} className="closer-q">
            {pair.question.text}
          </p>
          <div className="closer-pair" role="group" aria-label={S.notesLabel} key={pair.round}>
            {([0, 1] as const).map((side) => (
              <button
                key={side}
                type="button"
                className="note"
                data-state={phase === "pick" ? "idle" : side === pair.answer ? "win" : "lose"}
                data-picked={side === pick || undefined}
                aria-disabled={phase === "reveal" || undefined}
                aria-keyshortcuts={side ? "2 ArrowRight" : "1 ArrowLeft"}
                onClick={(e) => choose(side, e.timeStamp)}
              >
                <span className="note-text">{points[pair.notes[side]].text}</span>
                <span className="note-foot">
                  <b aria-hidden={phase === "pick" || undefined}>{phase === "pick" ? S.hidden : fmt(pair.scores[side])}</b>
                  {phase === "reveal" && side === pair.answer ? <span className="note-tag">{S.closer}</span> : null}
                  {phase === "reveal" && side === pick && side !== pair.answer ? <span className="note-tag">{S.yours}</span> : null}
                </span>
              </button>
            ))}
          </div>
          <div className="closer-next">
            {phase === "pick" ? (
              <p>
                {S.how} {S.hint}
              </p>
            ) : (
              <>
                <button ref={next} type="button" className="paint-btn" onClick={(e) => advance(e.timeStamp)}>
                  {right ? S.next : S.result}
                </button>
                <p>{S.gap(fmt(pair.gap))}</p>
              </>
            )}
          </div>
        </>
      )}
      <p className="sr-only" role="status">
        {said}
      </p>
    </div>
  );
}

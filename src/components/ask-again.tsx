"use client";

import { type CSSProperties, useEffect, useRef, useState } from "react";
import { askCopy } from "@/content/copy";
import { getLive } from "@/lib/live";
import { onWalk } from "@/lib/street";
import { stops } from "@/places/paint";

/*
  Ten questions were embedded ahead of time (src/content/closer.json, the same file the game deals
  from) and scored against the 51 notes. Picking one lists its three closest notes with those real
  scores and lights the houses on the hill by all 51. Nothing is sent anywhere.

  The questions are in the page from the start. The scores and the notes' text are loaded on the
  first sign of interest.
*/

const TOP = 3;
const load = () =>
  Promise.all([import("@/content/closer.json"), import("@/content/retrieval.json")]).then(([c, r]) => ({
    questions: c.default.questions,
    notes: r.default.points,
  }));
type Data = Awaited<ReturnType<typeof load>>;
let data: Promise<Data> | null = null;
const loadOnce = () => (data ??= load().catch((e) => ((data = null), Promise.reject(e))));

type Answer = { text: string; total: number; hits: { source: string; text: string; score: number }[] };

export function AskAgain({ questions, houses }: { questions: { id: string; text: string }[]; houses: string }) {
  const [picked, setPicked] = useState("");
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [state, setState] = useState<"idle" | "loading" | "failed">("idle");
  const latest = useRef("");

  async function pick(id: string) {
    latest.current = id;
    setPicked(id);
    if (!id) {
      setAnswer(null);
      setState("idle");
      getLive().world?.ask(null);
      return;
    }
    setState("loading");
    try {
      const { questions: qs, notes } = await loadOnce();
      if (latest.current !== id) return;
      const q = qs.find((x) => x.id === id)!;
      const order = q.scores.map((score, i) => ({ score, i })).sort((a, b) => b.score - a.score || a.i - b.i);
      setAnswer({ text: q.text, total: notes.length, hits: order.slice(0, TOP).map(({ score, i }) => ({ ...notes[i], score })) });
      setState("idle");
      getLive().world?.ask(q.scores);
    } catch {
      if (latest.current === id) setState("failed");
    }
  }

  // The hill goes back to an ordinary evening once you walk away from the post.
  useEffect(() => onWalk(({ index }) => index < stops.length - 1 && getLive().world?.ask(null)), []);

  const warm = () => void loadOnce().catch(() => {});
  return (
    <div className="asking">
      <p id="ask-label">
        {askCopy.label} <span className="when-live">{houses}</span>
      </p>
      <div className="ask-list needs-js" role="group" aria-labelledby="ask-label" onPointerEnter={warm} onFocus={warm}>
        {questions.map((q) => (
          <button key={q.id} type="button" aria-pressed={picked === q.id} onClick={() => void pick(q.id)}>
            {q.text}
          </button>
        ))}
      </div>
      {/* A phone has a good wheel for picking one of ten, and it leaves the hill in view. */}
      <div className="ask-select needs-js">
        <select aria-label={askCopy.select} value={picked} onFocus={warm} onChange={(e) => void pick(e.target.value)}>
          <option value="">{askCopy.choose}</option>
          {questions.map((q) => (
            <option key={q.id} value={q.id}>
              {q.text}
            </option>
          ))}
        </select>
      </div>
      <ul className="no-js">
        {questions.map((q) => (
          <li key={q.id}>{q.text}</li>
        ))}
      </ul>

      <p className="sr-only" role="status">
        {state === "failed" ? askCopy.failed : state === "loading" ? askCopy.loading : answer ? askCopy.announce(answer.text, answer.hits.length) : ""}
      </p>
      <div className="ask-out needs-js" aria-busy={state === "loading" || undefined}>
        {state === "failed" ? <p>{askCopy.failed}</p> : null}
        {answer && state !== "failed" ? (
          <>
            <p className="ask-head">{askCopy.head(answer.hits.length, answer.total)}</p>
            <ol className="sources" key={answer.text}>
              {answer.hits.map((h, i) => (
                <li key={h.source + i} style={{ "--score": h.score } as CSSProperties}>
                  <span className="source-head">
                    <strong>{h.source}</strong>
                    <span>
                      <span className="sr-only">{askCopy.scoreLabel} </span>
                      {h.score.toFixed(3)}
                    </span>
                  </span>
                  <span className="source-text">{h.text}</span>
                </li>
              ))}
            </ol>
          </>
        ) : null}
      </div>
    </div>
  );
}

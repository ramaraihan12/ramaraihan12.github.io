"use client";

import { type ReactNode, useState } from "react";
import { playCopy } from "@/content/copy";
import type { Closer } from "./closer";

type Game = typeof Closer;
let job: Promise<Game> | null = null;
const loadGame = () => (job ??= import("./closer").then((m) => m.Closer).catch((e) => ((job = null), Promise.reject(e))));

/** The Play button. The game is a chunk of its own, fetched when someone reaches for it. */
export function PlayButton({ example }: { example: ReactNode }) {
  const [game, setGame] = useState<{ Game: Game } | null>(null);
  const [state, setState] = useState<"idle" | "loading" | "failed">("idle");
  if (game) return <game.Game />;

  const warm = () => void loadGame().catch(() => {});
  async function play() {
    setState("loading");
    try {
      setGame({ Game: await loadGame() });
    } catch {
      setState("failed");
    }
  }
  return (
    <>
      <p className="needs-js">
        <button type="button" className="paint-btn" onClick={() => void play()} onPointerEnter={warm} onPointerDown={warm} onFocus={warm} aria-busy={state === "loading" || undefined}>
          {state === "loading" ? playCopy.loading : playCopy.play}
        </button>
      </p>
      <p className="no-js">{playCopy.noScript}</p>
      {state === "failed" ? <p role="alert">{playCopy.failed}</p> : null}
      <div className={state === "failed" ? undefined : "no-js"}>{example}</div>
    </>
  );
}

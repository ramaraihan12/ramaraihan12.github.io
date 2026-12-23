import { playCopy } from "@/content/copy";
import closer from "@/content/closer.json";
import retrieval from "@/content/retrieval.json";
import { PlayButton } from "./play-section";
import { createRun } from "./rounds";
import { strings as S } from "./strings";

/** Any seed works for the example. This one deals a pair that reads at a glance. */
const EXAMPLE_SEED = 3;

/** The game's place on the wall: what it is, the Play button, and one played round for when it can't run. */
export function Play() {
  const pair = createRun(closer, retrieval.points, EXAMPLE_SEED).next();
  return (
    <>
      <p>{playCopy.intro}</p>
      <PlayButton
        example={
          <div className="closer">
            <p className="closer-q">{pair.question.text}</p>
            <ol className="closer-pair" aria-label={S.notesLabel}>
              {pair.notes.map((index, side) => (
                <li key={index} className="note" data-state={side === pair.answer ? "win" : "lose"}>
                  <span className="note-text">{retrieval.points[index].text}</span>
                  <span className="note-foot">
                    <b>{pair.scores[side].toFixed(3)}</b>
                    {side === pair.answer ? <span className="note-tag">{S.closer}</span> : null}
                  </span>
                </li>
              ))}
            </ol>
          </div>
        }
      />
    </>
  );
}

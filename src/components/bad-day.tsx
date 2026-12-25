"use client";

import { useEffect, useRef, useState } from "react";
import { stopCopy } from "@/content/copy";
import { loadSim } from "@/lib/live";
import { onWalk, indexOf } from "@/lib/street";
import type { Action, PlaceId, Readout, Sim } from "@/places/types";

type Face = { actions: Action[]; readouts: Readout[]; status: string };

/** How long the status has to hold still before a screen reader hears it. */
const SETTLED = 900;

/**
 * The buttons and the reading for one place, drawn from its sim. `first` is the sim's opening state,
 * rendered into the page at build time, so nothing jumps when the real one arrives.
 */
export function BadDay({ place, first, note }: { place: PlaceId; first: Face; note: string }) {
  const [face, setFace] = useState(first);
  const [said, setSaid] = useState("");
  const [sim, setSim] = useState<Sim | null>(null);
  const [failed, setFailed] = useState(false);
  const touched = useRef(false);
  const status = failed && !sim ? stopCopy.failed : face.status;

  useEffect(() => {
    if (sim) return;
    const mine = indexOf(place);
    return onWalk(({ index }) => {
      if (Math.abs(index - mine) <= 1) loadSim(place)?.then(setSim, () => {});
    });
  }, [place, sim]);

  useEffect(() => {
    if (!sim) return;
    const read = () => setFace({ actions: sim.actions(), readouts: sim.readouts(), status: sim.status() });
    read();
    return sim.subscribe(read);
  }, [sim]);

  // Read out only once it has settled, and only to someone who pressed something here.
  useEffect(() => {
    if (!touched.current) return;
    const timer = setTimeout(() => setSaid(status), SETTLED);
    return () => clearTimeout(timer);
  }, [status]);

  async function act(id: string) {
    touched.current = true;
    if (sim) return sim.act(id);
    // Emptied, so a second failure is read out too.
    setSaid("");
    setFailed(false);
    const s = await loadSim(place, true)?.catch(() => setFailed(true));
    if (!s) return;
    setSim(s);
    s.act(id);
  }

  return (
    <div className="bad" role="group" aria-label={`${stopCopy.sim}: ${place}`}>
      <p className="bad-status" aria-hidden="true">
        {status}
      </p>
      <p className="sr-only" role="status">
        {said}
      </p>
      <div className="bad-acts" data-n={face.actions.length}>
        {face.actions.map((a, i) => (
          <button
            // By place, not by id: a switch gets another id when it's pressed, and a new button would lose the focus.
            key={i}
            type="button"
            className="act"
            data-kind={a.kind}
            aria-pressed={a.pressed}
            // Not disabled: that would drop the keyboard focus the moment a button is used up.
            aria-disabled={a.disabled || undefined}
            onClick={() => !a.disabled && void act(a.id)}
          >
            {a.label}
          </button>
        ))}
      </div>
      <dl className="bad-reads">
        {face.readouts.map((r) => (
          <div key={r.label}>
            <dt>{r.label}</dt>
            <dd>{r.value}</dd>
          </div>
        ))}
      </dl>
      <p className="bad-note">{note}</p>
    </div>
  );
}

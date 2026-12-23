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
  const sim = useRef<Sim | null>(null);
  const touched = useRef(false);

  useEffect(() => {
    let stop: (() => void) | undefined;
    let gone = false;
    const mine = indexOf(place);
    const unwalk = onWalk(({ index }) => {
      if (sim.current || Math.abs(index - mine) > 1) return;
      loadSim(place)?.then((s) => {
        if (gone || sim.current) return;
        sim.current = s;
        const read = () => setFace({ actions: s.actions(), readouts: s.readouts(), status: s.status() });
        stop = s.subscribe(read);
        read();
      }, () => {});
    });
    return () => {
      gone = true;
      sim.current = null;
      unwalk();
      stop?.();
    };
  }, [place]);

  // Read out only once it has settled, and only to someone who pressed something here.
  useEffect(() => {
    if (!touched.current) return;
    const timer = setTimeout(() => setSaid(face.status), SETTLED);
    return () => clearTimeout(timer);
  }, [face.status]);

  async function act(id: string) {
    touched.current = true;
    const s = sim.current ?? (await loadSim(place));
    s?.act(id);
  }

  return (
    <div className="bad" role="group" aria-label={`${stopCopy.sim}: ${place}`}>
      <p className="bad-status" aria-hidden="true">
        {face.status}
      </p>
      <p className="sr-only" role="status">
        {said}
      </p>
      <div className="bad-acts" data-n={face.actions.length}>
        {face.actions.map((a) => (
          <button
            key={a.id}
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

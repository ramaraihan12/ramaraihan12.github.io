/**
 * What a place on the street can do. The sims are plain logic with no DOM and no WebGL, so the
 * 3D scene and the page's own buttons read the same one and can't disagree.
 */
export type Action = {
  id: string;
  label: string;
  /** "break" causes the bad day, "fix" ends it, "do" is ordinary use. */
  kind: "break" | "fix" | "do";
  disabled?: boolean;
  /** Set on toggles only. */
  pressed?: boolean;
};

export type Readout = { label: string; value: string };

export interface Sim<S = unknown> {
  readonly state: S;
  /** Four at most. */
  actions(): Action[];
  /** Unknown and disabled ids do nothing. */
  act(id: string): void;
  /** Moves time on by dt seconds. True while something is still going on. */
  tick(dt: number): boolean;
  /** One plain sentence about what's happening now. Also read out by screen readers. */
  status(): string;
  /** Four at most. */
  readouts(): Readout[];
  reset(): void;
  /** Runs fn when the actions, the status or the readouts change. Returns the unsubscribe. */
  subscribe(fn: () => void): () => void;
}

/** The project's name, plus "gate" and "ronda". */
export type PlaceId = string;

import type { PlaceId, Sim } from "@/places/types";

/** The deal between the page and the 3D street. The page only talks to it through this. */
export type WorldOptions = {
  canvas: HTMLCanvasElement;
  /** Where its files are, "/world/". */
  assets: string;
  /** No camera travel, no flicker, no rain: still frames that crossfade. */
  reduced: boolean;
  /** The picture is a band across the top of a phone, not the whole screen. */
  portrait: boolean;
  /** The same instance the page's buttons work on. Undefined until its chunk is in, so ask each time. */
  sim(place: PlaceId): Sim | undefined;
};

export interface World {
  /** 0 is the gate, i is stop i, and fractions are on the way between two. */
  setPath(pos: number): void;
  readonly stops: readonly PlaceId[];
  setAmbient(o: { sound?: boolean; power?: boolean }): void;
  /** Lights the houses on the hill by similarity. null is an ordinary evening. */
  ask(scores: number[] | null): void;
  resize(): void;
  dispose(): void;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- each event has its own payload
  on(type: "progress" | "ready" | "stage" | "pick" | "quality" | "lost", fn: (e: any) => void): () => void;
}

export type CreateWorld = (o: WorldOptions) => World;

/** The one line to change to swap the renderer. */
export const loadWorld = (): Promise<CreateWorld> => import("@/world/stub").then((m) => m.createWorld);

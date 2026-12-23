/* eslint-disable @typescript-eslint/no-explicit-any -- the baked files describe themselves in JSON, and GL is called in long rows */
import type { Sim } from "@/places/types";
import type { Batch, Board, Gfx, Ropes, Sprites } from "./gfx";
import type { V3 } from "./math";
import type { Sound } from "./sound";
/** Where the camera stands and what has to fit in the free part of the picture. Metres. */
export type Shot = { eye: V3; at: V3; w: number; h: number };
export type Stop = Shot & { phone?: Shot };
/** Something you can tap. `line` is a wire, `r` a round target. */
export type Hit = { id: string; p?: V3; r?: number; line?: V3[] };
export type Ctx = {
  g: Gfx;
  anchors: any;
  plot: { side: number; y: number };
  sim(): Sim | undefined;
  sound: Sound;
  reduced: boolean;
  small: boolean;
  boxes: Batch;
  tubes: Batch;
  ropes: Ropes;
  sprites: Sprites;
  board(corners: V3[], glow: number): Board;
  power(): { on: boolean; since: number };
};
export interface PlaceView {
  /** once a frame while the place is near. Put boxes, sprites and ropes here. */
  step(dt: number, t: number): void;
  /** 0..1 for the place's two baked lights */
  light(ch: "A" | "B"): number;
  hits(): Hit[];
  /** points that light people and moving things nearby */
  lamps?(): [V3, V3][];
  dispose(): void;
}
export type ViewModule = { stop: Stop; tint: { A: V3; B: V3 }; create(c: Ctx): PlaceView };

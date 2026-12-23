/* eslint-disable @typescript-eslint/no-explicit-any -- the baked files describe themselves in JSON, and GL is called in long rows */
import type { Sim } from "@/places/types";
import type { Batch, Board, Frame, Gfx, Ropes, Sprites } from "./gfx";
import type { V3 } from "./math";
import type { Part, Person } from "./rig";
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
  /** somebody placed with K.mesh(sdf.…, name="…"). They already breathe, shift and look around; ask them for more. */
  person(name: string): Person;
  /** a thing made with K.part("…"), to pick up and put down */
  part(name: string): Part;
  /** 0..1, the street's power as it reaches this plot: it goes out house by house, and comes back the same way */
  light(): number;
  /** a question is lighting the hill: is one, and how long ago it was asked */
  asked(): { on: boolean; since: number };
  /** the same as on or off, and how long ago it turned here */
  power(): { on: boolean; since: number };
};
/** What draw() gets. It starts out in "dyn", the program of the loose boxes, so a Batch of your own can draw right away. */
export type Painter = {
  mirror: boolean;
  frame: Frame;
  /** a program made ready for this pass: "dyn", "part" for meshes with a paint of their own, "sign" for a flat picture.
   * It starts out lit by the street: call room() after it for other lamps. */
  use(name: "dyn" | "part" | "sign"): any;
  /** up to four lamps of your own instead of the street's, and how much of the sky gets in, 0..1 */
  room(lamps: [V3, V3][], sky?: number): void;
};
export interface PlaceView {
  /** once a frame while the place is near. Put boxes, sprites and ropes here. */
  step(dt: number, t: number): void;
  /** 0..1 for the place's two baked lights */
  light(ch: "A" | "B"): number;
  hits(): Hit[];
  /** a tap on something no sim knows about */
  tap?(id: string): void;
  /** points that light people and moving things nearby */
  lamps?(): [V3, V3][];
  /** things with a program or lamps of their own: called while the place is near, twice a frame, the reflection first */
  draw?(d: Painter): void;
  dispose(): void;
}
export type ViewModule = { stop: Stop; tint: { A: V3; B: V3 }; create(c: Ctx): PlaceView };

import { makeSim, plural, still, wait, type Span, type Spot } from "../sim-kit";

export type Clip = Spot<"film" | "bench" | "channel"> & {
  id: number;
  /** Where it was cut from, 0 to 1 along the long video. */
  start: number;
  end: number;
  /** Where the face is in the wide frame, 0 to 1. The vertical crop is set around it. */
  face: number;
  crop: Span;
  subtitles: Span;
};
export type State = {
  t: number;
  video: Spot<"shelf" | "table"> & { id: number };
  step: "idle" | "transcribing" | "picking" | "cropping" | "subtitles" | "uploading" | "done";
  transcript: Span;
  clips: Clip[];
};

export const create = (seed = 1) =>
  makeSim<State>(seed, (k) => {
    let line = "";
    const cuts = () =>
      [0.08, 0.4, 0.72].map((from) => {
        const start = from + k.rand() * 0.08;
        const clip: Clip = {
          id: k.id(), start, end: start + 0.08 + k.rand() * 0.05, face: 0.25 + k.rand() * 0.5,
          crop: wait(), subtitles: wait(), ...still<Clip["at"]>("film"),
        };
        return clip;
      });

    return {
      start() {
        line = "A long video is on the shelf, ready to be cut into short vertical clips.";
        return { t: 0, video: { id: k.id(), ...still<"shelf" | "table">("shelf") }, step: "idle", transcript: wait(), clips: [] };
      },
      actions: (s) => [
        { id: "cut", label: "Put in a long video", kind: "do", disabled: s.step !== "idle" && s.step !== "done" },
      ],
      act: {
        cut(s) {
          s.video = { id: k.id(), ...still<"shelf" | "table">("shelf") };
          s.clips = [];
          s.transcript = wait();
          k.go(s.video, "table", 0.5);
          k.run(s.transcript, 1.4);
          s.step = "transcribing";
          line = "The speech in the long video is written out as text.";
          k.script(
            [1.5, () => {
              s.step = "picking";
              s.clips = cuts();
              s.clips.forEach((c, i) => k.after(0.2 + i * 0.25, () => k.go(c, "bench", 0.6)));
              line = "Gemini reads the text and picks the highlights.";
            }],
            [1.4, () => {
              s.step = "cropping";
              s.clips.forEach((c) => k.run(c.crop, 0.9));
              line = "Each clip is cropped to a tall frame around the face.";
            }],
            [1.1, () => {
              s.step = "subtitles";
              s.clips.forEach((c) => k.run(c.subtitles, 0.9));
              line = "The subtitles are burned in.";
            }],
            [1.1, () => {
              s.step = "uploading";
              s.clips.forEach((c, i) => k.after(i * 0.2, () => k.go(c, "channel", 0.7)));
              line = "The clips are uploaded to my own YouTube channel.";
            }],
            [1.2, () => {
              s.step = "done";
              line = `One long video in, ${plural(s.clips.length, "vertical clip")} out.`;
            }],
          );
        },
      },
      status: () => line,
      readouts: (s) => [
        { label: "step", value: s.step === "idle" ? "not started" : s.step },
        { label: "clips", value: String(s.clips.length) },
      ],
    };
  });

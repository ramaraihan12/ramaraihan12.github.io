import { makeSim, plural, still, type Spot } from "../sim-kit";

export type Issue = Spot<"slot" | "desk" | "board"> & {
  id: number;
  number: number;
  kind: "clear" | "repeat" | "thin" | "unclear";
  title: string;
  step: "new" | "comparing" | "reading" | "done";
  labels: string[];
  /** Flagged as likely, never closed. */
  duplicateOf: number | null;
  /** What the comment asks for. */
  asks: string[];
  comment: string | null;
};
/** The last six issues. Number 1 stays, because the repeats point at it. */
export type State = { t: number; issues: Issue[] };

// The app these are about is made up, like the one in the project's demo repo.
const KINDS: Record<Issue["kind"], { title: string; intro: string; labels: string[]; duplicateOf: number | null; asks: string[]; comment: string | null; done: string }> = {
  clear: {
    title: "Add a way to share one list with two people",
    intro: "A clear feature request comes in.",
    labels: ["enhancement"],
    duplicateOf: null,
    asks: [],
    comment: null,
    done: "It gets a label and no comment, because nothing is missing.",
  },
  repeat: {
    title: "Ticked items are back when I open the list again",
    intro: "Someone reports a bug that's already on the board, in other words.",
    labels: ["bug"],
    duplicateOf: 1,
    asks: [],
    comment: "It might be the same as #1.",
    done: "It gets a label and a comment that it might be the same as issue 1.",
  },
  thin: {
    title: "it doesn't work",
    intro: "A one-line complaint comes in.",
    labels: ["bug"],
    duplicateOf: null,
    asks: ["version", "steps", "logs"],
    comment: "Could you add the version, the steps and the logs?",
    done: "It asks for the version, the steps and the logs, in one short comment.",
  },
  unclear: {
    title: "about the list",
    intro: "An issue comes in that could mean anything.",
    labels: [],
    duplicateOf: null,
    asks: [],
    comment: null,
    done: "The model isn't sure about this one, so it leaves it alone for a person.",
  },
};

export const create = (seed = 1) =>
  makeSim<State>(seed, (k) => {
    let line = "";
    let number = 1;

    function open(s: State, kind: Issue["kind"]) {
      const c = KINDS[kind];
      const issue: Issue = {
        id: k.id(), number: ++number, kind, title: c.title, step: "new",
        labels: [], duplicateOf: null, asks: [], comment: null, ...still<Issue["at"]>("slot"),
      };
      s.issues.push(issue);
      if (s.issues.length > 6) s.issues.splice(1, 1);
      k.go(issue, "desk", 0.5);
      line = c.intro;
      k.script(
        [0.8, () => {
          issue.step = "comparing";
          line = "It compares it with the issues that are already open.";
        }],
        [0.9, () => {
          issue.step = "reading";
          line = "The model reads it and says how sure it is.";
        }],
        [1, () => {
          issue.step = "done";
          issue.labels = [...c.labels];
          issue.duplicateOf = c.duplicateOf;
          issue.asks = [...c.asks];
          issue.comment = c.comment;
          k.go(issue, "board", 0.6);
          line = c.done;
        }],
      );
    }

    return {
      start() {
        number = 1;
        line = "One open issue on the board, already labelled as a bug.";
        return {
          t: 0,
          issues: [{
            id: k.id(), number: 1, kind: "clear", title: "Items I tick off come back after a restart", step: "done",
            labels: ["bug"], duplicateOf: null, asks: [], comment: null, ...still<Issue["at"]>("board"),
          }],
        };
      },
      actions(s) {
        const disabled = s.issues.filter((i) => i.step !== "done").length >= 3;
        return [
          { id: "clear", label: "Open a clear issue", kind: "do", disabled },
          { id: "repeat", label: "Open a duplicate", kind: "do", disabled },
          { id: "thin", label: "Open one with no details", kind: "do", disabled },
          { id: "unclear", label: "Open an unclear one", kind: "do", disabled },
        ];
      },
      act: {
        clear: (s) => open(s, "clear"),
        repeat: (s) => open(s, "repeat"),
        thin: (s) => open(s, "thin"),
        unclear: (s) => open(s, "unclear"),
      },
      status: () => line,
      readouts(s) {
        const last = s.issues[s.issues.length - 1];
        const done = last.step === "done";
        return [
          { label: "on the board", value: plural(s.issues.filter((i) => i.step === "done").length, "issue") },
          { label: "newest label", value: done ? last.labels.join(", ") || "none" : "reading" },
          { label: "comment", value: !done ? "not yet" : last.duplicateOf !== null ? `may repeat #${last.duplicateOf}` : last.asks.length ? "asks for details" : "none" },
        ];
      },
    };
  });

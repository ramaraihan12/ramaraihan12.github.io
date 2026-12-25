import { makeSim, still, type Span, type Spot } from "../sim-kit";

export type Label = "bug" | "feature" | "question" | "docs";
export type Issue = Spot<"inbox" | "model" | Label> & { id: number; title: string; label: Label | null };
export type State = {
  t: number;
  online: boolean;
  /** p is the download. At 1 the model is in the browser and needs nothing else. */
  model: Span;
  /** The last six, newest at the end. */
  issues: Issue[];
  /** The 50 test issues against what the maintainer chose. */
  test: { running: boolean; done: number; matched: number; cases: { id: number; match: boolean; seen: boolean }[] };
};

const ISSUES: [string, Label][] = [
  ["Crash when saving a project with an empty name", "bug"],
  ["Add a dark theme to the settings page", "feature"],
  ["How do I change the default port?", "question"],
  ["The install guide skips a step on Windows", "docs"],
];
const MATCHED = 38;

export const create = (seed = 1) =>
  makeSim<State>(seed, (k) => {
    let line = "";
    let turn = 0;

    /** 38 of the 50 match, as measured. Which ones is made up. */
    function cases() {
      let left = MATCHED;
      return Array.from({ length: 50 }, (_, i) => {
        const match = k.rand() < left / (50 - i);
        if (match) left--;
        return { id: i + 1, match, seen: false };
      });
    }

    const where = (s: State) => (s.online ? "in this browser" : "with no internet");

    return {
      start() {
        turn = 0;
        line = "The 14 MB model is downloading. That only has to happen once.";
        const s: State = {
          t: 0,
          online: true,
          model: { p: 0, since: 0, dur: 0 },
          issues: [],
          test: { running: false, done: 0, matched: 0, cases: cases() },
        };
        k.run(s.model, 2);
        k.after(2, () => (line = "The model is loaded and runs in this browser. Issue text stays on the page."));
        return s;
      },
      actions(s) {
        const loaded = s.model.p >= 1;
        const queued = s.issues.filter((i) => i.label === null).length;
        return [
          s.online
            ? { id: "offline", label: "Go offline", kind: "break", disabled: !loaded }
            : { id: "online", label: "Go back online", kind: "fix" },
          { id: "sort", label: "Sort an issue", kind: "do", disabled: !loaded || queued >= 3 },
          { id: "test", label: "Check it on 50 test issues", kind: "do", disabled: !loaded || s.test.running },
        ];
      },
      act: {
        offline(s) {
          s.online = false;
          line = "The internet is off. The model is already here, so it keeps working.";
        },
        online(s) {
          s.online = true;
          line = "The internet is back. Nothing had to catch up.";
        },
        sort(s) {
          const [title, label] = ISSUES[turn++ % ISSUES.length];
          const issue: Issue = { id: k.id(), title, label: null, ...still<Issue["at"]>("inbox") };
          s.issues.push(issue);
          if (s.issues.length > 6) s.issues.shift();
          line = `It reads "${title}".`;
          k.script(
            [0.4, () => k.go(issue, "model", 0.5)],
            [1, () => {
              issue.label = label;
              k.go(issue, label, 0.6);
              line = `Sorted as ${label === "docs" ? "docs" : `a ${label}`}, ${where(s)}.`;
            }],
          );
        },
        test(s) {
          s.test = { running: true, done: 0, matched: 0, cases: cases() };
          line = "It goes through 50 test issues that a maintainer had already labelled.";
          s.test.cases.forEach((c, i) =>
            k.after(0.5 + i * 0.05, () => {
              c.seen = true;
              s.test.done++;
              if (c.match) s.test.matched++;
            }),
          );
          k.after(3.3, () => {
            s.test.running = false;
            line = `It chose the same label as the maintainer on ${s.test.matched} of 50.`;
          });
        },
      },
      status: () => line,
      readouts: (s) => [
        { label: "model", value: s.model.p >= 1 ? "in the browser" : "downloading" },
        { label: "internet", value: s.online ? "on" : "off" },
        { label: "agrees with the maintainer", value: s.test.done ? `${s.test.matched} of ${s.test.done}` : "not checked yet" },
      ],
    };
  });

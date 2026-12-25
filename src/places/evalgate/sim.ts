import { makeSim, still, type Span, type Spot } from "../sim-kit";

export type Case = {
  id: number;
  /** Right or wrong on the base commit, null until it has run. */
  base: boolean | null;
  /** The same question on the pull request. */
  head: boolean | null;
};
export type PullRequest = Spot<"road" | "gate" | "through"> & {
  id: number;
  kind: "harmless" | "drop";
  title: string;
  unitTests: "running" | "green";
  step: "opened" | "asking" | "comparing" | "done";
};
export type State = {
  t: number;
  pr: PullRequest;
  gate: "open" | "shut" | "waiting";
  /** 50 questions, asked on both sides in the same order. */
  cases: Case[];
  base: { right: number; asked: number };
  head: { right: number; asked: number };
  compare: { worse: number; better: number; p: number } | null;
  /** The one comment on the pull request. p is how much of it is written. */
  comment: (Span & { text: string }) | null;
};

const N = 50;
// Both are real runs on text-to-sql-chat: how many questions flipped to wrong, and to right.
const RUNS = {
  drop: { title: "drop the revenue rules from the schema comments", worse: 10, better: 1 },
  harmless: { title: "add sampled, redacted tracing", worse: 0, better: 0 },
};
const BASE_RIGHT = 26;

/** How likely a drop like this is by chance: exact, one-sided McNemar. */
export function pValue(worse: number, better: number) {
  const n = worse + better;
  let ways = 1;
  let sum = 0;
  for (let i = 0; i <= better; i++) {
    sum += ways;
    ways = (ways * (n - i)) / (i + 1);
  }
  return sum / 2 ** n;
}

export const create = (seed = 1) =>
  makeSim<State>(seed, (k) => {
    let line = "";

    /** Which questions each side gets right. Only the totals and the flips are from the real run. */
    function results(kind: PullRequest["kind"]) {
      const { worse, better } = RUNS[kind];
      const order = Array.from({ length: N }, (_, i) => i);
      for (let i = N - 1; i > 0; i--) {
        const j = Math.floor(k.rand() * (i + 1));
        [order[i], order[j]] = [order[j], order[i]];
      }
      const base = new Set(order.slice(0, BASE_RIGHT));
      const head = new Set([...order.slice(worse, BASE_RIGHT), ...order.slice(BASE_RIGHT, BASE_RIGHT + better)]);
      return { base, head };
    }

    function open(s: State, kind: PullRequest["kind"]) {
      const { title, worse, better } = RUNS[kind];
      const { base, head } = results(kind);
      const pr: PullRequest = { id: k.id(), kind, title, unitTests: "running", step: "opened", ...still<PullRequest["at"]>("road") };
      s.pr = pr;
      s.gate = "waiting";
      s.cases = Array.from({ length: N }, (_, i) => ({ id: i + 1, base: null, head: null }));
      s.base = { right: 0, asked: 0 };
      s.head = { right: 0, asked: 0 };
      s.compare = null;
      s.comment = null;
      k.go(pr, "gate", 0.8);
      line = kind === "drop" ? "A pull request takes out the revenue rules the model reads." : "A pull request adds tracing. The answers shouldn't change.";
      k.after(1, () => {
        pr.step = "asking";
        line = "The same 50 questions run on the code before and after the change.";
      });
      for (let i = 0; i < N; i++) {
        k.after(1 + i * 0.05, () => {
          const c = s.cases[i];
          c.base = base.has(i);
          c.head = head.has(i);
          s.base.asked++;
          s.head.asked++;
          if (c.base) s.base.right++;
          if (c.head) s.head.right++;
        });
      }
      k.after(2, () => (pr.unitTests = "green"));
      k.script(
        [3.6, () => {
          pr.step = "comparing";
          s.compare = { worse, better, p: pValue(worse, better) };
          line = "The unit tests are green. Now it compares the answers question by question.";
        }],
        [0.9, () => {
          const text = `${s.base.right} of ${N} right before, ${s.head.right} of ${N} after`;
          s.comment = { text, p: 0, since: 0, dur: 0 };
          k.run(s.comment, 0.5);
        }],
        [0.6, () => {
          pr.step = "done";
          if (kind === "drop") {
            s.gate = "shut";
            line = `It went from ${s.base.right} to ${s.head.right} of ${N} right (p = 0.006), so the gate is shut. The unit tests stayed green.`;
          } else {
            s.gate = "open";
            k.go(pr, "through", 0.9);
            line = `Still ${s.head.right} of ${N} right, so the check passes and the gate opens.`;
          }
        }],
      );
    }

    return {
      start() {
        const { base, head } = results("harmless");
        line = "The last pull request passed the check, so the gate is open.";
        return {
          t: 0,
          pr: { id: k.id(), kind: "harmless", title: RUNS.harmless.title, unitTests: "green", step: "done", ...still<PullRequest["at"]>("through") },
          gate: "open",
          cases: Array.from({ length: N }, (_, i) => ({ id: i + 1, base: base.has(i), head: head.has(i) })),
          base: { right: BASE_RIGHT, asked: N },
          head: { right: BASE_RIGHT, asked: N },
          compare: { worse: 0, better: 0, p: 1 },
          comment: null,
        };
      },
      actions(s) {
        const busy = s.pr.step !== "done";
        return [
          { id: "drop", label: "Open the PR that drops revenue rules", kind: "break", disabled: busy },
          { id: "harmless", label: "Open a harmless PR", kind: "do", disabled: busy },
        ];
      },
      act: { drop: (s) => open(s, "drop"), harmless: (s) => open(s, "harmless") },
      status: () => line,
      readouts: (s) => [
        { label: "before the change", value: `${s.base.right} of ${s.base.asked || N} right` },
        { label: "after the change", value: `${s.head.right} of ${s.head.asked || N} right` },
        { label: "unit tests", value: s.pr.unitTests },
        { label: "gate", value: s.gate },
      ],
    };
  });

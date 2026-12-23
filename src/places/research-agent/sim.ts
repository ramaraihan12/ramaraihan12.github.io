import { makeSim, still, wait, type Span, type Spot } from "../sim-kit";

export type Search = Spot<"desk" | "web" | "notebook"> & { id: number; round: number; text: string; status: "searching" | "read" };
export type Note = { id: number; round: number; source: number };
export type State = {
  t: number;
  question: string;
  step: "planning" | "waiting" | "searching" | "looking for gaps" | "writing" | "done" | "rejected";
  /** p is the line being written. */
  plan: (Span & { id: number; text: string })[];
  approvedAt: number | null;
  /** 0 until the plan is approved. */
  round: number;
  searches: Search[];
  notes: Note[];
  /** What the notes didn't cover after round one. */
  gap: string | null;
  report: (Span & { lines: { id: number; text: string; cites: number[] }[]; sources: { n: number; title: string }[] }) | null;
};

// The first question, its plan and sources 1 and 2 are from an example run in the project.
// The second round is there to show what a gap does.
const TOPICS = [
  {
    question: "What does HTTP status code 418 mean, and which RFC defines it?",
    plan: ["What is the definition and meaning of HTTP status code 418?", "Which RFC specifies HTTP status code 418?"],
    gap: "Is 418 part of the current HTTP standard?",
    lines: [
      { text: "418 means \"I'm a teapot\": the server refuses to brew coffee.", cites: [1, 2] },
      { text: "It comes from RFC 2324, an April Fools' Day RFC from 1998.", cites: [1, 2] },
      { text: "RFC 9110 lists 418 as unused.", cites: [3] },
    ],
    sources: ["Hyper Text Coffee Pot Control Protocol, Wikipedia", "418 I'm a teapot, MDN", "RFC 9110, HTTP Semantics"],
  },
  {
    question: "Which TCP port does PostgreSQL use by default, and how do you change it?",
    plan: ["What is the default TCP port for PostgreSQL?", "How to change the default PostgreSQL port configuration"],
    gap: "Does a new port need a restart?",
    lines: [
      { text: "PostgreSQL listens on port 5432 by default.", cites: [1, 2] },
      { text: "Change the port line in postgresql.conf.", cites: [2] },
      { text: "The new port only works after a restart.", cites: [1, 2] },
    ],
    sources: ["Connections and Authentication, PostgreSQL docs", "How to Change the Default Port in PostgreSQL, GeeksforGeeks"],
  },
];

export const create = (seed = 1) =>
  makeSim<State>(seed, (k) => {
    let line = "";
    let turn = 0;
    const topic = () => TOPICS[turn % TOPICS.length];

    const blank = (): Omit<State, "t" | "question" | "step" | "plan"> => ({
      approvedAt: null, round: 0, searches: [], notes: [], gap: null, report: null,
    });

    function search(s: State, texts: string[]) {
      s.step = "searching";
      s.round++;
      const { round } = s;
      texts.forEach((text, i) => {
        const q: Search = { id: k.id(), round, text, status: "searching", ...still<Search["at"]>("desk") };
        s.searches.push(q);
        k.after(i * 0.3, () => k.go(q, "web", 0.6));
        k.after(1.2 + i * 0.3, () => {
          q.status = "read";
          k.go(q, "notebook", 0.6);
          s.notes.push({ id: k.id(), round, source: Math.min(topic().sources.length, s.notes.length + 1) });
        });
      });
    }

    function approve(s: State) {
      const c = topic();
      s.approvedAt = k.now();
      line = "You approved the plan, so it starts searching the web.";
      search(s, c.plan);
      k.script(
        [2.2, () => {
          s.step = "looking for gaps";
          line = "It reads its notes back and looks for gaps.";
        }],
        [1, () => {
          s.gap = c.gap;
          line = `There's a gap: "${c.gap}" It goes back for another round.`;
          search(s, [c.gap]);
        }],
        [2, () => {
          s.step = "looking for gaps";
          line = "It looks for gaps again. The notes cover the question now.";
        }],
        [0.9, () => {
          s.step = "writing";
          s.report = {
            lines: c.lines.map((l, i) => ({ id: i + 1, ...l })),
            sources: c.sources.map((title, i) => ({ n: i + 1, title })),
            ...wait(),
          };
          k.run(s.report, 1.2);
          line = "It writes the report and numbers the sources.";
        }],
        [1.2, () => {
          s.step = "done";
          line = `The report is done, with ${c.sources.length} numbered sources.`;
        }],
      );
    }

    return {
      start() {
        turn = 0;
        line = "It wrote a plan and stopped. Nothing happens until you approve it.";
        return {
          t: 0,
          question: topic().question,
          step: "waiting",
          plan: topic().plan.map((text, i) => ({ id: i + 1, text, p: 1, since: 0, dur: 0 })),
          ...blank(),
        };
      },
      actions(s) {
        const waiting = s.step === "waiting";
        return [
          { id: "approve", label: "Approve the plan", kind: "do", disabled: !waiting },
          { id: "reject", label: "Reject the plan", kind: "do", disabled: !waiting },
          { id: "ask", label: "Ask something else", kind: "do", disabled: !waiting && s.step !== "done" && s.step !== "rejected" },
        ];
      },
      act: {
        approve,
        reject(s) {
          s.step = "rejected";
          line = "You rejected the plan, so it stops there. It never searched for anything.";
        },
        ask(s) {
          turn++;
          Object.assign(s, blank());
          s.question = topic().question;
          s.step = "planning";
          s.plan = topic().plan.map((text, i) => ({ id: i + 1, text, ...wait() }));
          line = "It breaks the new question into a short plan.";
          s.plan.forEach((p, i) => k.after(0.3 + i * 0.6, () => k.run(p, 0.6)));
          k.after(1.6, () => {
            s.step = "waiting";
            line = "The plan is ready. It stops here and waits for you.";
          });
        },
      },
      status: () => line,
      readouts: (s) => [
        { label: "plan", value: s.step === "planning" ? "being written" : s.approvedAt !== null ? "approved" : s.step === "rejected" ? "rejected" : "waiting for you" },
        { label: "round", value: s.round ? String(s.round) : "not started" },
        { label: "notes", value: String(s.notes.length) },
        { label: "sources in the report", value: s.report ? String(s.report.sources.length) : "none yet" },
      ],
    };
  });

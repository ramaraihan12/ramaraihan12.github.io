import { makeSim, still, wait, type Span, type Spot } from "../sim-kit";

export type Doc = { id: string; file: string; kind: "pdf" | "docx" | "md"; chunks: number };
export type Hit = Spot<"shelf" | "table" | "answer" | "dropped"> & {
  id: number;
  /** The [n] in the answer. */
  n: number;
  doc: string;
  /** "page 3", or the section in a file that has no pages. */
  place: string;
  score: number;
  /** null until the cutoff has looked at it. */
  kept: boolean | null;
  cited: boolean;
};
export type State = {
  t: number;
  docs: Doc[];
  cutoff: number;
  question: { id: number; kind: Kind; text: string; step: "asked" | "searching" | "cutoff" | "answering" | "answered" | "refused" };
  hits: Hit[];
  /** p is how much of the text is written. */
  answer: Span & { text: string; cites: number[] };
};

type Kind = "leave" | "hotel" | "off-topic";
type Case = { text: string; ask: string; hits: [doc: string, place: string, score: number][]; answer: string; cites: number[]; done: string };

const HANDBOOK = "kabut-labs-employee-handbook.pdf";
const TRAVEL = "kebijakan-perjalanan-dinas.md";
const DOCS: Doc[] = [
  { id: HANDBOOK, file: HANDBOOK, kind: "pdf", chunks: 7 },
  { id: TRAVEL, file: TRAVEL, kind: "md", chunks: 10 },
  { id: "tandon-sense-t2-manual.docx", file: "tandon-sense-t2-manual.docx", kind: "docx", chunks: 11 },
];

// The scores are from real runs in the project's README and screenshot.
const CASES: Record<Kind, Case> = {
  leave: {
    text: "Berapa hari cuti tahunan yang saya dapat?",
    ask: "Someone asks in Indonesian how many days of annual leave they get.",
    hits: [
      [HANDBOOK, "page 3", 0.62],
      [HANDBOOK, "page 4", 0.56],
      [TRAVEL, "first section", 0.51],
      [HANDBOOK, "page 7", 0.51],
      [HANDBOOK, "page 2", 0.5],
    ],
    answer: "Saya mendapatkan 14 hari kerja cuti tahunan per tahun [1].",
    cites: [1],
    done: "The answer is 14 working days, and it points to page 3 of the employee handbook.",
  },
  hotel: {
    text: "What's the hotel limit in Jakarta and the daily allowance for a domestic trip?",
    ask: "Someone asks about hotel limits. The travel policy is in Indonesian.",
    hits: [
      [TRAVEL, "Akomodasi", 0.75],
      [TRAVEL, "Uang harian", 0.62],
    ],
    answer: "Rp 900,000 per night in Jakarta [1] and Rp 350,000 per day [2].",
    cites: [1, 2],
    done: "It answers with both amounts and points to the two sections they came from.",
  },
  "off-topic": {
    text: "Resep nasi goreng kampung yang enak?",
    ask: "Someone asks the office documents for a fried rice recipe.",
    hits: [[HANDBOOK, "closest match", 0.31]],
    answer: "I couldn't find anything about that in your documents, so I'd rather not guess.",
    cites: [],
    done: "Nothing in the documents covers it, so it says so and doesn't guess.",
  },
};

export const create = (seed = 1) =>
  makeSim<State>(seed, (k) => {
    let line = "";

    const makeHits = (kind: Kind): Hit[] =>
      CASES[kind].hits.map(([doc, place, score], i) => ({
        id: k.id(), n: i + 1, doc, place, score, kept: null, cited: false, ...still<Hit["at"]>("shelf"),
      }));

    function ask(s: State, kind: Kind) {
      k.cancel();
      const c = CASES[kind];
      const q: State["question"] = { id: k.id(), kind, text: c.text, step: "asked" };
      const hits = makeHits(kind);
      s.question = q;
      s.hits = hits;
      s.answer = { text: "", cites: [], ...wait() };
      line = c.ask;
      const kept = c.hits.filter(([, , score]) => score >= s.cutoff).length;
      k.script(
        [0.6, () => {
          q.step = "searching";
          line = "It pulls out the closest passages it can find.";
          hits.forEach((h, i) => k.after(i * 0.15, () => k.go(h, "table", 0.5)));
        }],
        [1.3, () => {
          q.step = "cutoff";
          for (const h of hits) {
            h.kept = h.score >= s.cutoff;
            if (!h.kept) k.go(h, "dropped", 0.6);
          }
          line = kept ? "They're close enough to the question to use." : "The best match scores 0.31, under the 0.4 cutoff, so it's dropped.";
        }],
        [0.8, () => {
          q.step = kept ? "answering" : "refused";
          s.answer.text = c.answer;
          s.answer.cites = c.cites;
          k.run(s.answer, 1);
          for (const h of hits) {
            h.cited = c.cites.includes(h.n);
            if (h.cited) k.go(h, "answer", 0.7);
          }
          line = kept ? "It writes the answer from those passages only." : c.done;
        }],
        [1, () => {
          if (kept) q.step = "answered";
          line = c.done;
        }],
      );
    }

    return {
      start() {
        const c = CASES.hotel;
        line = "Three documents are loaded, and the last question is answered with its sources.";
        return {
          t: 0,
          docs: DOCS.map((d) => ({ ...d })),
          cutoff: 0.4,
          question: { id: k.id(), kind: "hotel", text: c.text, step: "answered" },
          hits: makeHits("hotel").map((h) => ({ ...h, ...still<Hit["at"]>("answer"), kept: true, cited: true })),
          answer: { text: c.answer, cites: [...c.cites], p: 1, since: 0, dur: 0 },
        };
      },
      actions: () => [
        { id: "off-topic", label: "Ask for a fried rice recipe", kind: "break" },
        { id: "leave", label: "Ask about annual leave", kind: "do" },
        { id: "hotel", label: "Ask about hotel limits", kind: "do" },
      ],
      act: {
        "off-topic": (s) => ask(s, "off-topic"),
        leave: (s) => ask(s, "leave"),
        hotel: (s) => ask(s, "hotel"),
      },
      status: () => line,
      readouts(s) {
        const best = s.hits.filter((h) => h.at !== "shelf")[0];
        const cited = s.hits.filter((h) => h.cited);
        return [
          { label: "documents", value: String(s.docs.length) },
          { label: "best match", value: best ? `${best.score.toFixed(2)}, cutoff ${s.cutoff}` : "searching" },
          { label: "sources cited", value: s.question.step === "refused" ? "none" : cited.map((h) => h.place).join(", ") || "not yet" },
        ];
      },
    };
  });

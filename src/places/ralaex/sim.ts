import { makeSim, rupiah, still, type Spot } from "../sim-kit";

export type Spend = Spot<"phone" | "book"> & { id: number; what: string; amount: number; who: "me" | "my wife"; counted: boolean };
export type State = {
  t: number;
  /** start is what was spent before the first entry in spends. */
  budget: { name: string; limit: number; start: number; spent: number };
  spends: Spend[];
  warnings: { id: number; at: 80 | 100; since: number }[];
};

const LIMIT = 2_000_000;
const START = 1_440_000;
const THINGS: [string, number][] = [
  ["vegetables", 85_000],
  ["rice, 10 kg", 145_000],
  ["eggs and milk", 95_000],
  ["cooking oil", 110_000],
  ["fruit", 75_000],
  ["chicken", 120_000],
];

export const create = (seed = 1) =>
  makeSim<State>(seed, (k) => {
    let line = "";
    let turn = 0;
    const percent = (s: State) => Math.round((s.budget.spent / s.budget.limit) * 100);

    return {
      start() {
        turn = 0;
        line = `This month's groceries are at ${Math.round((START / LIMIT) * 100)}% of the budget.`;
        return { t: 0, budget: { name: "Groceries", limit: LIMIT, start: START, spent: START }, spends: [], warnings: [] };
      },
      actions: (s) => [
        { id: "month", label: "Start a new month", kind: "fix", disabled: !s.budget.spent || s.spends.some((x) => !x.counted) },
        { id: "spend", label: "Log a spend", kind: "do", disabled: s.budget.spent >= LIMIT * 1.4 || s.spends.filter((x) => !x.counted).length >= 3 },
      ],
      act: {
        spend(s) {
          const [what, amount] = THINGS[turn % THINGS.length];
          const x: Spend = { id: k.id(), what, amount, who: turn++ % 2 ? "my wife" : "me", counted: false, ...still<Spend["at"]>("phone") };
          s.spends.push(x);
          k.go(x, "book", 0.6);
          line = `${x.who === "me" ? "I log" : "My wife logs"} ${what} for ${rupiah(amount)}.`;
          k.after(0.6, () => {
            x.counted = true;
            s.budget.spent += amount;
            const now = percent(s);
            line = `${rupiah(amount)} for ${what}. Groceries are at ${now}% of the budget.`;
            for (const at of [80, 100] as const) {
              if (s.budget.spent * 100 < at * s.budget.limit || s.warnings.some((w) => w.at === at)) continue;
              s.warnings.push({ id: k.id(), at, since: k.now() });
              line = at === 80 ? `Groceries passed 80% of the budget, so there's a warning. It's at ${now}% now.` : `Groceries went over the budget, so there's a second warning. It's at ${now}% now.`;
            }
          });
        },
        month(s) {
          s.budget.start = s.budget.spent = 0;
          s.spends = [];
          s.warnings = [];
          line = "A new month, and the grocery budget starts from zero.";
        },
      },
      status: () => line,
      readouts: (s) => [
        { label: "groceries", value: `${percent(s)}% of the budget` },
        { label: "spent", value: rupiah(s.budget.spent) },
        { label: "warnings", value: s.warnings.map((w) => `${w.at}%`).join(", ") || "none" },
      ],
    };
  });

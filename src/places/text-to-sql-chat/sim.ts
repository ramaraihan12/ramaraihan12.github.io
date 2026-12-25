import { makeSim, still, wait, type Span, type Spot } from "../sim-kit";

export type Row = Span & { id: number; city: string; idr: number };
export type Ask = {
  id: number;
  kind: "revenue" | "delete";
  text: string;
  step: "asked" | "writing" | "checking" | "running" | "answering" | "done" | "stopped";
  sql: Span & { text: string };
  /** The query as a slip of paper on its way to the database. */
  slip: Spot<"counter" | "writer" | "guardrails" | "database">;
  verdict: "pass" | "blocked" | null;
  reason: string | null;
  answer: string | null;
};
export type State = {
  t: number;
  ask: Ask;
  /** Each row's p is its bar growing in the chart. */
  rows: Row[];
  chart: boolean;
  /** The made-up shop's orders. It can only be read. */
  database: { orders: number; reading: boolean };
};

// September 2026 in the project's seed data. The top three are in its screenshot too.
const REVENUE: [string, number][] = [
  ["Jakarta", 4_446_000],
  ["Bandung", 2_048_000],
  ["Surabaya", 1_802_000],
  ["Denpasar", 1_124_000],
  ["Semarang", 1_074_000],
  ["Yogyakarta", 1_045_000],
  ["Makassar", 848_000],
  ["Medan", 774_000],
  ["Malang", 728_000],
  ["Salatiga", 703_000],
];
const ASKS = {
  revenue: {
    text: "Revenue per city in September 2026",
    sql: `SELECT s.city, SUM(oi.quantity * oi.unit_price_idr) AS total_revenue_idr
FROM order_items AS oi
JOIN orders AS o ON oi.order_id = o.id
JOIN stores AS s ON o.store_id = s.id
WHERE o.status = 'completed'
  AND o.ordered_at >= '2026-09-01' AND o.ordered_at < '2026-10-01'
GROUP BY s.city
ORDER BY total_revenue_idr DESC
LIMIT 200`,
  },
  delete: { text: "Delete all the sales", sql: "DELETE FROM orders" },
};
const ANSWER =
  "In September 2026, Jakarta generated the highest revenue at Rp 4,446,000, followed by Bandung at Rp 2,048,000 and Surabaya at Rp 1,802,000.";

export const create = (seed = 1) =>
  makeSim<State>(seed, (k) => {
    let line = "";

    const makeRows = (): Row[] => REVENUE.map(([city, idr], i) => ({ id: i + 1, city, idr, ...wait() }));

    function ask(s: State, kind: Ask["kind"]) {
      k.cancel();
      const a: Ask = {
        id: k.id(),
        kind,
        text: ASKS[kind].text,
        step: "asked",
        sql: { text: ASKS[kind].sql, ...wait() },
        slip: still("counter"),
        verdict: null,
        reason: null,
        answer: null,
      };
      s.ask = a;
      s.rows = [];
      s.chart = false;
      s.database.reading = false;
      line = kind === "delete" ? "Someone asks it to delete all the sales." : "Someone asks for the revenue per city in September 2026.";
      k.go(a.slip, "writer", 0.5);
      k.after(0.6, () => {
        a.step = "writing";
        k.run(a.sql, 0.9);
        line = "The model writes the SQL.";
      });
      k.after(1.6, () => {
        a.step = "checking";
        k.go(a.slip, "guardrails", 0.5);
        line = "The guardrails read the SQL before anything runs.";
      });
      if (kind === "delete") {
        k.after(2.5, () => {
          a.step = "stopped";
          a.verdict = "blocked";
          a.reason = "Only SELECT queries are allowed (got DELETE).";
          line = "Stopped. Only SELECT is allowed, so the DELETE never ran and every order is still there.";
        });
        return;
      }
      k.script(
        [2.5, () => {
          a.verdict = "pass";
          a.step = "running";
          s.database.reading = true;
          k.go(a.slip, "database", 0.5);
          line = "It only reads, so it runs as a user that can't change anything.";
        }],
        [0.9, () => {
          s.database.reading = false;
          s.rows = makeRows();
          s.chart = true;
          s.rows.forEach((r, i) => k.after(i * 0.08, () => k.run(r, 0.6)));
          a.step = "answering";
          k.go(a.slip, "counter", 0.6);
          line = "Ten rows come back and become a chart.";
        }],
        [1.4, () => {
          a.step = "done";
          a.answer = ANSWER;
          line = "Jakarta had the highest revenue, Rp 4,446,000. You get the SQL, the rows and the chart.";
        }],
      );
    }

    return {
      start() {
        const done = { p: 1, since: 0, dur: 0 };
        line = "The last question was about revenue per city, and the chart is still up.";
        return {
          t: 0,
          ask: {
            id: k.id(), kind: "revenue", text: ASKS.revenue.text, step: "done",
            sql: { text: ASKS.revenue.sql, ...done },
            slip: still("counter"), verdict: "pass", reason: null, answer: ANSWER,
          },
          rows: makeRows().map((r) => ({ ...r, ...done })),
          chart: true,
          database: { orders: 3748, reading: false },
        };
      },
      actions: () => [
        { id: "delete", label: "Ask it to delete the sales", kind: "break" },
        { id: "revenue", label: "Ask for revenue per city", kind: "do" },
      ],
      act: { delete: (s) => ask(s, "delete"), revenue: (s) => ask(s, "revenue") },
      status: () => line,
      readouts: (s) => [
        { label: "guardrails", value: s.ask.verdict === null ? "not checked yet" : s.ask.verdict === "pass" ? "passed" : "blocked" },
        { label: "rows returned", value: String(s.rows.length) },
        { label: "orders in the database", value: s.database.orders.toLocaleString("en-US") },
      ],
    };
  });

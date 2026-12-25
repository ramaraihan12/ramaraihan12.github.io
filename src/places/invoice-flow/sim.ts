import { drop, makeSim, plural, rest, rupiah, still, type Span, type Spot } from "../sim-kit";

export type Line = { id: number; text: string; qty: number; unit: number; amount: number };
export type Flag = { line: number; expected: number; got: number };
export type Invoice = Spot<"tray" | "reader" | "checker" | "desk" | "outbox" | "accounting"> & {
  id: number;
  number: string;
  supplier: string;
  lines: Line[];
  subtotal: number;
  /** 11% of the subtotal. */
  ppn: number;
  total: number;
  status: "arriving" | "reading" | "checking" | "review" | "signing" | "sent";
  /** How much of the page has been read. */
  read: Span;
  /** Lines where quantity times price isn't the amount. */
  flags: Flag[];
  checkedAt: number | null;
  /** When someone put the flagged line right. */
  correctedAt: number | null;
  approvedAt: number | null;
  /** When the signed webhook went out. Never before approvedAt. */
  exportedAt: number | null;
};
export type State = { t: number; invoices: Invoice[]; sent: number };

type Row = [text: string, qty: number, unit: number, amount?: number];
// Both are the sample invoices in the project. The second one has 4,530,000 where 4,350,000 should be.
const RIGHT: Row[] = [
  ["Kardus single wall 40x30x30 cm", 800, 4_650],
  ["Lakban coklat 48 mm x 100 yard", 60, 14_500],
  ["Bubble wrap 125 cm x 50 m", 6, 187_000],
  ["Stretch film 50 cm x 300 m", 12, 96_000],
];
const WRONG: Row[] = [
  ["Service berkala chiller 2 PK", 2, 650_000],
  ["Freon R404A 10.9 kg", 3, 1_450_000, 4_530_000],
  ["Kapasitor 45 uF", 4, 85_000],
  ["Biaya transport teknisi", 1, 250_000],
];

function addUp(i: Invoice) {
  i.subtotal = i.lines.reduce((sum, l) => sum + l.amount, 0);
  i.ppn = Math.round(i.subtotal * 0.11);
  i.total = i.subtotal + i.ppn;
}

export const create = (seed = 1) =>
  makeSim<State>(seed, (k) => {
    let line = "";

    function make(wrong: boolean, at: Invoice["at"]): Invoice {
      const id = k.id();
      const i: Invoice = {
        id,
        // The app flags a number it has seen before, so each one gets its own.
        number: wrong ? `MTM-2610-${String(87 + id).padStart(4, "0")}` : `SKA/INV/2026/10/${String(146 + id).padStart(4, "0")}`,
        supplier: wrong ? "CV Mitra Teknik Mandiri" : "PT Sinar Kemas Abadi",
        lines: (wrong ? WRONG : RIGHT).map(([text, qty, unit, amount], n) => ({ id: n + 1, text, qty, unit, amount: amount ?? qty * unit })),
        subtotal: 0,
        ppn: 0,
        total: 0,
        status: "arriving",
        read: { p: 0, since: 0, dur: 0 },
        flags: [],
        checkedAt: null,
        correctedAt: null,
        approvedAt: null,
        exportedAt: null,
        ...still<Invoice["at"]>(at),
      };
      addUp(i);
      return i;
    }

    const flagged = (s: State) => s.invoices.find((i) => i.status === "review" && i.flags.length > 0);
    const ready = (s: State) => s.invoices.find((i) => i.status === "review" && !i.flags.length);
    const full = (s: State) => s.invoices.filter((i) => i.approvedAt === null).length >= 4;

    function handIn(s: State, wrong: boolean) {
      const i = make(wrong, "tray");
      s.invoices.push(i);
      k.go(i, "reader", 0.5);
      line = `An invoice from ${i.supplier} comes in.`;
      k.script(
        [0.5, () => {
          i.status = "reading";
          k.run(i.read, 1);
          line = "The model reads the page and fills in the fields.";
        }],
        [1.1, () => {
          i.status = "checking";
          k.go(i, "checker", 0.4);
          line = "Plain code checks the math, line by line.";
        }],
        [1, () => {
          i.checkedAt = k.now();
          i.flags = i.lines
            .filter((l) => l.qty * l.unit !== l.amount)
            .map((l) => ({ line: l.id, expected: l.qty * l.unit, got: l.amount }));
          i.status = "review";
          k.go(i, "desk", 0.6);
          const bad = i.flags[0];
          const l = i.lines.find((x) => x.id === bad?.line);
          line = l
            ? `Line ${l.id} is flagged: ${l.qty} x ${rupiah(l.unit)} is ${rupiah(bad.expected)}, but the invoice says ${rupiah(bad.got)}.`
            : "The math is right. It still waits for a person to approve it.";
        }],
      );
    }

    return {
      start() {
        const i = make(false, "accounting");
        Object.assign(i, { status: "sent", checkedAt: -3, approvedAt: -2, exportedAt: -1, read: rest() });
        line = "The last invoice was approved and sent to accounting. The desk is clear.";
        const s: State = { t: 0, invoices: [i], sent: 1 };
        k.idle(3, () => drop(s.invoices, i));
        return s;
      },
      actions(s) {
        const next = ready(s);
        return [
          { id: "wrong", label: "Hand in an invoice with wrong math", kind: "break", disabled: full(s) },
          { id: "correct", label: "Correct the flagged line", kind: "fix", disabled: !flagged(s) },
          { id: "right", label: "Hand in a correct invoice", kind: "do", disabled: full(s) },
          { id: "approve", label: next ? `Approve ${next.number}` : "Approve it", kind: "do", disabled: !next },
        ];
      },
      act: {
        wrong: (s) => handIn(s, true),
        right: (s) => handIn(s, false),
        correct(s) {
          const i = flagged(s);
          if (!i) return;
          for (const l of i.lines) l.amount = l.qty * l.unit;
          i.flags = [];
          i.correctedAt = k.now();
          addUp(i);
          line = `The line is corrected and the total is now ${rupiah(i.total)}. It can be approved.`;
        },
        approve(s) {
          const i = ready(s);
          if (!i) return;
          i.status = "signing";
          i.approvedAt = k.now();
          k.go(i, "outbox", 0.6);
          line = "Approved. The export gets its signature.";
          k.script(
            [0.9, () => {
              i.exportedAt = k.now();
              k.go(i, "accounting", 0.8);
              line = "The signed webhook is on its way to accounting.";
            }],
            [0.8, () => {
              i.status = "sent";
              s.sent++;
              line = `${i.number} reached accounting, signed and approved by a person.`;
            }],
            [1.6, () => drop(s.invoices, i)],
          );
        },
      },
      status: () => line,
      readouts(s) {
        const review = s.invoices.filter((i) => i.status === "review").length;
        return [
          { label: "waiting for a person", value: String(review) },
          { label: "flagged", value: plural(s.invoices.reduce((n, i) => n + i.flags.length, 0), "line") },
          { label: "exported", value: String(s.sent) },
        ];
      },
    };
  });

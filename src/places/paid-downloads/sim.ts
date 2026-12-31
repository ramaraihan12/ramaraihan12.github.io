import { makeSim, rest, still, type Span, type Spot } from "../sim-kit";

export type Currency = "USD" | "EUR" | "JPY";
export type State = {
  t: number;
  currency: Currency;
  /** The one picked on the line, an index into PAPERS. */
  paper: number;
  /** The price board, and what it said before. flip is the change from one to the other. */
  price: string;
  was: string;
  flip: Span;
  order: { id: number; paper: number; price: string; paid: boolean } | null;
  /** The signed webhook, only while it's on its way. */
  event: Spot<"provider" | "stall"> | null;
  /** The copy that was bought. The original stays on the line. */
  copy: (Spot<"line" | "mat" | "slot" | "out"> & { id: number; paper: number }) | null;
  /** left is whole seconds, 60 to 0. */
  link: { left: number; open: boolean } | null;
};

/** On the line from left to right. Every price is set by hand, none is converted. */
export const PAPERS: { name: string; prices: Record<Currency, string> }[] = [
  { name: "Isometric grid", prices: { USD: "$4.00", EUR: "€3.80", JPY: "¥600" } },
  { name: "Hexagon grid", prices: { USD: "$4.00", EUR: "€3.80", JPY: "¥600" } },
  { name: "Millimetre paper", prices: { USD: "$3.00", EUR: "€2.80", JPY: "¥450" } },
  { name: "Log-log graph", prices: { USD: "$5.00", EUR: "€4.70", JPY: "¥750" } },
  { name: "Music staff", prices: { USD: "$3.00", EUR: "€2.80", JPY: "¥450" } },
  { name: "Dot grid", prices: { USD: "$3.00", EUR: "€2.80", JPY: "¥450" } },
];
const WORD: Record<Currency, string> = { USD: "dollars", EUR: "euros", JPY: "yen" };
const NEXT: Record<Currency, Currency> = { USD: "EUR", EUR: "JPY", JPY: "USD" };

export const create = (seed = 1) =>
  makeSim<State>(seed, (k) => {
    let line = "";
    /** The link that "Skip 60 seconds" is running down. */
    let skipped: State["link"] = null;

    /** From the press on buy or renew until the copy lies in the tray. */
    const busy = (s: State) => s.order !== null && !(s.copy?.at === "out" && s.copy.p >= 1);

    function reprice(s: State) {
      const price = PAPERS[s.paper].prices[s.currency];
      if (price === s.price) return;
      // several changes in one moment are one flip of the board
      if (s.flip.p > 0) s.was = s.price;
      s.price = price;
      k.run(s.flip, 0.5);
    }

    /** Does nothing to a link that has been replaced or is already over. */
    function count(s: State, link: State["link"], left: number) {
      if (!link || s.link !== link || !link.open) return;
      link.left = left;
      link.open = left > 0;
      if (!link.open) line = "The 60 seconds are over, so the link stopped working. The order is still paid.";
    }

    function open(s: State) {
      const link: NonNullable<State["link"]> = { left: 60, open: true };
      s.link = link;
      const second = () => {
        count(s, link, link.left - 1);
        if (s.link === link && link.open) k.idle(1, second);
      };
      k.idle(1, second);
    }

    return {
      start() {
        line = "Six papers hang on the line. Pick one and buy it.";
        skipped = null;
        const price = PAPERS[0].prices.USD;
        return { t: 0, currency: "USD", paper: 0, price, was: price, flip: rest(), order: null, event: null, copy: null, link: null };
      },
      // Always four, in this order: the page keeps each button in its place.
      actions: (s) => [
        { id: "buy", label: "Buy this paper", kind: "do", disabled: busy(s) },
        s.link && !s.link.open
          ? { id: "renew", label: "Get a new link", kind: "fix", disabled: busy(s) }
          : { id: "skip", label: "Skip 60 seconds", kind: "break", disabled: !s.link || busy(s) || s.link === skipped },
        { id: "paper", label: "Another paper", kind: "do" },
        { id: "currency", label: `Switch to ${WORD[NEXT[s.currency]]}`, kind: "do" },
      ],
      act: {
        buy(s) {
          const order: NonNullable<State["order"]> = { id: k.id(), paper: s.paper, price: s.price, paid: false };
          s.order = order;
          const copy = (s.copy = { id: k.id(), paper: s.paper, ...still<"line" | "mat" | "slot" | "out">("line") });
          s.link = null;
          k.go(copy, "mat", 0.9);
          line = "The test payment is on its way.";
          k.script(
            [1.5, () => {
              s.event = still<"provider" | "stall">("provider");
              k.go(s.event, "stall", 0.7);
            }],
            [0.7, () => {
              s.event = null;
              order.paid = true;
              line = "A signed webhook arrived, so the order is paid.";
            }],
            [0.4, () => k.go(copy, "slot", 0.5)],
            [0.5, () => {
              open(s);
              k.go(copy, "out", 1.3);
              line = "The file is out. Its link works for 60 seconds.";
            }],
          );
        },
        skip(s) {
          const link = s.link!;
          const from = link.left;
          skipped = link;
          line = "Skipping ahead to the end of the 60 seconds.";
          // Never upward: the ordinary seconds keep counting underneath.
          for (let i = 1; i <= 12; i++) k.after(i * 0.1, () => count(s, link, Math.min(link.left, Math.round(from * (1 - i / 12)))));
        },
        renew(s) {
          s.copy = { id: k.id(), paper: s.order!.paper, ...still<"line" | "mat" | "slot" | "out">("slot") };
          k.go(s.copy, "out", 1.3);
          open(s);
          line = "A paid order can ask for a new link. This one lasts 60 seconds too.";
        },
        paper(s) {
          s.paper = (s.paper + 1) % PAPERS.length;
          reprice(s);
          line = `${PAPERS[s.paper].name} costs ${s.price}.`;
        },
        currency(s) {
          s.currency = NEXT[s.currency];
          reprice(s);
          line = `Prices are in ${WORD[s.currency]} now. Each currency has its own price, so nothing is converted.`;
        },
      },
      status: () => line,
      readouts: (s) => [
        { label: "paper", value: PAPERS[s.paper].name },
        { label: "price", value: s.price },
        { label: "order", value: !s.order ? "none yet" : s.order.paid ? `paid, ${s.order.price}` : "waiting for payment" },
        { label: "link", value: !s.link ? "none yet" : s.link.open ? `${s.link.left} s left` : "expired" },
      ],
    };
  });

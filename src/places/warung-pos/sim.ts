import type { Action, Readout, Sim } from "../types";
/**
 * warung-pos, as a small simulation.
 * A sale is written to the device first. Sync sends what is waiting, the shop inserts each sale id once,
 * and the device forgets a sale only after the shop has answered. Cut the line at any moment, even between
 * "the shop has it" and "the till knows": the retry goes out again and the count doesn't move.
 */
export type Trip = { ids: number[]; t: number; phase: "out" | "back"; again: boolean; fresh: number };
export type WarungState = {
  online: boolean;
  rung: number;
  waiting: number[];
  books: Set<number>;
  trip: Trip | null;
  lastBatch: number[];
  ignored: number;
  note: string;
  pause: number;
};
export const OUT = 1.15,
  BACK = 0.55;
const n = (k: number, one = "sale") => `${k} ${one}${k === 1 ? "" : "s"}`;

export function create(): Sim<WarungState> {
  const fresh = (): WarungState => ({
    online: true,
    rung: 0,
    waiting: [],
    books: new Set(),
    trip: null,
    lastBatch: [],
    ignored: 0,
    pause: 0,
    note: "The till is online. Ring up a sale, or cut the internet first.",
  });
  let s = fresh();
  const subs = new Set<() => void>(),
    tell = (note?: string) => {
      if (note) s.note = note;
      subs.forEach((f) => f());
    };
  const send = (ids: number[], again: boolean) => {
    s.trip = { ids: [...ids], t: 0, phase: "out", again, fresh: 0 };
    tell(
      again
        ? `Sending ${n(ids.length)} a second time, as if the first answer got lost.`
        : `Sending ${n(ids.length)} to the shop's books.`,
    );
  };
  return {
    get state() {
      return s;
    },
    actions(): Action[] {
      return [
        s.online
          ? { id: "cut", label: "Cut the internet", kind: "break" }
          : { id: "plug", label: "Plug it back in", kind: "fix" },
        { id: "sell", label: "Ring up a sale", kind: "do", disabled: s.waiting.length >= 12 },
        {
          id: "resend",
          label: "Send the last batch again",
          kind: "do",
          disabled: !s.online || !!s.trip || !s.lastBatch.length || !!s.waiting.length,
        },
      ];
    },
    act(id) {
      const a = this.actions().find((x) => x.id === id);
      if (!a || a.disabled) return;
      if (id === "cut") {
        s.online = false;
        const had = s.trip;
        s.trip = null;
        tell(
          had?.again
            ? "The line dropped, but the shop had that batch already. Nothing is lost and nothing counts twice."
            : had
            ? `The line dropped mid-sync. ${had.phase === "back" ? "The shop has the batch but the till never heard back, so it" : "The batch"} stays on the device.`
            : "No internet. The till keeps selling and saves each sale on this device.",
        );
      }
      if (id === "plug") {
        s.online = true;
        s.pause = 0.7;
        tell(s.waiting.length ? `Back online with ${n(s.waiting.length)} waiting.` : "Back online. Nothing was waiting.");
      }
      if (id === "sell") {
        s.rung++;
        s.waiting.push(s.rung);
        if (s.online && !s.trip) s.pause = Math.max(s.pause, 0.45);
        tell(
          s.online
            ? `Sale ${s.rung} saved on the device first.`
            : `Sale ${s.rung} saved on the device. ${n(s.waiting.length)} waiting for the internet.`,
        );
      }
      if (id === "resend") send(s.lastBatch, true);
    },
    tick(dt) {
      if (s.pause > 0) {
        s.pause -= dt;
        if (s.pause > 0) return true;
        s.pause = 0;
      }
      if (!s.trip) {
        if (s.online && s.waiting.length) {
          send(s.waiting, false);
          return true;
        }
        return false;
      }
      const t = s.trip;
      t.t += dt;
      if (t.phase === "out" && t.t >= OUT) {
        t.phase = "back";
        t.t = 0;
        for (const id of t.ids)
          if (!s.books.has(id)) {
            s.books.add(id);
            t.fresh++;
          } else s.ignored++;
        const dup = t.ids.length - t.fresh;
        tell(
          dup
            ? `The shop already had ${dup === t.ids.length ? (dup === 1 ? "that sale" : "those sales") : n(dup)}, so ${dup === 1 ? "it is" : "they are"} still counted once.`
            : `${n(t.fresh)} written into the books.`,
        );
      } else if (t.phase === "back" && t.t >= BACK) {
        s.waiting = s.waiting.filter((i) => !t.ids.includes(i));
        s.lastBatch = t.ids;
        s.trip = null;
        tell();
      }
      return true;
    },
    status: () => s.note,
    readouts: (): Readout[] => [
      { label: "rung up", value: String(s.rung) },
      { label: "waiting on this device", value: String(s.waiting.length) },
      { label: "in the shop's books", value: String(s.books.size) },
    ],
    reset() {
      s = fresh();
      tell();
    },
    subscribe(fn) {
      subs.add(fn);
      return () => {
        subs.delete(fn);
      };
    },
  };
}

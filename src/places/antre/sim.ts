import { drop, makeSim, plural, still, wait, type Span, type Spot } from "../sim-kit";

export type Where = "phone" | "door" | "chairs" | "counter-1" | "counter-2" | "away";
export type Person = Spot<Where> & {
  id: number;
  via: "walk-in" | "booking";
  stage: "booking" | "deposit paid" | "waiting" | "called" | "done";
  number: number | null;
  /** As printed, A-012. A booking gets one at check-in. */
  ticket: string | null;
  /** A booking with a paid deposit goes ahead of the walk-ins once it has checked in. */
  priority: boolean;
  /** Which of the 8 chairs, 0 to 7. */
  seat: number | null;
  /** The counter that has this ticket locked while both are calling. */
  lockedBy: 1 | 2 | null;
};
export type Counter = {
  id: 1 | 2;
  serving: number | null;
  ticket: string | null;
  /** True for the moment between pressing "call next" and getting a number. */
  calling: boolean;
};
export type Call = { id: number; ticket: string; counter: 1 | 2; say: string; at: number; voice: Span };
export type State = {
  t: number;
  people: Person[];
  counters: [Counter, Counter];
  tv: {
    /** Newest first, five at most. */
    calls: Call[];
    speaking: Call | null;
    /** On the screen already, still to be read out. */
    queue: Call[];
  };
  /** Every number called so far. */
  called: { ticket: string; counter: 1 | 2 }[];
  nextNumber: number;
};

const SEATS = 8;
const UNITS = ["nol", "satu", "dua", "tiga", "empat", "lima", "enam", "tujuh", "delapan", "sembilan"];

/** 12 is "dua belas", 100 is "seratus". The clinic never gets to a thousand in a day. */
function words(n: number): string {
  if (n < 10) return UNITS[n];
  if (n === 10) return "sepuluh";
  if (n === 11) return "sebelas";
  if (n < 20) return `${UNITS[n - 10]} belas`;
  const [size, one, many] = n < 100 ? [10, "", "puluh"] : [100, "seratus", "ratus"];
  const head = one && n < 200 ? one : `${UNITS[Math.floor(n / size)]} ${many}`;
  return n % size ? `${head} ${words(n % size)}` : head;
}

export const announce = (letter: string, number: number, counter: number) =>
  `Nomor antrean ${letter} ${words(number)}, silakan ke loket ${words(counter)}`;

const label = (n: number) => `A-${String(n).padStart(3, "0")}`;

export const create = (seed = 1) =>
  makeSim<State>(seed, (k) => {
    let line = "";

    const waiting = (s: State) =>
      s.people.filter((p) => p.stage === "waiting").sort((a, b) => Number(b.priority) - Number(a.priority) || a.number! - b.number!);
    /** Chairs taken or about to be. */
    const seated = (s: State) => s.people.filter((p) => p.seat !== null).length;

    function add(s: State, via: Person["via"], at: Where): Person {
      const taken = new Set(s.people.map((p) => p.seat));
      const person: Person = {
        id: k.id(),
        via,
        stage: "booking",
        number: null,
        ticket: null,
        priority: false,
        seat: [...Array(SEATS).keys()].find((n) => !taken.has(n)) ?? null,
        lockedBy: null,
        ...still<Where>(at),
      };
      s.people.push(person);
      return person;
    }

    function ticket(s: State, p: Person) {
      p.number = s.nextNumber++;
      p.ticket = label(p.number);
      p.stage = "waiting";
      p.priority = p.via === "booking";
    }

    function walkIn(s: State) {
      const p = add(s, "walk-in", "door");
      ticket(s, p);
      k.go(p, "chairs", 1.1);
      return p;
    }

    function leave(s: State, id: number) {
      const p = s.people.find((x) => x.id === id);
      if (!p) return;
      p.stage = "done";
      k.go(p, "away", 0.9);
      k.after(0.9, () => drop(s.people, p));
    }

    function speak(s: State) {
      if (s.tv.speaking) return;
      const call = s.tv.queue.shift();
      if (!call) return;
      s.tv.speaking = call;
      k.run(call.voice, 1.7);
      k.after(1.7, () => {
        s.tv.speaking = null;
        speak(s);
      });
    }

    function seat(s: State, counter: Counter, p: Person) {
      const { ticket, number } = p;
      if (ticket === null || number === null) return;
      p.stage = "called";
      p.lockedBy = null;
      p.seat = null;
      counter.serving = p.id;
      counter.ticket = ticket;
      k.go(p, `counter-${counter.id}`, 1.1);
      const call: Call = {
        id: k.id(),
        ticket,
        counter: counter.id,
        say: announce("A", number, counter.id),
        at: k.now(),
        voice: wait(),
      };
      s.called.push({ ticket, counter: counter.id });
      s.tv.calls = [call, ...s.tv.calls].slice(0, 5);
      s.tv.queue.push(call);
      speak(s);
    }

    function callBoth(s: State) {
      // Whichever counter is first locks the next ticket. The other one skips the locked row.
      const turns = k.rand() < 0.5 ? s.counters : ([...s.counters].reverse() as [Counter, Counter]);
      const picks = turns.map((counter) => {
        counter.calling = true;
        const person = waiting(s).find((p) => p.lockedBy === null);
        if (person) person.lockedBy = counter.id;
        return { counter, person };
      });
      line = "Both counters pressed call at the same moment.";
      k.after(0.6, () => {
        for (const { counter, person } of picks) {
          counter.calling = false;
          if (!person) continue;
          if (counter.serving !== null) leave(s, counter.serving);
          seat(s, counter, person);
        }
        const [a, b] = picks;
        line = b.person
          ? `Counter ${a.counter.id} got ${a.person?.ticket} and counter ${b.counter.id} got ${b.person.ticket}. They never get the same number.`
          : `Only one person was waiting, so counter ${a.counter.id} got ${a.person?.ticket} and counter ${b.counter.id} got nobody.`;
      });
    }

    function rhythm(s: State) {
      k.idle(9, () => {
        if (waiting(s).length < 4 && seated(s) < SEATS) walkIn(s);
        rhythm(s);
      });
    }

    return {
      start() {
        const s: State = {
          t: 0,
          people: [],
          counters: [
            { id: 1, serving: null, ticket: null, calling: false },
            { id: 2, serving: null, ticket: null, calling: false },
          ],
          tv: { calls: [], speaking: null, queue: [] },
          called: [],
          nextNumber: 10,
        };
        for (let i = 0; i < 6; i++) {
          const p = add(s, "walk-in", "chairs");
          ticket(s, p);
          const counter = s.counters[i];
          if (!counter) continue;
          Object.assign(p, still<Where>(`counter-${counter.id}`), { stage: "called", seat: null });
          counter.serving = p.id;
          counter.ticket = p.ticket;
          s.called.push({ ticket: p.ticket!, counter: counter.id });
          s.tv.calls.unshift({
            id: k.id(),
            ticket: p.ticket!,
            counter: counter.id,
            say: announce("A", p.number!, counter.id),
            at: 0,
            voice: { p: 1, since: 0, dur: 0 },
          });
        }
        line = "Four people are waiting and both counters are busy.";
        rhythm(s);
        return s;
      },
      actions(s) {
        const full = seated(s) >= SEATS;
        const busy = s.counters.some((c) => c.calling);
        return [
          { id: "both", label: "Both counters call at once", kind: "break", disabled: busy || !waiting(s).length },
          { id: "walk-in", label: "Take a walk-in ticket", kind: "do", disabled: full },
          { id: "book", label: "Book with a deposit", kind: "do", disabled: full },
        ];
      },
      act: {
        both: callBoth,
        "walk-in"(s) {
          const ahead = waiting(s).length;
          const p = walkIn(s);
          line = `Ticket ${p.ticket} is printed, with ${plural(ahead, "person", "people")} ahead.`;
        },
        book(s) {
          const p = add(s, "booking", "phone");
          line = "Someone booked a slot. It's held while they pay the deposit.";
          k.script(
            [0.9, () => {
              p.stage = "deposit paid";
              k.go(p, "door", 0.8);
              line = "The deposit is paid, so they come in and check in.";
            }],
            [0.9, () => {
              ticket(s, p);
              k.go(p, "chairs", 1.1);
              line = `They checked in with ${p.ticket}. A paid booking goes ahead of the walk-ins.`;
            }],
          );
        },
      },
      status: () => line,
      readouts(s) {
        return [
          { label: "waiting", value: String(waiting(s).length) },
          { label: "counter 1", value: s.counters[0].ticket ?? "free" },
          { label: "counter 2", value: s.counters[1].ticket ?? "free" },
          { label: "numbers called twice", value: String(s.called.length - new Set(s.called.map((c) => c.ticket)).size) },
        ];
      },
    };
  });

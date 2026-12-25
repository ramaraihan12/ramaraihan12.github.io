import { makeSim, still, wait, type Span, type Spot } from "../sim-kit";

export type Stage = "database" | "zstd" | "age" | "bucket";
/** A piece of the stream. Nothing touches the disk on the way. */
export type Part = Spot<Stage> & { id: number };
export type Backup = {
  id: number;
  name: string;
  status: "streaming" | "stored";
  parts: Part[];
  /** Uploaded last. Without it the backup doesn't count. */
  manifest: boolean;
  /** One byte flipped in the stored copy. */
  damaged: boolean;
  damagedAt: number | null;
  verified: "never" | "pass" | "fail";
};
export type Table = { name: string; expected: number; restored: number | null };
export type Drill = {
  id: number;
  backup: number;
  damaged: boolean;
  step: "scratch" | "restore" | "row counts" | "checks" | "drop" | "done";
  /** The scratch database, dropped at the end whatever happened. */
  scratch: Spot<"nowhere" | "standing" | "gone">;
  restore: Span;
  tables: Table[];
  checks: { name: string; ok: boolean | null }[];
  result: "pass" | "fail" | null;
};
/** backups holds the last three, newest at the end. */
export type State = { t: number; backups: Backup[]; drill: Drill | null };

// The tables and their sizes are from the run shown in the project's README.
const TABLES: [string, number][] = [
  ["customers", 1_250_000],
  ["order_items", 15_000_906],
  ["orders", 5_000_000],
  ["products", 2_000],
];
const CHECKS = ["every order has a customer", "order totals match their items"];
const PARTS = 6;

export const create = (seed = 1) =>
  makeSim<State>(seed, (k) => {
    let line = "";

    const make = (n: number, at: Stage): Backup => ({
      id: n,
      name: `backup ${n}`,
      status: at === "bucket" ? "stored" : "streaming",
      parts: Array.from({ length: PARTS }, (_, i) => ({ id: i + 1, ...still<Stage>(at) })),
      manifest: at === "bucket",
      damaged: false,
      damagedAt: null,
      verified: "never",
    });
    const newest = (s: State) => s.backups[s.backups.length - 1];
    const busy = (s: State) => newest(s).status === "streaming" || (s.drill !== null && s.drill.step !== "done");

    function backUp(s: State) {
      const b = make(newest(s).id + 1, "database");
      s.backups.push(b);
      if (s.backups.length > 3) s.backups.shift();
      s.drill = null;
      line = "The database streams out, compressed and encrypted on the way.";
      b.parts.forEach((part, i) => {
        const begin = 0.2 + i * 0.35;
        k.after(begin, () => k.go(part, "zstd", 0.5));
        k.after(begin + 0.55, () => k.go(part, "age", 0.5));
        k.after(begin + 1.1, () => k.go(part, "bucket", 0.6));
      });
      k.after(0.2 + (PARTS - 1) * 0.35 + 1.9, () => {
        b.status = "stored";
        b.manifest = true;
        line = "It's stored, and the row counts are saved with it. Nobody has tried to restore it yet.";
      });
    }

    function drill(s: State) {
      const b = newest(s);
      const d: Drill = {
        id: k.id(),
        backup: b.id,
        damaged: b.damaged,
        step: "scratch",
        scratch: still("nowhere"),
        restore: wait(),
        tables: TABLES.map(([name, expected]) => ({ name, expected, restored: null })),
        checks: CHECKS.map((name) => ({ name, ok: null })),
        result: null,
      };
      s.drill = d;
      k.go(d.scratch, "standing", 0.5);
      line = "It makes an empty scratch database next to the real one.";

      const finish = (result: "pass" | "fail") => {
        d.step = "drop";
        d.result = b.verified = result;
        k.go(d.scratch, "gone", 0.6);
        line = result === "pass" ? "Everything matches. The scratch database is dropped." : "The checksum doesn't match, so the restore stops there.";
        k.after(0.9, () => {
          d.step = "done";
          line =
            result === "pass"
              ? "The backup passed. It was restored, counted and checked."
              : "The drill caught the bad copy. The scratch database is dropped, and it's time for a new backup.";
        });
      };

      k.after(0.8, () => {
        d.step = "restore";
        k.run(d.restore, 1.6);
        line = "The stored copy is decrypted, unpacked and restored.";
      });
      if (d.damaged) {
        k.after(2.4, () => finish("fail"));
        return;
      }
      k.after(2.5, () => {
        d.step = "row counts";
        line = "Now it compares every table's row count with the one saved at backup time.";
      });
      d.tables.forEach((table, i) => k.after(2.9 + i * 0.35, () => (table.restored = table.expected)));
      k.after(4.4, () => {
        d.step = "checks";
        line = "The counts match. Two SQL checks look at the data itself.";
      });
      d.checks.forEach((check, i) => k.after(4.8 + i * 0.4, () => (check.ok = true)));
      k.after(5.7, () => finish("pass"));
    }

    return {
      start() {
        line = "The newest backup is in the bucket. It hasn't been restored yet, so nobody knows if it works.";
        return { t: 0, backups: [make(1, "bucket")], drill: null };
      },
      actions: (s) => [
        { id: "damage", label: "Damage the stored copy", kind: "break", disabled: busy(s) || newest(s).damaged },
        { id: "drill", label: "Run the restore drill", kind: "do", disabled: busy(s) },
        { id: "backup", label: "Make a new backup", kind: "do", disabled: busy(s) },
      ],
      act: {
        damage(s) {
          const b = newest(s);
          b.damaged = true;
          b.damagedAt = k.now();
          b.verified = "never";
          s.drill = null;
          line = "One byte in the stored copy is flipped. It still sits in the bucket like any other backup.";
        },
        drill,
        backup: backUp,
      },
      status: () => line,
      readouts(s) {
        const d = s.drill;
        const match = d?.tables.filter((t) => t.restored === t.expected).length ?? 0;
        const counted = d?.tables.some((t) => t.restored !== null);
        const verified = newest(s).verified;
        return [
          { label: "newest", value: newest(s).name },
          { label: "restore drill", value: d && !d.result ? "running" : verified === "never" ? "not run" : verified === "pass" ? "passed" : "failed" },
          { label: "tables that match", value: counted ? `${match} of ${TABLES.length}` : "not counted" },
        ];
      },
    };
  });

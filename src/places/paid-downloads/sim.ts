import { makeSim } from "../sim-kit";

export type State = { t: number };

export const create = (seed = 1) =>
  makeSim<State>(seed, () => ({
    start: () => ({ t: 0 }),
    actions: () => [{ id: "buy", label: "Buy a paper", kind: "do" }],
    act: { buy() {} },
    status: () => "The stall is open.",
    readouts: () => [],
  }));

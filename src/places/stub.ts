import type { Sim } from "./types";

/**
 * Stands in for a place whose own sim hasn't arrived. It sends one thing down the project's flow and
 * can be stopped halfway, nothing more.
 */
export function createStub(steps: readonly string[]): Sim<{ at: number; stuck: boolean; done: number }> {
  let state = { at: -1, stuck: false, done: 0 };
  let clock = 0;
  const fns = new Set<() => void>();
  const tell = () => fns.forEach((fn) => fn());
  const moving = () => state.at >= 0 && !state.stuck;
  return {
    get state() {
      return state;
    },
    actions: () => [
      { id: "stop", label: state.stuck ? "Let it go on" : "Stop it halfway", kind: state.stuck ? "fix" : "break", pressed: state.stuck },
      { id: "send", label: "Send one through", kind: "do", disabled: state.at >= 0 },
    ],
    act(id) {
      if (id === "stop") state = { ...state, stuck: !state.stuck };
      else if (id === "send" && state.at < 0) state = { ...state, at: 0 };
      else return;
      clock = 0;
      tell();
    },
    tick(dt) {
      if (!moving()) return false;
      clock += dt;
      if (clock >= 0.9) {
        clock = 0;
        const last = state.at >= steps.length - 1;
        state = { ...state, at: last ? -1 : state.at + 1, done: state.done + (last ? 1 : 0) };
        tell();
      }
      return moving();
    },
    status: () => (state.at < 0 ? "Nothing on its way right now." : `${state.stuck ? "Stopped" : "Now"} at “${steps[state.at]}”.`),
    readouts: () => [
      { label: "went through", value: String(state.done) },
      { label: "step", value: state.at < 0 ? "none" : `${state.at + 1} of ${steps.length}` },
    ],
    reset() {
      state = { at: -1, stuck: false, done: 0 };
      clock = 0;
      tell();
    },
    subscribe(fn) {
      fns.add(fn);
      return () => void fns.delete(fn);
    },
  };
}

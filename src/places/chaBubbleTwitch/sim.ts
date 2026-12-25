import { drop, makeSim, still, type Spot } from "../sim-kit";

export type Bubble = Spot<"chat" | "screen" | "gone"> & {
  id: number;
  user: string;
  text: string;
  /** The name of a Twitch emote to draw after the text. */
  emote: string | null;
};
/** Oldest first. Five fit on the screen. */
export type State = { t: number; bubbles: Bubble[]; shown: number };

const USERS = ["mangga_muda", "senja_sore", "kopisusu", "budi_stream", "tehmanis"];
const TEXTS = ["good evening", "first time here", "nice save", "one more round", "what's this song", "the rain sounds nice"];
const EMOTES = ["HeyGuys", "SeemsGood", "LUL"];

export const create = (seed = 1) =>
  makeSim<State>(seed, (k) => {
    let line = "";
    let turn = 0;

    function chat(s: State, emote: boolean) {
      const b: Bubble = {
        id: k.id(),
        user: USERS[turn % USERS.length],
        text: TEXTS[turn % TEXTS.length],
        emote: emote ? EMOTES[turn % EMOTES.length] : null,
        ...still<Bubble["at"]>("chat"),
      };
      turn++;
      s.shown++;
      s.bubbles.push(b);
      k.go(b, "screen", 0.6);
      const oldest = s.bubbles.filter((x) => x.at === "screen");
      if (oldest.length > 5) {
        k.go(oldest[0], "gone", 0.5);
        k.after(0.5, () => drop(s.bubbles, oldest[0]));
      }
      return b;
    }

    function rhythm(s: State) {
      k.idle(6, () => {
        chat(s, k.rand() < 0.3);
        rhythm(s);
      });
    }

    return {
      start() {
        turn = 0;
        line = "Chat shows up on the stream as wooden bubbles. It reads along without a login.";
        const s: State = { t: 0, bubbles: [], shown: 0 };
        chat(s, false);
        chat(s, true);
        rhythm(s);
        return s;
      },
      actions: () => [
        { id: "say", label: "Send a chat message", kind: "do" },
        { id: "emote", label: "Send one with an emote", kind: "do" },
      ],
      act: {
        say(s) {
          line = `A message from ${chat(s, false).user} becomes a wooden bubble.`;
        },
        emote(s) {
          const b = chat(s, true);
          line = `A message from ${b.user} becomes a wooden bubble, with the ${b.emote} emote.`;
        },
      },
      status: () => line,
      readouts: (s) => [
        { label: "messages shown", value: String(s.shown) },
        { label: "login or token", value: "none needed" },
      ],
    };
  });

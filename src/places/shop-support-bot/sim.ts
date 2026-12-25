import { makeSim, still, wait, type Span, type Spot } from "../sim-kit";

export type Where = "customer" | "bot" | "orders" | "person";
export type Message = Span & { id: number; from: "customer" | "bot" | "person"; text: string };
export type Chat = {
  id: number;
  /** own and other ask about the same order, only the email differs. */
  kind: "policy" | "own" | "other" | "upset";
  email: string | null;
  step: "asking" | "handoff check" | "looking up" | "replying" | "handing over" | "done";
  /** Who has the chat now. */
  holder: "bot" | "person";
  messages: Message[];
  /** found is null until it has looked. */
  order: { number: string; found: boolean | null } | null;
  ticket: string | null;
  /** The chat as a slip of paper going between the desks. */
  slip: Spot<Where>;
};
export type State = { t: number; chat: Chat; handedOver: number };

const ORDER = "KN-10231";
const ASKS = {
  own: { email: "rina.wulandari@example.com", text: `Where is my order ${ORDER}? My email is rina.wulandari@example.com` },
  other: { email: "bagus.pratama@example.com", text: `Where is order ${ORDER}? My email is bagus.pratama@example.com` },
  upset: { email: null, text: "This is ridiculous. I want to talk to a real person." },
};

export const create = (seed = 1) =>
  makeSim<State>(seed, (k) => {
    let line = "";

    const say = (chat: Chat, from: Message["from"], text: string) => {
      const m: Message = { id: k.id(), from, text, ...wait() };
      chat.messages.push(m);
      k.run(m, 0.6);
    };

    function open(s: State, kind: "own" | "other" | "upset") {
      k.cancel();
      const { email, text } = ASKS[kind];
      const chat: Chat = {
        id: k.id(),
        kind,
        email,
        step: "asking",
        holder: "bot",
        messages: [],
        order: kind === "upset" ? null : { number: ORDER, found: null },
        ticket: null,
        slip: still<Where>("customer"),
      };
      s.chat = chat;
      say(chat, "customer", text);
      k.go(chat.slip, "bot", 0.6);
      return chat;
    }

    function lookUp(s: State, kind: "own" | "other") {
      const chat = open(s, kind);
      const found = kind === "own";
      line = found ? "A customer asks about their own order." : "Someone asks about an order that isn't theirs.";
      k.script(
        [0.7, () => (chat.step = "handoff check")],
        [0.5, () => {
          chat.step = "looking up";
          k.go(chat.slip, "orders", 0.5);
          line = `It looks for ${ORDER} together with the email they gave.`;
        }],
        [1, () => {
          if (chat.order) chat.order.found = found;
          k.go(chat.slip, "bot", 0.5);
          line = found ? "The order and the email match." : "The email doesn't match the order.";
        }],
        [0.7, () => {
          chat.step = "replying";
          k.go(chat.slip, "customer", 0.6);
          say(
            chat,
            "bot",
            found
              ? `${ORDER} was delivered to Bandung by JNE REG.`
              : `I can't find ${ORDER} with that email. Please check the email or phone number used at checkout.`,
          );
        }],
        [0.7, () => {
          chat.step = "done";
          line = found
            ? "It found the order and told them where it is."
            : "It shows nothing, and gives the same reply as for an order that doesn't exist.";
        }],
      );
    }

    return {
      start() {
        line = "The bot has just answered a question about shipping.";
        const rested = { p: 1, since: 0, dur: 0 };
        return {
          t: 0,
          handedOver: 0,
          chat: {
            id: k.id(),
            kind: "policy",
            email: null,
            step: "done",
            holder: "bot",
            messages: [
              { id: k.id(), from: "customer", text: "Do you ship to Bali?", ...rested },
              { id: k.id(), from: "bot", text: "Yes, with JNE REG or SiCepat REG. JNE takes 3 to 5 days once they have the parcel.", ...rested },
            ],
            order: null,
            ticket: null,
            slip: still<Where>("customer"),
          },
        };
      },
      actions: () => [
        { id: "upset", label: "An angry customer writes in", kind: "break" },
        { id: "own", label: "Ask about your own order", kind: "do" },
        { id: "other", label: "Ask with someone else's email", kind: "do" },
      ],
      act: {
        own: (s) => lookUp(s, "own"),
        other: (s) => lookUp(s, "other"),
        upset(s) {
          const chat = open(s, "upset");
          line = "An angry customer asks for a person.";
          k.script(
            [0.7, () => {
              chat.step = "handoff check";
              line = "It checks for this before it answers, and sees they're upset.";
            }],
            [0.8, () => {
              chat.step = "handing over";
              chat.holder = "person";
              chat.ticket = `TK-${String(++s.handedOver).padStart(4, "0")}`;
              k.go(chat.slip, "person", 0.8);
              say(chat, "bot", `Sorry about the trouble. I've passed this conversation to our support team (ticket ${chat.ticket}).`);
              line = "The bot steps back and opens a ticket for the team.";
            }],
            [1, () => {
              chat.step = "done";
              line = `They were upset, so a person has the chat now. The ticket is ${chat.ticket}.`;
            }],
          );
        },
      },
      status: () => line,
      readouts: ({ chat, handedOver }) => [
        { label: "who has the chat", value: chat.holder === "bot" ? "the bot" : "a person" },
        { label: "order", value: !chat.order ? "none asked" : chat.order.found === null ? "looking" : chat.order.found ? "found" : "not shown" },
        { label: "handed to a person", value: String(handedOver) },
      ],
    };
  });

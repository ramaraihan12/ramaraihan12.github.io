import { type CSSProperties, Fragment, type ReactNode } from "react";
import { paint, stops, type Paint, wallSide } from "@/places/paint";
import { ems } from "@/lib/lettering";

const light = (hex: string) =>
  [1, 3, 5].reduce((sum, i, k) => sum + parseInt(hex.slice(i, i + 2), 16) * [0.2126, 0.7152, 0.0722][k], 0);

/** One place's paint as custom properties. --away is what the ground is mixed with to stand off the ink. */
export function coat({ ground, ink, accent }: Paint): CSSProperties {
  return { "--ground": ground, "--ink": ink, "--accent": accent, "--away": light(ink) > light(ground) ? "#000" : "#fff" } as CSSProperties;
}

type WallProps = {
  id: string;
  /** Whose paint and side it has. */
  place: string;
  /** Position on the street, when it isn't the place's own. */
  at?: number;
  /** Walls at the same place, one after the other: 0, 1, 2. */
  turn?: number;
  label: string;
  wide?: boolean;
  /** Less to read, so less scrolling to get past. */
  short?: boolean;
  className?: string;
  children: ReactNode;
};

/**
 * A stretch of the page: a tall section with one painted wall in it. The section is what the page
 * scrolls through, and the wall stays in place while it does (see src/lib/street.ts and wall.css).
 */
export function Wall({ id, place, at, turn = 0, label, wide, short, className, children }: WallProps) {
  const n = stops.indexOf(place as (typeof stops)[number]);
  return (
    <section
      id={id}
      className={className ? `leg ${className}` : "leg"}
      data-leg={at ?? n}
      data-side={wallSide(place)}
      data-wide={wide || undefined}
      data-short={short || undefined}
      aria-labelledby={label}
      style={{ ...coat(paint[place]), "--n": Math.round((at ?? n) * 2) + turn } as CSSProperties}
    >
      <div className="run">
        <div className="wall">
          {/* The end of the wall, a hand thick, and the shadow it throws on the street. */}
          <i className="wall-end" aria-hidden="true" />
          <div className="wall-in">{children}</div>
        </div>
      </div>
    </section>
  );
}

type SignProps = {
  id: string;
  lines: readonly string[];
  /** The lines are words of a phrase, not pieces of one name. */
  words?: boolean;
  as?: "h1" | "h2" | "h3" | "p";
  className?: string;
};

/** Big sign-painted words. Each line is set to the width of the wall it's on. */
export function Sign({ id, lines, words, as: Tag = "h2", className }: SignProps) {
  return (
    <Tag id={id} className={className ? `sign ${className}` : "sign"} data-words={words || undefined} style={{ "--one": ems(lines.join(words ? " " : "")) } as CSSProperties}>
      {lines.map((line, i) => (
        <Fragment key={line}>
          {words && i ? " " : null}
          <span className="sign-line" style={{ "--em": ems(line), "--l": i } as CSSProperties}>
            {line}
          </span>
        </Fragment>
      ))}
    </Tag>
  );
}

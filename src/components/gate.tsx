import { type CSSProperties, Fragment } from "react";
import { barCopy, gateCopy, stopCopy, upstreamCopy, workCopy } from "@/content/copy";
import { site } from "@/content/site";
import { groups } from "@/content/street";
import { paint, stops } from "@/places/paint";
import { ems } from "@/lib/lettering";
import { SalatigaClock } from "./clock";
import { EmailLink } from "./email-link";
import { Wall } from "./wall";

/**
 * The first screen. In the scene the gate spells the name in tubes across the sky. Until there's a
 * picture, the h1 stands there itself, that big, and when the lit one arrives it comes down to its
 * place above the role (gate.css). It only ever moves by transform, so nothing on the page shifts.
 */
export function Gate() {
  return (
    <Wall id="top" place="gate" label="gate-name" className="gate">
      <h1 id="gate-name" className="gate-name">
        {site.name.split(" ").map((word, i) => (
          <Fragment key={word}>
            {i ? " " : null}
            <span>{word}</span>
          </Fragment>
        ))}
      </h1>
      <p className="gate-role" style={{ "--one": ems(gateCopy.role) } as CSSProperties}>
        {gateCopy.role}
      </p>
      <p className="gate-intro">{gateCopy.intro}</p>
      <p className="gate-status">{gateCopy.status}</p>
      <p className="gate-acts">
        <a className="paint-btn" href="#work">
          {gateCopy.work}
        </a>
        <a className="line-btn" href={site.cv}>
          {gateCopy.cv}
        </a>
        <EmailLink className="line-btn" copiedLabel={barCopy.copied}>
          {gateCopy.email}
        </EmailLink>
      </p>
      <p className="gate-clock">
        <SalatigaClock />
      </p>
    </Wall>
  );
}

/** As you walk past them. */
const order = ({ name }: { name: string }) => stops.indexOf(name as (typeof stops)[number]);

function Names({ list }: { list: readonly { name: string }[] }) {
  return (
    <ul className="names">
      {[...list].sort((a, b) => order(a) - order(b)).map(({ name }) => (
        <li key={name}>
          <a href={`#${name}`} style={{ "--dot": paint[name].ground, "--dot-ink": paint[name].ink } as CSSProperties}>
            {name}
          </a>
        </li>
      ))}
    </ul>
  );
}

/** The painted list just inside the gate: what's on the street, before walking it. */
export function Work() {
  return (
    <Wall id="work" place="gate" at={0.4} label="work-title" className="work" short>
      <h2 id="work-title" className="big">
        {workCopy.title}
      </h2>
      <p>{workCopy.lead}</p>
      <Names list={groups.ai} />
      <h3 className="mid">{workCopy.webTitle}</h3>
      <p>{workCopy.webLead}</p>
      <Names list={groups.web} />
      <h3 className="mid">{workCopy.otherTitle}</h3>
      <Names list={groups.other} />
      <p className="work-upstream">
        {upstreamCopy.text}{" "}
        {upstreamCopy.links.map(({ label, href }, i) => (
          <span key={href}>
            {i ? " " : null}
            <a className="line-link" href={href}>
              {label}
            </a>
          </span>
        ))}
      </p>
      <p className="work-walk needs-js">{workCopy.walk}</p>
      <p className="no-js">{stopCopy.noScript.replace("this wall", "each wall")}</p>
    </Wall>
  );
}

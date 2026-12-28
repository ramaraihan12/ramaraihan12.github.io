import type { CSSProperties } from "react";
import { barCopy, gateCopy, stopCopy, upstreamCopy, workCopy } from "@/content/copy";
import { clientPrototype } from "@/content/projects";
import { site } from "@/content/site";
import { groups, projectStops } from "@/content/street";
import { paint, startHere, stops } from "@/places/paint";
import { ems } from "@/lib/lettering";
import { SalatigaClock } from "./clock";
import { EmailLink } from "./email-link";
import { Wall } from "./wall";

/** The first screen. The gate spells the name in tubes across the sky, and the h1 says it again above the role. */
export function Gate() {
  return (
    <Wall id="top" place="gate" label="gate-name" className="gate">
      <h1 id="gate-name" className="gate-name">
        {site.name}
      </h1>
      <p className="gate-role" style={{ "--one": ems(gateCopy.role[0]) } as CSSProperties}>
        {gateCopy.role[0]} <br />
        {gateCopy.role[1]}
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

function Names({ list, className = "" }: { list: readonly { name: string; line?: string }[]; className?: string }) {
  return (
    <ul className={`names ${className}`}>
      {[...list].sort((a, b) => order(a) - order(b)).map(({ name, line }) => (
        <li key={name}>
          <a href={`#${name}`} style={{ "--dot": paint[name].ground, "--dot-ink": paint[name].ink } as CSSProperties}>
            {name}
          </a>
          {line ? <span>{line}</span> : null}
        </li>
      ))}
    </ul>
  );
}

/** The painted list just inside the gate: what's on the street, before walking it. */
export function Work() {
  return (
    <Wall id="work" place="gate" at={0.4} label="work-title" className="work" short>
      <h2 className="mid">{workCopy.firstTitle}</h2>
      <Names className="names-first" list={projectStops.filter(({ name }) => startHere.includes(name))} />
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
      <div className="work-client">
        <h4>{clientPrototype.title}</h4>
        <p>{clientPrototype.summary}</p>
        <p>
          {stopCopy.stack} {clientPrototype.stack.join(", ")}
        </p>
      </div>
      <h3 className="mid">{workCopy.jobTitle}</h3>
      {workCopy.job.map((text) => (
        <p key={text}>{text}</p>
      ))}
      <p>{workCopy.private}</p>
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
      <p className="no-js">{workCopy.noScript}</p>
    </Wall>
  );
}

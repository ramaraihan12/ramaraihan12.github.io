import { stopCopy } from "@/content/copy";
import type { Stop as Project } from "@/content/street";
import { sims } from "@/places";
import { BadDay } from "./bad-day";
import { Sign, Wall } from "./wall";

/** A login never breaks at its hyphen: you couldn't tell whether the hyphen belongs to it. */
const whole = (note: string) => note.split(/(\S*[-@]\S*)/).map((part, i) => (i % 2 ? <span key={i}>{part}</span> : part));

/** One project's wall. */
export async function Stop({ project, short, cut }: { project: Project; short?: boolean; cut: string }) {
  const { name, sign, line, summary, flow, stack, href, demo, demoLabel, demoNote, image } = project;
  const sim = await sims[name]?.();
  const titleId = `${name}-sign`;
  const code = href?.startsWith("https://github.com/");
  return (
    <Wall id={name} place={name} label={titleId} short={short} className={`cut-${cut}`}>
      <header className="stop-head">
        <Sign id={titleId} lines={sign} />
        <p className="stop-line">{line}</p>
      </header>

      {sim ? (
        <BadDay
          place={name}
          note={stopCopy.simNote}
          first={{ actions: sim.actions(), readouts: sim.readouts(), status: sim.status() }}
        />
      ) : null}

      <div className="stop-body">
        <p>{summary}</p>
        <p className="stop-links">
          {demo ? (
            <a className="paint-btn" href={demo}>
              {demoLabel ?? stopCopy.demo}
              <span className="sr-only">{stopCopy.linkFor(name)}</span>
            </a>
          ) : null}
          {code ? (
            <a className="line-link" href={href}>
              {stopCopy.code}
              <span className="sr-only">{stopCopy.linkFor(name)}</span>
            </a>
          ) : null}
        </p>
        {demoNote ? <p className="stop-note">{whole(demoNote)}</p> : null}

        {flow ? (
          <div className="flow">
            <h3>{stopCopy.flow}</h3>
            <ol>
              {flow.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          </div>
        ) : null}

        <div className="stack">
          <h3>{stopCopy.stack}</h3>
          <p>{stack.join(", ")}</p>
        </div>
      </div>

      {image ? (
        // eslint-disable-next-line @next/next/no-img-element -- a static export has no image server
        <img className="stop-shot" src={image.src} alt={image.alt} width={image.width} height={image.height} loading="lazy" decoding="async" />
      ) : null}
    </Wall>
  );
}

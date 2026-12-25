import type { CSSProperties } from "react";
import { aboutCopy, askCopy, contactCopy, playCopy, toolsCopy } from "@/content/copy";
import closer from "@/content/closer.json";
import { answerCopy, housesLine, howCopy } from "@/content/notes-copy";
import retrieval from "@/content/retrieval.json";
import { site } from "@/content/site";
import { stack } from "@/content/stack";
import { answer, sourceLinks } from "@/content/story";
import { AskAgain } from "./ask-again";
import { SalatigaClock, SalatigaNow } from "./clock";
import { Play } from "./closer/play";
import { EmailLink } from "./email-link";
import { Sign, Wall } from "./wall";

/*
  The night-watch post at the top of the street: who I am, then the questions, then how to reach me.
  Three walls at the same spot. Two of them are long, painted in bands, one band per subject.
*/

/** The answer with each [n] as a link to its source. */
function Answer() {
  return answer
    .replace(/ \[/g, "[")
    .split(/(\[\d\])/)
    .map((part, i) => {
      const n = part.match(/^\[(\d)\]$/)?.[1];
      return n ? (
        <sup key={i}>
          <a href={`#source-${n}`} aria-label={answerCopy.citeLabel(Number(n))}>
            {n}
          </a>
        </sup>
      ) : (
        part
      );
    });
}

export function Ronda() {
  const { tokens, queryHead, points, top } = retrieval;
  const peak = Math.max(...queryHead.map(Math.abs));
  return (
    <Wall id="ronda" place="ronda" label="about-title" wide className="ronda">
      <div className="band about">
        <picture className="about-photo">
          <source media="(min-width: 40rem)" srcSet="/images/rama.webp" width={640} height={853} />
          <img src="/images/rama-avatar.webp" alt={aboutCopy.photoAlt} width={256} height={256} loading="lazy" decoding="async" />
        </picture>
        <div>
          <h2 id="about-title" className="big">
            {aboutCopy.title}
          </h2>
          <p className="lede">{aboutCopy.body}</p>
        </div>
      </div>

      <div className="band answer" id="answer">
        <h2 className="big">{answerCopy.title}</h2>
        <p className="answer-text">
          <Answer />
        </p>
        <h3>{answerCopy.sourcesLabel}</h3>
        <ol className="sources">
          {top.map(({ index, score }, i) => {
            const { source, text } = points[index];
            const link = sourceLinks[source];
            return (
              <li key={index} id={`source-${i + 1}`} style={{ "--score": score } as CSSProperties}>
                <span className="source-head">
                  {link ? <a href={link}>{source}</a> : <strong>{source}</strong>}
                  <span>
                    <span className="sr-only">{askCopy.scoreLabel} </span>
                    {score.toFixed(3)}
                  </span>
                </span>
                <span className="source-text">{text}</span>
              </li>
            );
          })}
        </ol>
        <p className="small">{answerCopy.note}</p>
      </div>

      <div className="band how" id="tokens">
        <h2 className="big">{howCopy.title}</h2>
        <div>
          <p>{howCopy.tokens}</p>
          <ol className="tokens" aria-label={howCopy.tokensLabel}>
            {tokens.map((t) => (
              <li key={t.id}>
                <b>{t.text.trim()}</b> <span>{t.id}</span>
              </li>
            ))}
          </ol>
        </div>
        <div id="embed">
          <p>{howCopy.embed}</p>
          <ol className="numbers" aria-label={howCopy.embedLabel}>
            {queryHead.map((v, i) => (
              <li key={i} style={{ "--v": (v / peak).toFixed(3) } as CSSProperties}>
                {v.toFixed(3).replace("-", "−")}
              </li>
            ))}
          </ol>
        </div>
        <p id="retrieve">{howCopy.retrieve}</p>
        <p>
          <a className="line-link" href={`${site.source}/blob/main/scripts/notes.json`}>
            {howCopy.allNotes}
          </a>
        </p>
      </div>
    </Wall>
  );
}

export function Ask() {
  return (
    <Wall id="ask" place="ronda" label="ask-title" wide className="ask">
      <div className="band">
        <Sign id="ask-title" words lines={["Ask me", "something else"]} className="sign-small" />
        <AskAgain questions={closer.questions.map(({ id, text }) => ({ id, text }))} houses={housesLine} />
      </div>
      <div className="band play" id="play">
        <h2 className="big">{playCopy.title}</h2>
        <Play />
      </div>
      <div className="band tools" id="tools">
        <h2 className="big">{toolsCopy.title}</h2>
        <p>{toolsCopy.lead}</p>
        <dl>
          {stack.map((g) => (
            <div key={g.key}>
              <dt>{g.name}</dt>
              <dd>
                <strong>{g.items.join(", ")}</strong>
                <span>{g.note}</span>
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </Wall>
  );
}

export function Contact() {
  return (
    <Wall id="contact" place="ronda" label="contact-title" className="contact">
      <Sign id="contact-title" words lines={[contactCopy.sign]} />
      <p className="lede">{contactCopy.lead}</p>
      <EmailLink className="contact-email" copiedLabel={contactCopy.copied}>
        {site.email}
      </EmailLink>
      <p className="contact-links">
        <a className="line-btn" href={site.cv}>
          {contactCopy.cv}
        </a>
        <a className="line-btn" href={site.github}>
          {contactCopy.github}
        </a>
        <a className="line-btn" href={site.linkedin}>
          {contactCopy.linkedin}
        </a>
      </p>
      <p>{contactCopy.status}</p>
      <p>
        <SalatigaClock />
        <br />
        <SalatigaNow />
      </p>
      <footer className="small">
        {contactCopy.copyright(new Date().getFullYear())}
        <br />
        <a className="line-link" href={site.source}>
          {contactCopy.source}
        </a>
      </footer>
    </Wall>
  );
}

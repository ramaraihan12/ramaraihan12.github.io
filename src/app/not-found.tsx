import type { Metadata } from "next";
import { NotFoundPath } from "@/components/not-found-path";
import { coat } from "@/components/wall";
import { notFoundCopy as C } from "@/content/copy";
import { projectStops } from "@/content/street";
import { paint } from "@/places/paint";

/*
  GitHub Pages serves out/404.html for every address it has no file for. It's a bare wall with an
  enamel house number, and the names of everyone who does live on the street.
*/

export const metadata: Metadata = {
  title: `${C.title} · Rama Raihan`,
  // The home page's canonical and preview don't belong on a page that isn't one.
  alternates: { canonical: null },
};

export default function NotFound() {
  return (
    <main id="main" className="lost" style={coat(paint["pg-backup"])}>
      <p className="lost-plate" aria-hidden="true">
        404
      </p>
      <div className="lost-words">
        <h1 className="big">{C.heading}</h1>
        <p className="lede">
          <NotFoundPath /> {C.after}
        </p>
        <p>
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- a full load, since this file also answers for other sites on the domain */}
          <a className="paint-btn" href="/">
            {C.home}
          </a>
        </p>
        {/* Where the skip link in layout.tsx goes, as on the home page. */}
        <h2 id="work">{C.list}</h2>
        <ul>
          {projectStops.map(({ name }) => (
            <li key={name}>
              <a href={`/#${name}`}>{name}</a>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}

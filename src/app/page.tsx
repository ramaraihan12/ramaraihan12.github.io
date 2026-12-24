import { existsSync } from "node:fs";
import { join } from "node:path";
import { Bar } from "@/components/bar";
import { Gate, Work } from "@/components/gate";
import { GateStill } from "@/components/gate-still";
import { Ask, Contact, Ronda } from "@/components/ronda";
import { Scene } from "@/components/scene";
import { Stop } from "@/components/stop";
import { Walk } from "@/components/walk";
import { projectStops } from "@/content/street";

/** From here on the places are smaller, and so is the walk between them. */
const SMALL_FROM = 10;
/** Three ways of lettering a sign, so no two walls in a row are painted by the same hand. */
const CUTS = ["shade", "band", "plain"] as const;

const stills = ["wide", "tall"].every((s) => existsSync(join(process.cwd(), `public/world/still-${s}.webp`)));
const lines = Object.fromEntries(projectStops.map((s) => [s.name, s.line]));

export default function Home() {
  return (
    <>
      <main id="main">
        <Scene>{stills && <GateStill />}</Scene>
        <Gate />
        <Work />
        {projectStops.map((project, i) => (
          <Stop key={project.name} project={project} short={i >= SMALL_FROM} cut={CUTS[i % CUTS.length]} />
        ))}
        <Ronda />
        <Ask />
        <Contact />
      </main>
      <Bar lines={lines} />
      <Walk />
    </>
  );
}

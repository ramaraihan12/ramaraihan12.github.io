"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
import { stops } from "@/places/paint";
import { loadSim, setHere, setLive, simNow } from "@/lib/live";
import { goToPlace, onWalk, PORTRAIT, REDUCED, sync } from "@/lib/street";
import { loadWorld, type World } from "@/lib/world-api";

type Props = {
  /** What's there until the street is up. */
  children?: ReactNode;
};

/**
 * The street behind the page. A still image first, then the canvas fades in over it once the scene
 * has drawn a good frame. If it never does, or the graphics context dies, the still stays.
 */
export function Scene({ children }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  /** A new canvas for every start: a phone turned on its side needs another framing. */
  const [take, setTake] = useState(0);
  const [state, setState] = useState<"still" | "on" | "lost">("still");

  useEffect(() => {
    const turned = matchMedia(PORTRAIT);
    const calm = matchMedia(REDUCED);
    const again = () => {
      setState((s) => (s === "lost" ? s : "still"));
      setTake((n) => n + 1);
    };
    turned.addEventListener("change", again);
    calm.addEventListener("change", again);
    return () => {
      turned.removeEventListener("change", again);
      calm.removeEventListener("change", again);
    };
  }, []);

  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    let world: World | null = null;
    let gone = false;
    const undo: (() => void)[] = [];

    const lost = () => {
      if (gone) return;
      world?.setAmbient({ sound: false });
      setLive({ world: null });
      setState("lost");
    };
    const steer = () => {
      setLive({ world });
      sync();
    };

    const start = async () => {
      try {
        const create = await loadWorld();
        if (gone) return;
        world = create({
          canvas: el,
          assets: "/world/",
          reduced: matchMedia(REDUCED).matches,
          portrait: matchMedia(PORTRAIT).matches,
          // the scene asks for the places it's about to put up, well before you're there: nothing in them starts while you look
          sim: (place) => {
            const sim = simNow(place);
            if (!sim) void loadSim(place)?.catch(() => {});
            return sim;
          },
        });
        undo.push(
          world.on("ready", () => !gone && setState("on")),
          world.on("lost", lost),
          // the graphics card can take its time to give the picture back: a phone that was put away, say
          world.on("back", steer),
          world.on("pick", (e: { place: string }) => goToPlace(e.place === "gate" ? "top" : e.place)),
        );
        steer();
        const sized = new ResizeObserver(() => world?.resize());
        sized.observe(el);
        undo.push(() => sized.disconnect());
      } catch {
        lost();
      }
    };

    // The words come first. The scene starts once the page has loaded and has a moment to spare.
    const whenIdle = () => {
      if (gone) return;
      if ("requestIdleCallback" in window) requestIdleCallback(() => !gone && void start(), { timeout: 1200 });
      else setTimeout(() => !gone && void start(), 200);
    };
    if (document.readyState === "complete") whenIdle();
    else addEventListener("load", whenIdle, { once: true });

    return () => {
      gone = true;
      removeEventListener("load", whenIdle);
      undo.forEach((fn) => fn());
      setLive({ world: null });
      world?.dispose();
    };
  }, [take]);

  // A place's sim loads as you come near, so its people are already busy when you turn the corner.
  useEffect(
    () =>
      onWalk(({ index }) => {
        setHere(stops[index]);
        for (const i of [index, index + 1, index - 1]) if (stops[i]) void loadSim(stops[i])?.catch(() => {});
      }),
    [],
  );

  useEffect(() => {
    document.documentElement.dataset.world = state;
  }, [state]);

  return (
    <div className="scene-track" aria-hidden="true">
      <div className="scene">
        {children}
        <canvas key={take} ref={canvas} className="scene-canvas" />
      </div>
    </div>
  );
}

"use client";

import { useEffect } from "react";
import { consoleGreeting, consoleHello } from "@/content/copy";
import { site } from "@/content/site";
import { startStreet } from "@/lib/street";

declare global {
  interface Window {
    rama?: { source: string; hello: () => void };
  }
}

/** Starts the walk (src/lib/street.ts) and says hi in the console. Renders nothing. */
export function Walk() {
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.walking = "";
    // The page may have given up on the scripts already (layout.tsx) when they came after all.
    root.classList.add("js");
    return startStreet();
  }, []);

  useEffect(() => {
    if (window.rama) return;
    window.rama = { source: site.source, hello: () => console.log(consoleHello) };
    console.log(consoleGreeting.join("\n"));
  }, []);

  return null;
}

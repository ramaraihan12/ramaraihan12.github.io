"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
import { emailLinkCopy } from "@/content/copy";
import { site } from "@/content/site";

/** Copies without the clipboard API, which browsers only offer on https and localhost. */
function copyByHand(text: string): boolean {
  const box = document.createElement("textarea");
  box.value = text;
  box.readOnly = true;
  // On screen but invisible, and 16px so iOS doesn't zoom in on it.
  box.style.cssText = "position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;font-size:16px";
  const back = document.activeElement as HTMLElement | null;
  (document.querySelector("dialog[open]") ?? document.body).append(box);
  box.select();
  box.setSelectionRange(0, text.length);
  let done = false;
  try {
    done = document.execCommand("copy");
  } catch {
    // Nothing left to try. The mailto still goes through.
  }
  box.remove();
  back?.focus({ preventScroll: true });
  return done;
}

async function copyEmail(): Promise<boolean> {
  try {
    if (navigator.clipboard) {
      await navigator.clipboard.writeText(site.email);
      return true;
    }
  } catch {
    // Blocked. Fall through.
  }
  return copyByHand(site.email);
}

/**
 * A mailto link that also copies the address. On a computer with no mail app set up, mailto does
 * nothing at all, so the copy is what makes the click useful there.
 */
export function EmailLink({ className, children, copiedLabel }: { className?: string; children: ReactNode; copiedLabel: ReactNode }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  return (
    <>
      <a
        href={`mailto:${site.email}`}
        className={className ? `${className} swap` : "swap"}
        data-on={copied || undefined}
        onClick={() =>
          void copyEmail().then((ok) => {
            if (!ok) return;
            setCopied(true);
            window.clearTimeout(timer.current);
            timer.current = window.setTimeout(() => setCopied(false), 2400);
          })
        }
      >
        {/* Both labels share one box, so nothing beside it moves. */}
        <span className="swap-a">{children}</span>
        <span className="swap-b" aria-hidden="true">
          {copiedLabel}
        </span>
      </a>
      <span className="sr-only" role="status">
        {copied ? emailLinkCopy.copiedStatus : ""}
      </span>
    </>
  );
}

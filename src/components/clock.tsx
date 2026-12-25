"use client";

import { clockCopy, contactCopy } from "@/content/copy";
import { site } from "@/content/site";
import { useMinute } from "@/lib/salatiga-time";

const clock = new Intl.DateTimeFormat("en-GB", { timeZone: site.timeZone, hour: "2-digit", minute: "2-digit" });
const hour = new Intl.DateTimeFormat("en-GB", { timeZone: site.timeZone, hour: "2-digit", hourCycle: "h23" });

/** Local time in Salatiga, so someone in another time zone knows if I'm likely awake. */
export function SalatigaClock() {
  const now = useMinute();
  if (!now) return clockCopy.fallback;
  return (
    <>
      {clockCopy.before} <time dateTime={now.toISOString()}>{clock.format(now)}</time> {clockCopy.after}
    </>
  );
}

/** What I'm likely doing at that hour. Empty until the hour is known. */
export function SalatigaNow() {
  const now = useMinute();
  if (!now) return null;
  const h = Number(hour.format(now));
  return contactCopy.sky[h < 5 || h >= 23 ? "night" : h >= 19 ? "evening" : h < 10 ? "morning" : h < 17 ? "day" : "dusk"];
}

"use client";

import { useSyncExternalStore } from "react";
import { notFoundCopy } from "@/content/copy";

const never = () => () => {};

/** The address that led here. One static file answers for all of them, so only the browser knows it. */
export function NotFoundPath() {
  const path = useSyncExternalStore(never, () => location.pathname, () => null);
  return <b>{path ?? notFoundCopy.pathFallback}</b>;
}

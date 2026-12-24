import type { Metadata, Viewport } from "next";
import { Overpass } from "next/font/google";
import type { ReactNode } from "react";
import { layoutCopy } from "@/content/copy";
import { site } from "@/content/site";
import "./globals.css";

// The street's own lettering: the signs in the scene are painted in it too.
const overpass = Overpass({ subsets: ["latin"], variable: "--font-overpass" });

/** The link preview card. scripts/world/card.py takes the picture. */
const card = {
  url: "/og.png",
  width: 1200,
  height: 630,
  type: "image/png",
  alt: `A street gate at dusk in the rain, with "${site.name}" in white tubes above it and shops along the wet road behind. ${site.role}, ${site.location}.`,
};

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: `${site.name} · ${site.role}`,
  description: site.description,
  authors: [{ name: site.name, url: site.github }],
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    url: "/",
    siteName: site.name,
    title: `${site.name} · ${site.role}`,
    description: site.description,
    locale: "en_US",
    images: [card],
  },
  twitter: {
    card: "summary_large_image",
    title: `${site.name} · ${site.role}`,
    description: site.description,
    images: [card],
  },
};

export const viewport: Viewport = {
  themeColor: "#1b2027",
  viewportFit: "cover",
};

/*
  Runs before first paint. "js" switches the walls to their pinned layout and shows the controls. If
  the scripts never arrive (one fails to load, or none has shown a sign of life six seconds after the
  page finished), it comes off again, and the page is a plain document top to bottom.
*/
const firstScript = `(() => {
  const root = document.documentElement;
  root.classList.add("js");
  const plain = () => root.dataset.walking === undefined && root.classList.remove("js");
  addEventListener("error", (e) => {
    if (e.target instanceof HTMLScriptElement && e.target.src.includes("/_next/")) plain();
  }, true);
  addEventListener("load", () => setTimeout(plain, 6000));
})();`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={overpass.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: firstScript }} />
      </head>
      <body>
        <a href="#work" className="skip-link">
          {layoutCopy.skipLink}
        </a>
        {children}
      </body>
    </html>
  );
}

import { ImageResponse } from "next/og";
import { ogCopy } from "@/content/copy";
import { loadFont, ogArtUri, ogImage } from "@/lib/og";
import { paint } from "@/places/paint";

// A route handler instead of opengraph-image.tsx: the static export writes that one out
// without a file extension, and GitHub Pages would then serve it as a download, not a PNG.
export const dynamic = "force-static";

export async function GET() {
  const [black, bold] = await Promise.all([loadFont(900, ogCopy.title.join("")), loadFont(700, ogCopy.kicker + ogCopy.tagline)]);
  const fonts = [
    black && { name: "Overpass", data: black, weight: 900 as const, style: "normal" as const },
    bold && { name: "Overpass", data: bold, weight: 700 as const, style: "normal" as const },
  ].filter((f) => !!f);

  return new ImageResponse(
    (
      <div style={{ position: "relative", width: "100%", height: "100%", display: "flex", background: paint.gate.ground, color: paint.gate.ink, fontFamily: "Overpass" }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- ImageResponse renders plain img, not next/image */}
        <img src={ogArtUri()} alt="" width={ogImage.width} height={ogImage.height} style={{ position: "absolute", top: 0, left: 0 }} />
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: 596, height: "100%", padding: "64px 48px 52px 60px" }}>
          <div style={{ display: "flex", flexDirection: "column", fontWeight: 900, fontSize: 158, lineHeight: 0.88, letterSpacing: "-0.035em", color: paint.gate.accent }}>
            {ogCopy.title.map((word) => (
              <span key={word}>{word}</span>
            ))}
          </div>
          <div style={{ display: "flex", flexDirection: "column", fontWeight: 700, fontSize: 28, lineHeight: 1.35 }}>
            <span>{ogCopy.kicker}</span>
            <span style={{ marginTop: 14, fontSize: 25 }}>{ogCopy.tagline}</span>
          </div>
        </div>
      </div>
    ),
    { width: ogImage.width, height: ogImage.height, fonts: fonts.length ? fonts : undefined },
  );
}

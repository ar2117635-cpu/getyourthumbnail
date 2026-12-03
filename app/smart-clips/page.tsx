import SmartClipsClient from "@/components/SmartClipsClient";
import { buildPageMetadata, buildSoftwareAppJsonLd } from "@/lib/seo";

export const metadata = buildPageMetadata({
  title: "AI Smart Clips Generator",
  description:
    "Detect highlight moments in your videos with AI, edit clip start and end timestamps, and export MP4 clips in your browser.",
  path: "/smart-clips",
  keywords: [
    "AI smart clips",
    "video highlight extractor",
    "short clip generator",
    "AI video clipper",
  ],
});

const smartClipsJsonLd = buildSoftwareAppJsonLd({
  name: "GetYourThumbnail AI Smart Clips",
  description:
    "AI highlight moment detector with editable timestamps and browser-based MP4 clip export.",
  path: "/smart-clips",
});

export default function SmartClipsPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(smartClipsJsonLd) }}
      />
      <SmartClipsClient />
    </>
  );
}

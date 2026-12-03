import TranscriptClient from "@/components/TranscriptClient";
import { buildPageMetadata, buildSoftwareAppJsonLd } from "@/lib/seo";

export const metadata = buildPageMetadata({
  title: "AI Video to Transcript Generator",
  description:
    "Generate searchable AI video transcripts with optional timestamps, generic speaker labels, summary, and TXT, JSON, SRT, and VTT exports.",
  path: "/transcript",
  keywords: [
    "video to transcript",
    "AI video transcription",
    "SRT VTT transcript generator",
    "speech to text video",
  ],
});

const transcriptJsonLd = buildSoftwareAppJsonLd({
  name: "GetYourThumbnail AI Video to Transcript",
  description:
    "AI-generated video transcription with searchable segments, summary, and TXT, JSON, SRT, and VTT exports.",
  path: "/transcript",
});

export default function TranscriptPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(transcriptJsonLd) }}
      />
      <TranscriptClient />
    </>
  );
}

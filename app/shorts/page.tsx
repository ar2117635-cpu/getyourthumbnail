import ShortsClient from "@/components/ShortsClient";
import { buildPageMetadata, buildSoftwareAppJsonLd } from "@/lib/seo";

export const metadata = buildPageMetadata({
  title: "Video to Shorts Maker (9:16 Vertical MP4)",
  description:
    "Trim 1–60 second clips and convert horizontal videos into 9:16 vertical YouTube Shorts and Reels directly in your browser.",
  path: "/shorts",
  keywords: [
    "video to shorts",
    "9:16 video converter",
    "YouTube Shorts maker",
    "vertical video cropper",
  ],
});

const shortsJsonLd = buildSoftwareAppJsonLd({
  name: "GetYourThumbnail Video to Shorts",
  description:
    "Convert landscape videos into 9:16 vertical MP4 shorts using Center Crop or Blurred Background mode in your browser.",
  path: "/shorts",
});

export default function ShortsPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(shortsJsonLd) }}
      />
      <ShortsClient />
    </>
  );
}

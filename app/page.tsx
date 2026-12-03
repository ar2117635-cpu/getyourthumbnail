import HomeStudio from "@/components/HomeStudio";
import { buildPageMetadata, buildSoftwareAppJsonLd } from "@/lib/seo";

export const metadata = buildPageMetadata({
  title: "Free AI Thumbnail Maker | GetYourThumbnail",
  description:
    "Create eye-catching YouTube thumbnails with AI. Sample video frames, generate 4 thumbnail concepts, create custom thumbnails, and generate AI video captions.",
  path: "/",
  keywords: [
    "AI thumbnail maker",
    "YouTube thumbnail maker",
    "free thumbnail generator",
    "AI caption generator",
    "GetYourThumbnail",
  ],
});

const appJsonLd = buildSoftwareAppJsonLd({
  name: "GetYourThumbnail AI Thumbnail & Caption Studio",
  description:
    "AI-powered creator workspace for YouTube thumbnail concept generation, image generation, video captions, 9:16 shorts, and image enhancement.",
  path: "/",
});

export default function HomePage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(appJsonLd) }}
      />
      <HomeStudio />
    </>
  );
}

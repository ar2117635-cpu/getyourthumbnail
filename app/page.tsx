import HomeStudio from "@/components/HomeStudio";
import { HOME_FAQS } from "@/lib/homeFaqs";
import {
  buildFaqJsonLd,
  buildPageMetadata,
  buildSoftwareAppJsonLd,
} from "@/lib/seo";

export const metadata = buildPageMetadata({
  title: "Free AI Thumbnail Generator & YouTube Maker | GetYourThumbnail",
  absoluteTitle: true,
  description:
    "Create scroll-stopping YouTube thumbnails with our free AI thumbnail generator. Sample video frames in your browser, explore 4 AI concepts, customize 16:9 or 9:16 layouts, and download PNGs.",
  path: "/",
  keywords: [
    "free AI thumbnail generator",
    "AI YouTube thumbnail maker",
    "free YouTube thumbnail maker",
    "YouTube thumbnail generator",
    "video to thumbnail generator",
    "gaming thumbnail maker",
    "AI thumbnail generator online",
    "free thumbnail maker online",
    "GetYourThumbnail",
  ],
});

const appJsonLd = buildSoftwareAppJsonLd({
  name: "GetYourThumbnail Free AI Thumbnail Generator",
  description:
    "Free AI thumbnail generator and creator workspace for browser video frame sampling, AI thumbnail concept ideation, image generation, AI captions, 9:16 shorts, smart clips, and image enhancement.",
  path: "/",
});

const faqJsonLd = buildFaqJsonLd(HOME_FAQS);

export default function HomePage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(appJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />
      <HomeStudio />
    </>
  );
}

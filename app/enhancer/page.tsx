import EnhancerClient from "@/components/EnhancerClient";
import { buildPageMetadata, buildSoftwareAppJsonLd } from "@/lib/seo";

export const metadata = buildPageMetadata({
  title: "AI Image Enhancer (2x & 4x Upscaler)",
  description:
    "Enhance and upscale images 2x or 4x directly in your browser with Real-ESRGAN AI, brightness, contrast, and saturation controls.",
  path: "/enhancer",
  keywords: [
    "AI image enhancer",
    "image upscaler",
    "Real-ESRGAN browser",
    "thumbnail enhancer",
  ],
});

const enhancerJsonLd = buildSoftwareAppJsonLd({
  name: "GetYourThumbnail AI Image Enhancer",
  description:
    "Browser-based Real-ESRGAN AI image upscaler (2x & 4x) with brightness, contrast, and saturation adjustments.",
  path: "/enhancer",
});

export default function EnhancerPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(enhancerJsonLd) }}
      />
      <EnhancerClient />
    </>
  );
}

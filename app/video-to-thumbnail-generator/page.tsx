import type { Metadata } from "next";
import { SeoLandingTemplate } from "@/components/SeoLandingTemplate";
import { SEO_LANDING_PAGES } from "@/lib/seoPagesData";
import {
  buildBreadcrumbJsonLd,
  buildFaqJsonLd,
  buildPageMetadata,
  buildSoftwareAppJsonLd,
} from "@/lib/seo";

const page = SEO_LANDING_PAGES["video-to-thumbnail-generator"];

export const metadata: Metadata = buildPageMetadata({
  title: page.metaTitle,
  description: page.metaDescription,
  path: page.path,
  keywords: page.keywords,
});

export default function VideoToThumbnailGeneratorPage() {
  const softwareLd = buildSoftwareAppJsonLd({
    name: page.appName,
    description: page.metaDescription,
    path: page.path,
    category: "MultimediaApplication",
  });
  const faqLd = buildFaqJsonLd(page.faqs);
  const breadcrumbLd = buildBreadcrumbJsonLd([
    { name: "Home", path: "/" },
    { name: page.eyebrow, path: page.path },
  ]);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(softwareLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd) }}
      />
      <SeoLandingTemplate page={page} />
    </>
  );
}

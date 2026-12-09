import type { Metadata } from "next";
import LogoMakerClient from "@/components/LogoMakerClient";
import {
  buildBreadcrumbJsonLd,
  buildFaqJsonLd,
  buildPageMetadata,
  buildSoftwareAppJsonLd,
} from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "Free AI Logo Maker Online | Create Professional Logos",
  description:
    "Create AI logos for YouTube channels, gaming brands, businesses and creators. Preview logos and choose affordable logo packages.",
  path: "/logo-maker",
  absoluteTitle: true,
  keywords: [
    "Free AI Logo Maker Online",
    "AI Logo Maker",
    "YouTube channel logo maker",
    "gaming logo generator",
    "creator brand logo maker",
  ],
});

const LOGO_FAQS = [
  {
    question: "How does the Free AI Logo Maker work?",
    answer:
      "Enter your brand or channel name, pick your industry, style, preferred colors, and background, and generate an AI concept using your Free Preview credit ($0) or paid logo credits.",
  },
  {
    question: "What USD logo packages are available?",
    answer:
      "GetYourThumbnail lists Free Preview ($0 for 1 preview), and introductory USD packages: Starter ($0.99 for 3 logo concepts & downloads), Creator ($1.99 for 10 concepts & commercial terms), and Business Pro ($3.99 for 25 concepts & commercial terms), plus a separate manual-review FamPay UPI (INR) option.",
  },
  {
    question: "Are failed logo generations deducted from my credits?",
    answer:
      "No. Credits are reserved only while generating and automatically refunded if the upstream image service returns an error.",
  },
  {
    question: "Is transparent PNG background supported?",
    answer:
      "The current FLUX.2 image engine outputs opaque studio-backdrop PNGs cleanly on white, black, or custom hex backdrops; transparent alpha cutouts are explicitly flagged when not natively supported.",
  },
];

export default function LogoMakerPage() {
  const softwareLd = buildSoftwareAppJsonLd({
    name: "GetYourThumbnail AI Logo Maker",
    description:
      "Create AI logos for YouTube channels, gaming brands, businesses and creators. Preview logos and choose affordable USD logo packages.",
    path: "/logo-maker",
    category: "DesignApplication",
  });
  const faqLd = buildFaqJsonLd(LOGO_FAQS);
  const breadcrumbLd = buildBreadcrumbJsonLd([
    { name: "Home", path: "/" },
    { name: "AI Logo Maker", path: "/logo-maker" },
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
      <LogoMakerClient />
    </>
  );
}

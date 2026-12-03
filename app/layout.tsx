import type { Metadata } from "next";
import { SITE_NAME, SITE_URL } from "@/lib/seo";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),

  title: {
    default: "Free AI Thumbnail Maker | GetYourThumbnail",
    template: "%s | GetYourThumbnail",
  },

  description:
    "Create eye-catching YouTube thumbnails with AI. Design professional thumbnails, enhance images, convert 9:16 shorts, and transcribe videos with GetYourThumbnail.",

  applicationName: SITE_NAME,

  keywords: [
    "AI thumbnail maker",
    "YouTube thumbnail maker",
    "free thumbnail maker",
    "AI thumbnail generator",
    "image enhancer",
    "AI caption generator",
    "video to shorts",
    "AI smart clips",
    "video to transcript",
  ],

  robots: {
    index: true,
    follow: true,
  },

  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    title: "Free AI Thumbnail Maker | GetYourThumbnail",
    description:
      "Create eye-catching YouTube thumbnails with AI. Design professional thumbnails, enhance images, convert shorts, and generate captions.",
    locale: "en_US",
    images: [
      {
        url: "/opengraph-image",
        width: 1200,
        height: 630,
        alt: "GetYourThumbnail AI Creator Studio",
      },
    ],
  },

  twitter: {
    card: "summary_large_image",
    title: "Free AI Thumbnail Maker | GetYourThumbnail",
    description:
      "Create professional AI thumbnails, enhance images, convert 9:16 shorts, and generate captions.",
    images: ["/opengraph-image"],
  },
};

const siteJsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      name: SITE_NAME,
      url: `${SITE_URL}/`,
    },
    {
      "@type": "WebSite",
      name: SITE_NAME,
      url: `${SITE_URL}/`,
      description:
        "AI tools for video creators: Thumbnail Studio, AI Caption Studio, Image Enhancer, Video to Shorts, AI Smart Clips, and Video to Transcript.",
    },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(siteJsonLd) }}
        />
        {children}
      </body>
    </html>
  );
}

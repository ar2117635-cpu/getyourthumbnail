import type { Metadata } from "next";

export const SITE_URL = "https://getyourthumbnail-pi.vercel.app";
export const SITE_NAME = "GetYourThumbnail";

type PageSeoOptions = {
  title: string;
  description: string;
  path: string;
  keywords?: string[];
  noIndex?: boolean;
};

/**
 * Build route-specific Next.js Metadata with self-referencing canonical and Open Graph URLs.
 */
export function buildPageMetadata({
  title,
  description,
  path,
  keywords,
  noIndex = false,
}: PageSeoOptions): Metadata {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const fullUrl =
    normalizedPath === "/" ? `${SITE_URL}/` : `${SITE_URL}${normalizedPath}`;

  return {
    title,
    description,
    ...(keywords && keywords.length > 0 ? { keywords } : {}),
    alternates: {
      canonical: normalizedPath,
    },
    robots: noIndex
      ? { index: false, follow: false }
      : { index: true, follow: true },
    openGraph: {
      type: "website",
      url: fullUrl,
      siteName: SITE_NAME,
      title,
      description,
      locale: "en_US",
      images: [
        {
          url: "/opengraph-image",
          width: 1200,
          height: 630,
          alt: `${title} - ${SITE_NAME}`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: ["/opengraph-image"],
    },
  };
}

export function buildSoftwareAppJsonLd(params: {
  name: string;
  description: string;
  path: string;
  category?: string;
}) {
  const normalizedPath = params.path.startsWith("/")
    ? params.path
    : `/${params.path}`;
  const url =
    normalizedPath === "/" ? `${SITE_URL}/` : `${SITE_URL}${normalizedPath}`;

  return {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: params.name,
    description: params.description,
    url,
    applicationCategory: params.category || "MultimediaApplication",
    operatingSystem: "Web",
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "USD",
    },
    publisher: {
      "@type": "Organization",
      name: SITE_NAME,
      url: `${SITE_URL}/`,
    },
  };
}

import type { Metadata } from "next";

export const SITE_URL = "https://getyourthumbnail-pi.vercel.app";
export const SITE_NAME = "GetYourThumbnail";

export type FaqEntry = {
  question: string;
  answer: string;
};

type PageSeoOptions = {
  title: string;
  description: string;
  path: string;
  keywords?: string[];
  noIndex?: boolean;
  absoluteTitle?: boolean;
  ogType?: "website" | "article";
  publishedTime?: string;
};

/**
 * Build route-specific Next.js Metadata with matching self-referencing canonical and Open Graph URLs.
 */
export function buildPageMetadata({
  title,
  description,
  path,
  keywords,
  noIndex = false,
  absoluteTitle = false,
  ogType = "website",
  publishedTime,
}: PageSeoOptions): Metadata {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const fullUrl =
    normalizedPath === "/" ? SITE_URL : `${SITE_URL}${normalizedPath}`;

  return {
    title: absoluteTitle ? { absolute: title } : title,
    description,
    ...(keywords && keywords.length > 0 ? { keywords } : {}),
    alternates: {
      canonical: normalizedPath,
    },
    robots: noIndex
      ? { index: false, follow: false }
      : { index: true, follow: true },
    openGraph: {
      type: ogType,
      url: fullUrl,
      siteName: SITE_NAME,
      title,
      description,
      locale: "en_US",
      ...(ogType === "article" && publishedTime ? { publishedTime } : {}),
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

export function buildFaqJsonLd(faqs: FaqEntry[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.answer,
      },
    })),
  };
}

export function buildBreadcrumbJsonLd(
  items: Array<{ name: string; path: string }>
) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, idx) => {
      const norm = item.path.startsWith("/") ? item.path : `/${item.path}`;
      const itemUrl = norm === "/" ? `${SITE_URL}/` : `${SITE_URL}${norm}`;
      return {
        "@type": "ListItem",
        position: idx + 1,
        name: item.name,
        item: itemUrl,
      };
    }),
  };
}

export function buildArticleJsonLd(params: {
  title: string;
  description: string;
  path: string;
  datePublished: string;
  dateModified: string;
}) {
  const norm = params.path.startsWith("/") ? params.path : `/${params.path}`;
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: params.title,
    description: params.description,
    mainEntityOfPage: `${SITE_URL}${norm}`,
    image: `${SITE_URL}/opengraph-image`,
    datePublished: params.datePublished,
    dateModified: params.dateModified,
    author: {
      "@type": "Organization",
      name: SITE_NAME,
      url: `${SITE_URL}/`,
    },
    publisher: {
      "@type": "Organization",
      name: SITE_NAME,
      url: `${SITE_URL}/`,
    },
  };
}

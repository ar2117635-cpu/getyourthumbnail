import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GuideArticleTemplate } from "@/components/GuideArticleTemplate";
import { GUIDE_ARTICLES, getGuideBySlug } from "@/lib/guidesData";
import {
  buildArticleJsonLd,
  buildBreadcrumbJsonLd,
  buildFaqJsonLd,
  buildPageMetadata,
} from "@/lib/seo";

export const dynamicParams = false;

export function generateStaticParams() {
  return GUIDE_ARTICLES.map((article) => ({ slug: article.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const article = getGuideBySlug(slug);
  if (!article) {
    return buildPageMetadata({
      title: "Creator Guide Not Found",
      description: "Requested creator guide could not be found.",
      path: "/learn",
      noIndex: true,
    });
  }

  return buildPageMetadata({
    title: article.metaTitle,
    description: article.metaDescription,
    path: article.path,
    keywords: article.keywords,
    ogType: "article",
    publishedTime: article.datePublished,
  });
}

export default async function GuideArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const article = getGuideBySlug(slug);
  if (!article) {
    notFound();
  }

  const articleLd = buildArticleJsonLd({
    title: article.metaTitle,
    description: article.metaDescription,
    path: article.path,
    datePublished: article.datePublished,
    dateModified: article.dateModified,
  });
  const faqLd = buildFaqJsonLd(article.faqs);
  const breadcrumbLd = buildBreadcrumbJsonLd([
    { name: "Home", path: "/" },
    { name: "Creator Guides", path: "/learn" },
    { name: article.title, path: article.path },
  ]);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(articleLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd) }}
      />
      <GuideArticleTemplate article={article} />
    </>
  );
}

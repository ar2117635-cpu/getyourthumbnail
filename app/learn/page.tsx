import type { Metadata } from "next";
import Link from "next/link";
import { GUIDE_ARTICLES } from "@/lib/guidesData";
import { SEO_LANDING_LIST } from "@/lib/seoPagesData";
import { buildBreadcrumbJsonLd, buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "Creator Guides — Free AI Thumbnail, Size & Video Tutorials",
  description:
    "Read free step-by-step creator guides on creating AI YouTube thumbnails, 1280×720 sizing specs, gaming covers, frame extraction, and improving click-through rate.",
  path: "/learn",
  keywords: [
    "YouTube thumbnail guides",
    "how to create a YouTube thumbnail using AI",
    "best YouTube thumbnail size",
    "gaming thumbnail tutorial",
    "improve YouTube thumbnail CTR",
  ],
});

export default function LearnHubPage() {
  const breadcrumbLd = buildBreadcrumbJsonLd([
    { name: "Home", path: "/" },
    { name: "Creator Guides", path: "/learn" },
  ]);

  return (
    <div
      style={{
        minHeight: "100vh",
        background:
          "radial-gradient(940px 420px at 14% -5%, rgba(166,107,255,0.16), transparent 60%), #0b0914",
        color: "#f5f1ff",
        fontFamily: "var(--font-dm-sans), system-ui, -apple-system, sans-serif",
      }}
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd) }}
      />

      <header
        style={{
          borderBottom: "1px solid #302741",
          background: "rgba(11, 9, 20, 0.9)",
          backdropFilter: "blur(10px)",
          position: "sticky",
          top: 0,
          zIndex: 20,
        }}
      >
        <div
          style={{
            maxWidth: "1080px",
            margin: "0 auto",
            padding: "14px 20px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "14px",
            flexWrap: "wrap",
          }}
        >
          <Link
            href="/"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "10px",
              color: "#f5f1ff",
              textDecoration: "none",
              fontWeight: 700,
              fontSize: "1.02rem",
            }}
          >
            <span
              aria-hidden="true"
              style={{
                width: "28px",
                height: "28px",
                borderRadius: "8px",
                background: "linear-gradient(135deg, #a66bff, #62a9ff)",
                display: "grid",
                placeItems: "center",
                fontSize: "0.85rem",
                color: "#0b0914",
                fontWeight: 800,
              }}
            >
              G
            </span>
            GetYourThumbnail
          </Link>

          <nav
            aria-label="Primary"
            style={{
              display: "flex",
              alignItems: "center",
              gap: "14px",
              flexWrap: "wrap",
              fontSize: "0.86rem",
            }}
          >
            <Link href="/?tool=thumbnail" style={{ color: "#c9bfe0", textDecoration: "none" }}>
              Thumbnail Studio
            </Link>
            <Link href="/logo-maker" style={{ color: "#c9bfe0", textDecoration: "none" }}>
              AI Logo Maker
            </Link>
            <Link href="/enhancer" style={{ color: "#c9bfe0", textDecoration: "none" }}>
              Image Enhancer
            </Link>
            <Link href="/shorts" style={{ color: "#c9bfe0", textDecoration: "none" }}>
              Video to Shorts
            </Link>
            <Link href="/smart-clips" style={{ color: "#c9bfe0", textDecoration: "none" }}>
              Smart Clips
            </Link>
            <Link href="/transcript" style={{ color: "#c9bfe0", textDecoration: "none" }}>
              Transcript
            </Link>
            <Link
              href="/?tool=thumbnail"
              style={{
                background: "linear-gradient(135deg, #a66bff, #62a9ff)",
                color: "#0b0914",
                fontWeight: 700,
                padding: "7px 14px",
                borderRadius: "9px",
                textDecoration: "none",
              }}
            >
              Create Thumbnail
            </Link>
          </nav>
        </div>
      </header>

      <main style={{ maxWidth: "1080px", margin: "0 auto", padding: "32px 20px 64px" }}>
        <nav aria-label="Breadcrumb" style={{ marginBottom: "18px", fontSize: "0.84rem", color: "#a39bb7" }}>
          <Link href="/" style={{ color: "#a39bb7", textDecoration: "none" }}>
            Home
          </Link>
          <span style={{ margin: "0 8px" }}>/</span>
          <span style={{ color: "#f5f1ff" }}>Creator Guides</span>
        </nav>

        <section
          style={{
            background: "linear-gradient(155deg, rgba(28, 23, 44, 0.94), rgba(16, 13, 28, 0.96))",
            border: "1px solid #302741",
            borderRadius: "20px",
            padding: "30px 26px",
            marginBottom: "30px",
          }}
        >
          <p
            style={{
              margin: "0 0 10px",
              display: "inline-block",
              padding: "4px 12px",
              borderRadius: "999px",
              border: "1px solid rgba(166,107,255,0.45)",
              background: "rgba(166,107,255,0.12)",
              color: "#d4b5ff",
              fontSize: "0.78rem",
              fontWeight: 700,
              textTransform: "uppercase",
            }}
          >
            Creator Learning Hub
          </p>
          <h1
            style={{
              margin: "0 0 12px",
              fontSize: "clamp(1.85rem, 4vw, 2.6rem)",
              lineHeight: 1.14,
              letterSpacing: "-0.03em",
              fontFamily: "var(--font-space-grotesk), var(--font-dm-sans), sans-serif",
            }}
          >
            Free YouTube Thumbnail &amp; Video Creator Guides
          </h1>
          <p style={{ margin: 0, maxWidth: "72ch", color: "#c9bfe0", fontSize: "1.01rem", lineHeight: 1.65 }}>
            Practical playbooks on designing high-contrast AI thumbnails, following YouTube&apos;s exact 16:9
            specs, sampling video frames cleanly, and improving packaging clarity without paid plugins.
          </p>
        </section>

        <section style={{ marginBottom: "36px" }}>
          <h2 style={{ margin: "0 0 16px", fontSize: "1.4rem" }}>Featured Tutorials</h2>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))",
              gap: "16px",
            }}
          >
            {GUIDE_ARTICLES.map((article) => (
              <article
                key={article.slug}
                style={{
                  background: "#151122",
                  border: "1px solid #302741",
                  borderRadius: "16px",
                  padding: "22px",
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                  gap: "14px",
                }}
              >
                <div>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      fontSize: "0.78rem",
                      color: "#d4b5ff",
                      fontWeight: 700,
                      marginBottom: "10px",
                    }}
                  >
                    <span>{article.category}</span>
                    <span style={{ color: "#a39bb7", fontWeight: 500 }}>{article.readTime}</span>
                  </div>
                  <h3 style={{ margin: "0 0 10px", fontSize: "1.14rem", lineHeight: 1.35 }}>
                    <Link
                      href={article.path}
                      style={{ color: "#f5f1ff", textDecoration: "none" }}
                    >
                      {article.title}
                    </Link>
                  </h3>
                  <p style={{ margin: 0, color: "#a39bb7", fontSize: "0.9rem", lineHeight: 1.6 }}>
                    {article.summary}
                  </p>
                </div>

                <Link
                  href={article.path}
                  style={{
                    color: "#a66bff",
                    fontWeight: 700,
                    fontSize: "0.88rem",
                    textDecoration: "none",
                  }}
                >
                  Read guide →
                </Link>
              </article>
            ))}
          </div>
        </section>

        <section>
          <h2 style={{ margin: "0 0 14px", fontSize: "1.35rem" }}>Explore Free Thumbnail &amp; Video Workflows</h2>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))",
              gap: "12px",
            }}
          >
            {SEO_LANDING_LIST.map((lp) => (
              <Link
                key={lp.slug}
                href={lp.path}
                style={{
                  background: "#151122",
                  border: "1px solid #302741",
                  borderRadius: "14px",
                  padding: "16px",
                  textDecoration: "none",
                  color: "#f5f1ff",
                }}
              >
                <div style={{ fontWeight: 700, fontSize: "0.96rem", marginBottom: "6px" }}>
                  {lp.eyebrow} →
                </div>
                <div style={{ color: "#a39bb7", fontSize: "0.84rem", lineHeight: 1.45 }}>
                  {lp.audienceNote}
                </div>
              </Link>
            ))}
          </div>
        </section>
      </main>

      <footer
        style={{
          borderTop: "1px solid #302741",
          padding: "24px 20px 36px",
          color: "#a39bb7",
          fontSize: "0.84rem",
        }}
      >
        <div
          style={{
            maxWidth: "1080px",
            margin: "0 auto",
            display: "flex",
            flexWrap: "wrap",
            gap: "14px",
            justifyContent: "space-between",
          }}
        >
          <span>GetYourThumbnail · Free Creator Learning Hub</span>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "14px" }}>
            <Link href="/" style={{ color: "#c9bfe0", textDecoration: "none" }}>
              Home
            </Link>
            <Link href="/free-ai-thumbnail-generator" style={{ color: "#c9bfe0", textDecoration: "none" }}>
              Free AI Thumbnail Generator
            </Link>
            <Link href="/enhancer" style={{ color: "#c9bfe0", textDecoration: "none" }}>
              Image Enhancer
            </Link>
            <Link href="/shorts" style={{ color: "#c9bfe0", textDecoration: "none" }}>
              Video to Shorts
            </Link>
            <Link href="/smart-clips" style={{ color: "#c9bfe0", textDecoration: "none" }}>
              AI Smart Clips
            </Link>
            <Link href="/transcript" style={{ color: "#c9bfe0", textDecoration: "none" }}>
              Video to Transcript
            </Link>
            <Link href="/about" style={{ color: "#c9bfe0", textDecoration: "none" }}>
              About
            </Link>
            <Link href="/contact" style={{ color: "#c9bfe0", textDecoration: "none" }}>
              Contact
            </Link>
            <Link href="/privacy-policy" style={{ color: "#c9bfe0", textDecoration: "none" }}>
              Privacy
            </Link>
            <Link href="/terms" style={{ color: "#c9bfe0", textDecoration: "none" }}>
              Terms
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

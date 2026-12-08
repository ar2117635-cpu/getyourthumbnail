import Link from "next/link";
import { RichInlineText } from "@/components/RichInlineText";
import type { SeoLandingPageData } from "@/lib/seoPagesData";

export function SeoLandingTemplate({ page }: { page: SeoLandingPageData }) {
  return (
    <div
      style={{
        minHeight: "100vh",
        background:
          "radial-gradient(960px 440px at 14% -4%, rgba(166,107,255,0.16), transparent 60%), radial-gradient(760px 380px at 88% 4%, rgba(98,169,255,0.12), transparent 55%), #0b0914",
        color: "#f5f1ff",
        fontFamily: "var(--font-dm-sans), system-ui, -apple-system, sans-serif",
      }}
    >
      <header
        style={{
          borderBottom: "1px solid #302741",
          background: "rgba(11, 9, 20, 0.88)",
          backdropFilter: "blur(10px)",
          position: "sticky",
          top: 0,
          zIndex: 20,
        }}
      >
        <div
          style={{
            maxWidth: "1120px",
            margin: "0 auto",
            padding: "14px 20px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "16px",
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
              fontSize: "1.05rem",
              letterSpacing: "-0.02em",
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
            <Link href="/learn" style={{ color: "#c9bfe0", textDecoration: "none" }}>
              Guides
            </Link>
            <Link
              href={page.primaryCtaHref}
              style={{
                background: "linear-gradient(135deg, #a66bff, #62a9ff)",
                color: "#0b0914",
                fontWeight: 700,
                padding: "7px 14px",
                borderRadius: "9px",
                textDecoration: "none",
              }}
            >
              Open Studio
            </Link>
          </nav>
        </div>
      </header>

      <main style={{ maxWidth: "1120px", margin: "0 auto", padding: "32px 20px 64px" }}>
        <nav aria-label="Breadcrumb" style={{ marginBottom: "18px", fontSize: "0.84rem", color: "#a39bb7" }}>
          <Link href="/" style={{ color: "#a39bb7", textDecoration: "none" }}>
            Home
          </Link>
          <span style={{ margin: "0 8px" }}>/</span>
          <span style={{ color: "#f5f1ff" }}>{page.eyebrow}</span>
        </nav>

        {/* Hero Section */}
        <section
          style={{
            background: "linear-gradient(155deg, rgba(28, 23, 44, 0.94), rgba(16, 13, 28, 0.96))",
            border: "1px solid #302741",
            borderRadius: "20px",
            padding: "32px 28px",
            marginBottom: "28px",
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
              letterSpacing: "0.04em",
              textTransform: "uppercase",
            }}
          >
            {page.eyebrow}
          </p>

          <h1
            style={{
              margin: "0 0 14px",
              fontSize: "clamp(1.85rem, 4vw, 2.75rem)",
              lineHeight: 1.12,
              letterSpacing: "-0.03em",
              fontFamily: "var(--font-space-grotesk), var(--font-dm-sans), sans-serif",
            }}
          >
            {page.h1}
          </h1>

          <p
            style={{
              margin: "0 0 22px",
              maxWidth: "74ch",
              color: "#c9bfe0",
              fontSize: "1.03rem",
              lineHeight: 1.65,
            }}
          >
            <RichInlineText text={page.intro} />
          </p>

          <div style={{ display: "flex", flexWrap: "wrap", gap: "12px", marginBottom: "24px" }}>
            <Link
              href={page.primaryCtaHref}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "8px",
                background: "linear-gradient(135deg, #a66bff, #62a9ff)",
                color: "#0b0914",
                fontWeight: 800,
                padding: "12px 20px",
                borderRadius: "12px",
                textDecoration: "none",
                fontSize: "0.95rem",
              }}
            >
              {page.primaryCtaLabel} →
            </Link>
            <Link
              href={page.secondaryCtaHref}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "8px",
                background: "#1c172c",
                border: "1px solid #3c3152",
                color: "#f5f1ff",
                fontWeight: 600,
                padding: "12px 18px",
                borderRadius: "12px",
                textDecoration: "none",
                fontSize: "0.95rem",
              }}
            >
              {page.secondaryCtaLabel}
            </Link>
          </div>

          <ul
            style={{
              margin: 0,
              padding: "18px 0 0",
              borderTop: "1px solid #302741",
              listStyle: "none",
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))",
              gap: "12px",
            }}
          >
            {page.highlights.map((item) => (
              <li
                key={item}
                style={{
                  background: "rgba(11, 9, 20, 0.55)",
                  border: "1px solid #2b223b",
                  borderRadius: "12px",
                  padding: "12px 14px",
                  color: "#ded6f0",
                  fontSize: "0.88rem",
                  lineHeight: 1.5,
                }}
              >
                ✓ {item}
              </li>
            ))}
          </ul>
          <p style={{ margin: "16px 0 0", color: "#a39bb7", fontSize: "0.88rem", lineHeight: 1.55 }}>
            {page.audienceNote}
          </p>
        </section>

        {/* Workflow Steps */}
        <section style={{ marginBottom: "28px" }}>
          <h2
            style={{
              margin: "0 0 14px",
              fontSize: "1.45rem",
              letterSpacing: "-0.02em",
              fontFamily: "var(--font-space-grotesk), var(--font-dm-sans), sans-serif",
            }}
          >
            {page.workflowTitle}
          </h2>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))",
              gap: "14px",
            }}
          >
            {page.workflowSteps.map((ws) => (
              <article
                key={ws.step}
                style={{
                  background: "#151122",
                  border: "1px solid #302741",
                  borderRadius: "16px",
                  padding: "20px",
                }}
              >
                <span
                  style={{
                    display: "inline-block",
                    fontSize: "0.78rem",
                    fontWeight: 800,
                    color: "#a66bff",
                    letterSpacing: "0.06em",
                    marginBottom: "8px",
                  }}
                >
                  STEP {ws.step}
                </span>
                <h3 style={{ margin: "0 0 8px", fontSize: "1.05rem", color: "#f5f1ff" }}>{ws.title}</h3>
                <p style={{ margin: 0, color: "#a39bb7", fontSize: "0.9rem", lineHeight: 1.6 }}>
                  <RichInlineText text={ws.detail} />
                </p>
              </article>
            ))}
          </div>
        </section>

        {/* Feature Grid */}
        <section style={{ marginBottom: "28px" }}>
          <h2
            style={{
              margin: "0 0 14px",
              fontSize: "1.45rem",
              letterSpacing: "-0.02em",
              fontFamily: "var(--font-space-grotesk), var(--font-dm-sans), sans-serif",
            }}
          >
            {page.featuresTitle}
          </h2>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))",
              gap: "14px",
            }}
          >
            {page.features.map((feat) => (
              <article
                key={feat.title}
                style={{
                  background: "#151122",
                  border: "1px solid #302741",
                  borderRadius: "16px",
                  padding: "20px",
                }}
              >
                <h3 style={{ margin: "0 0 8px", fontSize: "1.03rem", color: "#f5f1ff" }}>{feat.title}</h3>
                <p style={{ margin: 0, color: "#a39bb7", fontSize: "0.9rem", lineHeight: 1.6 }}>
                  <RichInlineText text={feat.description} />
                </p>
              </article>
            ))}
          </div>
        </section>

        {/* Practical Checklist */}
        <section
          style={{
            background: "#151122",
            border: "1px solid #302741",
            borderRadius: "16px",
            padding: "22px 24px",
            marginBottom: "28px",
          }}
        >
          <h2
            style={{
              margin: "0 0 12px",
              fontSize: "1.3rem",
              letterSpacing: "-0.02em",
              fontFamily: "var(--font-space-grotesk), var(--font-dm-sans), sans-serif",
            }}
          >
            {page.comparisonNoteTitle}
          </h2>
          <ul style={{ margin: 0, paddingLeft: "20px", color: "#c9bfe0", lineHeight: 1.7, fontSize: "0.93rem" }}>
            {page.comparisonBullets.map((bullet) => (
              <li key={bullet} style={{ marginBottom: "6px" }}>
                <RichInlineText text={bullet} />
              </li>
            ))}
          </ul>
        </section>

        {/* Related Tools & Guides */}
        <section
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))",
            gap: "16px",
            marginBottom: "28px",
          }}
        >
          <div
            style={{
              background: "#151122",
              border: "1px solid #302741",
              borderRadius: "16px",
              padding: "20px",
            }}
          >
            <h2 style={{ margin: "0 0 12px", fontSize: "1.18rem" }}>Related Thumbnail Workflows</h2>
            <div style={{ display: "grid", gap: "10px" }}>
              {page.relatedPages.map((rp) => (
                <Link
                  key={rp.href}
                  href={rp.href}
                  style={{
                    display: "block",
                    background: "#1c172c",
                    border: "1px solid #302741",
                    borderRadius: "12px",
                    padding: "12px 14px",
                    textDecoration: "none",
                    color: "#f5f1ff",
                  }}
                >
                  <div style={{ fontWeight: 700, fontSize: "0.94rem", marginBottom: "4px" }}>
                    {rp.label} →
                  </div>
                  <div style={{ color: "#a39bb7", fontSize: "0.84rem", lineHeight: 1.45 }}>
                    {rp.description}
                  </div>
                </Link>
              ))}
            </div>
          </div>

          <div
            style={{
              background: "#151122",
              border: "1px solid #302741",
              borderRadius: "16px",
              padding: "20px",
            }}
          >
            <h2 style={{ margin: "0 0 12px", fontSize: "1.18rem" }}>Step-by-Step Creator Guides</h2>
            <div style={{ display: "grid", gap: "10px" }}>
              {page.relatedGuides.map((rg) => (
                <Link
                  key={rg.href}
                  href={rg.href}
                  style={{
                    display: "block",
                    background: "#1c172c",
                    border: "1px solid #302741",
                    borderRadius: "12px",
                    padding: "12px 14px",
                    textDecoration: "none",
                    color: "#f5f1ff",
                  }}
                >
                  <div style={{ fontWeight: 700, fontSize: "0.94rem", marginBottom: "4px" }}>
                    {rg.label} →
                  </div>
                  <div style={{ color: "#a39bb7", fontSize: "0.84rem", lineHeight: 1.45 }}>
                    {rg.description}
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* Visible FAQs matching JSON-LD */}
        <section style={{ marginBottom: "36px" }}>
          <h2
            style={{
              margin: "0 0 14px",
              fontSize: "1.45rem",
              letterSpacing: "-0.02em",
              fontFamily: "var(--font-space-grotesk), var(--font-dm-sans), sans-serif",
            }}
          >
            Frequently Asked Questions
          </h2>
          <div style={{ display: "grid", gap: "12px" }}>
            {page.faqs.map((faq) => (
              <article
                key={faq.question}
                style={{
                  background: "#151122",
                  border: "1px solid #302741",
                  borderRadius: "14px",
                  padding: "18px 20px",
                }}
              >
                <h3 style={{ margin: "0 0 8px", fontSize: "1.02rem", color: "#f5f1ff" }}>{faq.question}</h3>
                <p style={{ margin: 0, color: "#a39bb7", fontSize: "0.92rem", lineHeight: 1.6 }}>
                  {faq.answer}
                </p>
              </article>
            ))}
          </div>
        </section>

        {/* Bottom CTA */}
        <section
          style={{
            background: "linear-gradient(135deg, rgba(166,107,255,0.16), rgba(98,169,255,0.12))",
            border: "1px solid #3c3152",
            borderRadius: "18px",
            padding: "26px 24px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: "16px",
          }}
        >
          <div>
            <h2 style={{ margin: "0 0 6px", fontSize: "1.25rem" }}>Ready to design your next thumbnail?</h2>
            <p style={{ margin: 0, color: "#c9bfe0", fontSize: "0.92rem" }}>
              Open Thumbnail Studio right in your browser—no account wall or watermarks.
            </p>
          </div>
          <Link
            href={page.primaryCtaHref}
            style={{
              background: "linear-gradient(135deg, #a66bff, #62a9ff)",
              color: "#0b0914",
              fontWeight: 800,
              padding: "12px 20px",
              borderRadius: "12px",
              textDecoration: "none",
              fontSize: "0.94rem",
            }}
          >
            {page.primaryCtaLabel} →
          </Link>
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
            maxWidth: "1120px",
            margin: "0 auto",
            display: "flex",
            flexWrap: "wrap",
            gap: "14px",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <span>GetYourThumbnail · Free AI Thumbnail &amp; Creator Suite</span>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "14px" }}>
            <Link href="/" style={{ color: "#c9bfe0", textDecoration: "none" }}>
              Home
            </Link>
            <Link href="/free-ai-thumbnail-generator" style={{ color: "#c9bfe0", textDecoration: "none" }}>
              Free AI Thumbnail Generator
            </Link>
            <Link href="/ai-youtube-thumbnail-maker" style={{ color: "#c9bfe0", textDecoration: "none" }}>
              YouTube Thumbnail Maker
            </Link>
            <Link href="/gaming-thumbnail-maker" style={{ color: "#c9bfe0", textDecoration: "none" }}>
              Gaming Thumbnail Maker
            </Link>
            <Link href="/video-to-thumbnail-generator" style={{ color: "#c9bfe0", textDecoration: "none" }}>
              Video to Thumbnail
            </Link>
            <Link href="/free-youtube-thumbnail-maker" style={{ color: "#c9bfe0", textDecoration: "none" }}>
              Free YouTube Maker
            </Link>
            <Link href="/learn" style={{ color: "#c9bfe0", textDecoration: "none" }}>
              Creator Guides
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

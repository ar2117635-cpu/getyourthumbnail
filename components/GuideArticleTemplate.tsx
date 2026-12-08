import Link from "next/link";
import { RichInlineText } from "@/components/RichInlineText";
import type { GuideArticleData } from "@/lib/guidesData";
import { GUIDE_ARTICLES } from "@/lib/guidesData";

export function GuideArticleTemplate({ article }: { article: GuideArticleData }) {
  const relatedPool = article.relatedGuideSlugs?.length
    ? article.relatedGuideSlugs
        .map((slug) => GUIDE_ARTICLES.find((g) => g.slug === slug))
        .filter((g): g is GuideArticleData => Boolean(g && g.slug !== article.slug))
    : [];
  const fallbackPool = GUIDE_ARTICLES.filter(
    (g) => g.slug !== article.slug && !relatedPool.some((r) => r.slug === g.slug)
  );
  const otherGuides = [...relatedPool, ...fallbackPool].slice(0, 4);

  return (
    <div
      style={{
        minHeight: "100vh",
        background:
          "radial-gradient(920px 420px at 12% -5%, rgba(166,107,255,0.14), transparent 60%), #0b0914",
        color: "#f5f1ff",
        fontFamily: "var(--font-dm-sans), system-ui, -apple-system, sans-serif",
      }}
    >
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
            maxWidth: "980px",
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
            aria-label="Guide Navigation"
            style={{
              display: "flex",
              alignItems: "center",
              gap: "14px",
              flexWrap: "wrap",
              fontSize: "0.86rem",
            }}
          >
            <Link href="/learn" style={{ color: "#d4b5ff", textDecoration: "none", fontWeight: 600 }}>
              All Guides
            </Link>
            <Link href="/free-ai-thumbnail-generator" style={{ color: "#c9bfe0", textDecoration: "none" }}>
              AI Generator
            </Link>
            <Link href="/enhancer" style={{ color: "#c9bfe0", textDecoration: "none" }}>
              Enhancer
            </Link>
            <Link href="/shorts" style={{ color: "#c9bfe0", textDecoration: "none" }}>
              Shorts
            </Link>
            <Link href="/smart-clips" style={{ color: "#c9bfe0", textDecoration: "none" }}>
              Smart Clips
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
              Open Studio
            </Link>
          </nav>
        </div>
      </header>

      <main style={{ maxWidth: "880px", margin: "0 auto", padding: "32px 20px 64px" }}>
        <nav aria-label="Breadcrumb" style={{ marginBottom: "18px", fontSize: "0.84rem", color: "#a39bb7" }}>
          <Link href="/" style={{ color: "#a39bb7", textDecoration: "none" }}>
            Home
          </Link>
          <span style={{ margin: "0 8px" }}>/</span>
          <Link href="/learn" style={{ color: "#a39bb7", textDecoration: "none" }}>
            Creator Guides
          </Link>
          <span style={{ margin: "0 8px" }}>/</span>
          <span style={{ color: "#f5f1ff" }}>{article.title}</span>
        </nav>

        <article>
          <header style={{ marginBottom: "28px" }}>
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: "10px",
                alignItems: "center",
                marginBottom: "12px",
                fontSize: "0.82rem",
                color: "#a39bb7",
              }}
            >
              <span
                style={{
                  padding: "3px 10px",
                  borderRadius: "999px",
                  border: "1px solid rgba(166,107,255,0.45)",
                  background: "rgba(166,107,255,0.12)",
                  color: "#d4b5ff",
                  fontWeight: 700,
                }}
              >
                {article.category}
              </span>
              <span>{article.readTime}</span>
              <span>·</span>
              <time dateTime={article.dateModified}>Reviewed {article.dateModified}</time>
              <span>·</span>
              <span>GetYourThumbnail Editorial</span>
            </div>

            <h1
              style={{
                margin: "0 0 14px",
                fontSize: "clamp(1.85rem, 4vw, 2.55rem)",
                lineHeight: 1.15,
                letterSpacing: "-0.03em",
                fontFamily: "var(--font-space-grotesk), var(--font-dm-sans), sans-serif",
              }}
            >
              {article.title}
            </h1>

            <p style={{ margin: "0 0 20px", color: "#c9bfe0", fontSize: "1.03rem", lineHeight: 1.68 }}>
              <RichInlineText text={article.summary} />
            </p>

            <div style={{ display: "flex", flexWrap: "wrap", gap: "12px" }}>
              <Link
                href={article.primaryToolHref}
                style={{
                  background: "linear-gradient(135deg, #a66bff, #62a9ff)",
                  color: "#0b0914",
                  fontWeight: 800,
                  padding: "11px 18px",
                  borderRadius: "11px",
                  textDecoration: "none",
                  fontSize: "0.92rem",
                }}
              >
                {article.primaryToolLabel} →
              </Link>
              <Link
                href={article.secondaryToolHref}
                style={{
                  background: "#1c172c",
                  border: "1px solid #3c3152",
                  color: "#f5f1ff",
                  fontWeight: 600,
                  padding: "11px 16px",
                  borderRadius: "11px",
                  textDecoration: "none",
                  fontSize: "0.92rem",
                }}
              >
                {article.secondaryToolLabel}
              </Link>
            </div>
          </header>

          {/* Key Takeaways */}
          <section
            style={{
              background: "#151122",
              border: "1px solid #302741",
              borderRadius: "16px",
              padding: "20px 22px",
              marginBottom: "28px",
            }}
          >
            <h2 style={{ margin: "0 0 10px", fontSize: "1.1rem", color: "#d4b5ff" }}>
              Key Takeaways
            </h2>
            <ul style={{ margin: 0, paddingLeft: "20px", color: "#ded6f0", lineHeight: 1.7, fontSize: "0.94rem" }}>
              {article.keyTakeaways.map((item) => (
                <li key={item} style={{ marginBottom: "4px" }}>
                  <RichInlineText text={item} />
                </li>
              ))}
            </ul>
          </section>

          {/* Optional Comparison / Spec Table */}
          {article.comparisonTable ? (
            <section
              style={{
                background: "#151122",
                border: "1px solid #302741",
                borderRadius: "16px",
                padding: "20px 22px",
                marginBottom: "28px",
                overflowX: "auto",
              }}
            >
              <h2 style={{ margin: "0 0 12px", fontSize: "1.18rem", color: "#f5f1ff" }}>
                {article.comparisonTable.caption}
              </h2>
              <table
                style={{
                  width: "100%",
                  borderCollapse: "collapse",
                  fontSize: "0.9rem",
                  textAlign: "left",
                }}
              >
                <thead>
                  <tr style={{ borderBottom: "1px solid #3c3152", color: "#d4b5ff" }}>
                    {article.comparisonTable.headers.map((header) => (
                      <th key={header} style={{ padding: "10px 12px", fontWeight: 700 }}>
                        {header}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {article.comparisonTable.rows.map((row, rIdx) => (
                    <tr key={rIdx} style={{ borderBottom: "1px solid #261f36", color: "#ded6f0" }}>
                      {row.map((cell, cIdx) => (
                        <td
                          key={cIdx}
                          style={{
                            padding: "10px 12px",
                            fontWeight: cIdx === 0 ? 600 : 400,
                            lineHeight: 1.5,
                          }}
                        >
                          <RichInlineText text={cell} />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          ) : null}

          {/* Guide Sections */}
          <div style={{ display: "grid", gap: "26px", marginBottom: "34px" }}>
            {article.sections.map((section) => (
              <section key={section.heading}>
                <h2
                  style={{
                    margin: "0 0 10px",
                    fontSize: "1.4rem",
                    letterSpacing: "-0.02em",
                    fontFamily: "var(--font-space-grotesk), var(--font-dm-sans), sans-serif",
                  }}
                >
                  {section.heading}
                </h2>
                {section.paragraphs.map((para) => (
                  <p
                    key={para}
                    style={{
                      margin: "0 0 12px",
                      color: "#c9bfe0",
                      fontSize: "0.98rem",
                      lineHeight: 1.75,
                    }}
                  >
                    <RichInlineText text={para} />
                  </p>
                ))}
                {section.bullets ? (
                  <ul
                    style={{
                      margin: "8px 0 12px",
                      paddingLeft: "20px",
                      color: "#ded6f0",
                      fontSize: "0.95rem",
                      lineHeight: 1.7,
                    }}
                  >
                    {section.bullets.map((b) => (
                      <li key={b} style={{ marginBottom: "4px" }}>
                        <RichInlineText text={b} />
                      </li>
                    ))}
                  </ul>
                ) : null}
                {section.tip ? (
                  <div
                    style={{
                      marginTop: "12px",
                      background: "rgba(98,169,255,0.1)",
                      borderLeft: "3px solid #62a9ff",
                      borderRadius: "8px",
                      padding: "12px 14px",
                      color: "#dceaff",
                      fontSize: "0.92rem",
                      lineHeight: 1.6,
                    }}
                  >
                    <strong>Creator Tip:</strong> <RichInlineText text={section.tip} linkColor="#93c5fd" />
                  </div>
                ) : null}
              </section>
            ))}
          </div>

          {/* FAQs */}
          <section style={{ marginBottom: "34px" }}>
            <h2
              style={{
                margin: "0 0 14px",
                fontSize: "1.4rem",
                fontFamily: "var(--font-space-grotesk), var(--font-dm-sans), sans-serif",
              }}
            >
              Frequently Asked Questions
            </h2>
            <div style={{ display: "grid", gap: "12px" }}>
              {article.faqs.map((faq) => (
                <article
                  key={faq.question}
                  style={{
                    background: "#151122",
                    border: "1px solid #302741",
                    borderRadius: "14px",
                    padding: "18px 20px",
                  }}
                >
                  <h3 style={{ margin: "0 0 6px", fontSize: "1.02rem" }}>{faq.question}</h3>
                  <p style={{ margin: 0, color: "#a39bb7", fontSize: "0.92rem", lineHeight: 1.65 }}>
                    <RichInlineText text={faq.answer} />
                  </p>
                </article>
              ))}
            </div>
          </section>
        </article>

        {/* Recommended Workflow + Tool */}
        <section
          style={{
            background: "linear-gradient(135deg, rgba(166,107,255,0.14), rgba(98,169,255,0.1))",
            border: "1px solid #3c3152",
            borderRadius: "18px",
            padding: "22px",
            marginBottom: "28px",
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "14px",
          }}
        >
          <div>
            <div style={{ fontSize: "0.8rem", fontWeight: 700, color: "#d4b5ff", textTransform: "uppercase" }}>
              Put This Into Practice
            </div>
            <h2 style={{ margin: "4px 0 4px", fontSize: "1.2rem" }}>{article.relatedLanding.label}</h2>
            <p style={{ margin: 0, color: "#c9bfe0", fontSize: "0.9rem" }}>
              {article.relatedLanding.description}
            </p>
          </div>
          <Link
            href={article.relatedLanding.href}
            style={{
              background: "#f5f1ff",
              color: "#0b0914",
              fontWeight: 800,
              padding: "10px 18px",
              borderRadius: "10px",
              textDecoration: "none",
              fontSize: "0.9rem",
            }}
          >
            Explore Workflow →
          </Link>
        </section>

        <section>
          <h2 style={{ margin: "0 0 12px", fontSize: "1.22rem" }}>Related Creator Guides</h2>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
              gap: "12px",
            }}
          >
            {otherGuides.map((guide) => (
              <Link
                key={guide.slug}
                href={guide.path}
                style={{
                  background: "#151122",
                  border: "1px solid #302741",
                  borderRadius: "14px",
                  padding: "16px",
                  textDecoration: "none",
                  color: "#f5f1ff",
                }}
              >
                <div style={{ fontSize: "0.75rem", color: "#a66bff", fontWeight: 700, marginBottom: "6px" }}>
                  {guide.category} · {guide.readTime}
                </div>
                <div style={{ fontWeight: 700, fontSize: "0.95rem", lineHeight: 1.4 }}>{guide.title} →</div>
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
            maxWidth: "880px",
            margin: "0 auto",
            display: "flex",
            flexWrap: "wrap",
            gap: "14px",
            justifyContent: "space-between",
          }}
        >
          <span>GetYourThumbnail · Free Creator Guides</span>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "14px" }}>
            <Link href="/" style={{ color: "#c9bfe0", textDecoration: "none" }}>
              Home
            </Link>
            <Link href="/learn" style={{ color: "#c9bfe0", textDecoration: "none" }}>
              Learn Hub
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

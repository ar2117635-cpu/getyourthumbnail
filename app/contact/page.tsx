import Link from "next/link";
import { buildPageMetadata } from "@/lib/seo";

export const metadata = buildPageMetadata({
  title: "Contact Us",
  description:
    "Contact the GetYourThumbnail support team for technical help, feedback, or tool suggestions.",
  path: "/contact",
});

export default function ContactPage() {
  return (
    <main
      style={{
        maxWidth: "900px",
        margin: "0 auto",
        padding: "40px 20px",
        fontFamily: "Arial, sans-serif",
        lineHeight: 1.8,
      }}
    >
      <p>
        <Link href="/">← Back to GetYourThumbnail</Link>
      </p>

      <h1>Contact Us</h1>

      <p>
        Thank you for visiting GetYourThumbnail. We value your feedback and are
        happy to hear from you.
      </p>

      <h2>Get in Touch</h2>

      <p>
        If you have questions about our tools, need technical support, or want
        to share suggestions, you can contact our team by email.
      </p>

      <p>
        Email:{" "}
        <a href="mailto:support@getyourthumbnail.com">
          support@getyourthumbnail.com
        </a>
      </p>

      <h2>Feedback and Support</h2>

      <p>
        Please include a clear description of your question or issue so we can
        understand how to help.
      </p>

      <p>We aim to review messages and respond as soon as possible.</p>

      <h2>Explore More</h2>

      <p>
        <Link href="/">GetYourThumbnail Studio</Link> ·{" "}
        <Link href="/free-ai-thumbnail-generator">Free AI Thumbnail Generator</Link> ·{" "}
        <Link href="/learn">Creator Guides</Link> ·{" "}
        <Link href="/about">About</Link> ·{" "}
        <Link href="/privacy-policy">Privacy Policy</Link> ·{" "}
        <Link href="/terms">Terms</Link>
      </p>
    </main>
  );
}

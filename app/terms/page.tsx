import Link from "next/link";
import { buildPageMetadata } from "@/lib/seo";

export const metadata = buildPageMetadata({
  title: "Terms and Conditions",
  description:
    "Review the GetYourThumbnail Terms and Conditions for acceptable use, user content responsibilities, AI-generated outputs, and service availability.",
  path: "/terms",
});

export default function TermsPage() {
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

      <h1>Terms and Conditions</h1>

      <p>Last updated: November 26, 2026</p>

      <p>
        Welcome to GetYourThumbnail. By accessing or using our website, you
        agree to these Terms and Conditions. If you do not agree, please do not
        use the website.
      </p>

      <h2>1. Use of Our Services</h2>
      <p>
        GetYourThumbnail provides creative tools for thumbnails, image
        enhancement, and video captions. Features may change, be limited, or
        become unavailable.
      </p>

      <h2>2. User Responsibilities</h2>
      <p>
        You are responsible for the content you upload or submit. You must have
        the necessary rights and permissions to use that content.
      </p>

      <h2>3. Prohibited Activities</h2>
      <ul>
        <li>Do not upload illegal or harmful content.</li>
        <li>Do not violate another person&apos;s copyright or privacy.</li>
        <li>Do not attempt to disrupt or damage the website.</li>
        <li>Do not misuse our tools or services.</li>
      </ul>

      <h2>4. AI-Generated Content</h2>
      <p>
        Some tools may use artificial intelligence to process submitted content
        or generate results. AI-generated results may be inaccurate or
        unsuitable. You should review all outputs before publishing or using
        them.
      </p>

      <h2>5. Intellectual Property</h2>
      <p>
        You retain responsibility for the content you submit. You must ensure
        that your use of generated or processed content complies with applicable
        laws and third-party rights. Website branding, software, and original
        website materials may be protected by intellectual property laws.
      </p>

      <h2>6. Third-Party Services</h2>
      <p>
        Certain features may rely on third-party providers. Their services may
        be subject to separate terms and policies.
      </p>

      <h2>7. Service Availability</h2>
      <p>
        We aim to keep the website available but do not guarantee uninterrupted
        access or error-free operation.
      </p>

      <h2>8. Limitation of Liability</h2>
      <p>
        To the extent permitted by applicable law, GetYourThumbnail is not
        responsible for indirect losses arising from the use or inability to use
        the website.
      </p>

      <h2>9. Changes to These Terms</h2>
      <p>
        We may update these Terms from time to time. Changes will be published
        on this page.
      </p>

      <h2>10. Contact Us</h2>
      <p>
        For questions about these Terms, visit our{" "}
        <Link href="/contact">Contact Us</Link> page, browse our{" "}
        <Link href="/learn">Creator Guides</Link>, or review our{" "}
        <Link href="/privacy-policy">Privacy Policy</Link>.
      </p>
    </main>
  );
}

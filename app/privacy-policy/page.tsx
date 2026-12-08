import Link from "next/link";
import { buildPageMetadata } from "@/lib/seo";

export const metadata = buildPageMetadata({
  title: "Privacy Policy",
  description:
    "Read the GetYourThumbnail Privacy Policy covering uploaded media processing, third-party AI providers, cookies, data retention, and user choices.",
  path: "/privacy-policy",
});

export default function PrivacyPolicyPage() {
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

      <h1>Privacy Policy</h1>

      <p>Last updated: November 26, 2026</p>

      <p>
        Welcome to GetYourThumbnail. This Privacy Policy explains how
        information may be collected, used, and processed when you use our
        website and tools.
      </p>

      <h2>1. Information You Provide</h2>
      <p>
        You may provide information such as images, videos, text, and other
        content when using our creative tools. Please do not upload confidential
        or sensitive information.
      </p>

      <h2>2. How We Use Information</h2>
      <p>
        Information and content you submit may be processed to provide requested
        features, generate thumbnails, enhance images, create captions, maintain
        website security, and improve our services.
      </p>

      <h2>3. Third-Party Services</h2>
      <p>
        Our website may use third-party service providers, including hosting,
        cloud infrastructure, and AI processing services, to operate its
        features. These providers may process information as necessary to
        provide their services and under their applicable policies.
      </p>

      <h2>4. Cookies and Technical Information</h2>
      <p>
        Our website or service providers may use cookies and similar
        technologies, along with technical information such as browser type,
        device information, and usage data, for functionality, security, and
        performance.
      </p>

      <h2>5. Data Security</h2>
      <p>
        We take reasonable steps to protect information. However, no internet
        transmission or electronic storage method can be guaranteed to be
        completely secure.
      </p>

      <h2>6. Data Retention</h2>
      <p>
        Information may be retained for as long as necessary to provide
        services, meet operational requirements, and comply with applicable
        legal obligations. Retention may also depend on the third-party services
        used.
      </p>

      <h2>7. Children&apos;s Privacy</h2>
      <p>
        Our website is not intended for children under 13. We do not knowingly
        collect personal information from children under 13.
      </p>

      <h2>8. Your Choices</h2>
      <p>
        Do not upload content you do not have permission to use. You may stop
        using our services at any time.
      </p>

      <h2>9. Changes to This Policy</h2>
      <p>
        We may update this Privacy Policy from time to time. Updates will be
        published on this page.
      </p>

      <h2>10. Contact</h2>
      <p>
        For privacy-related questions, please visit our{" "}
        <Link href="/contact">Contact Us</Link> page, explore our{" "}
        <Link href="/learn">Creator Guides</Link>, or review our{" "}
        <Link href="/terms">Terms and Conditions</Link>.
      </p>
    </main>
  );
}

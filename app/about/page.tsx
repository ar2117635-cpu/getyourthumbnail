import Link from "next/link";
import { buildPageMetadata } from "@/lib/seo";

export const metadata = buildPageMetadata({
  title: "About GetYourThumbnail",
  description:
    "Learn about GetYourThumbnail, an AI creative workspace offering thumbnail generation, Real-ESRGAN image enhancement, 9:16 shorts, smart clips, and video transcription.",
  path: "/about",
});

export default function AboutPage() {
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

      <h1>About GetYourThumbnail</h1>

      <p>
        Welcome to GetYourThumbnail, an online creative platform designed to
        help content creators create and improve visual content.
      </p>

      <h2>What We Do</h2>
      <p>
        Our platform provides creative tools to help users work with thumbnails,
        images, short-form clips, and video captions.
      </p>

      <h2>Our Tools</h2>
      <ul>
        <li>
          <Link href="/">AI Thumbnail Studio &amp; AI Caption Studio</Link>
        </li>
        <li>
          <Link href="/enhancer">AI Image Enhancer (Real-ESRGAN)</Link>
        </li>
        <li>
          <Link href="/logo-maker">AI Logo Maker</Link>
        </li>
        <li>
          <Link href="/shorts">Video to Shorts (9:16)</Link>
        </li>
        <li>
          <Link href="/smart-clips">AI Smart Clips</Link>
        </li>
        <li>
          <Link href="/transcript">Video to Transcript</Link>
        </li>
        <li>
          <Link href="/free-ai-thumbnail-generator">Free AI Thumbnail Generator</Link>
        </li>
        <li>
          <Link href="/ai-youtube-thumbnail-maker">AI YouTube Thumbnail Maker</Link>
        </li>
        <li>
          <Link href="/gaming-thumbnail-maker">Gaming Thumbnail Maker</Link>
        </li>
        <li>
          <Link href="/video-to-thumbnail-generator">Video to Thumbnail Generator</Link>
        </li>
        <li>
          <Link href="/free-youtube-thumbnail-maker">Free YouTube Thumbnail Maker</Link>
        </li>
        <li>
          <Link href="/learn">Creator Guides &amp; Tutorials</Link>
        </li>
      </ul>

      <h2>Our Mission</h2>
      <p>
        Our mission is to make content creation easier and more accessible for
        creators, beginners, and businesses.
      </p>

      <h2>Contact Us</h2>
      <p>
        If you have questions, feedback, or suggestions, please visit our{" "}
        <Link href="/contact">Contact Us</Link> page or review our{" "}
        <Link href="/privacy-policy">Privacy Policy</Link> and{" "}
        <Link href="/terms">Terms and Conditions</Link>.
      </p>

      <p>Thank you for using GetYourThumbnail.</p>
    </main>
  );
}

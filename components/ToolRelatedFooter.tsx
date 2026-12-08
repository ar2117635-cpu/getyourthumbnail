import Link from "next/link";

interface ToolFooterLink {
  label: string;
  href: string;
  desc: string;
}

const RELATED_TOOL_LINKS: ToolFooterLink[] = [
  {
    label: "AI Thumbnail Studio",
    href: "/?tool=thumbnail",
    desc: "Generate 4 concepts & PNG covers",
  },
  {
    label: "Free AI Thumbnail Generator",
    href: "/free-ai-thumbnail-generator",
    desc: "16:9, 9:16 & 1:1 creator workflow",
  },
  {
    label: "AI Logo Maker",
    href: "/logo-maker",
    desc: "Generate brand logos + 1 free preview",
  },
  {
    label: "Image Enhancer (2x/4x)",
    href: "/enhancer",
    desc: "Browser Real-ESRGAN upscaling",
  },
  {
    label: "Video to Shorts (9:16)",
    href: "/shorts",
    desc: "Trim vertical 9:16 MP4 clips",
  },
  {
    label: "AI Smart Clips",
    href: "/smart-clips",
    desc: "Auto-detect & extract highlights",
  },
  {
    label: "Video to Transcript",
    href: "/transcript",
    desc: "Searchable transcript & SRT/TXT",
  },
];

const GUIDE_LINKS: Array<{ label: string; href: string }> = [
  { label: "Creator Guides Hub", href: "/learn" },
  {
    label: "Make YouTube Thumbnails Free with AI",
    href: "/learn/how-to-create-a-youtube-thumbnail-using-ai",
  },
  {
    label: "Extract Thumbnails from Videos",
    href: "/learn/how-to-extract-thumbnails-from-videos",
  },
  {
    label: "Best YouTube Thumbnail Size & Format",
    href: "/learn/best-youtube-thumbnail-size-and-format",
  },
  { label: "Gaming Thumbnail Maker", href: "/gaming-thumbnail-maker" },
  { label: "About", href: "/about" },
  { label: "Contact", href: "/contact" },
  { label: "Privacy", href: "/privacy-policy" },
];

export function ToolRelatedFooter({ currentPath }: { currentPath: string }) {
  const visibleTools = RELATED_TOOL_LINKS.filter((t) => t.href !== currentPath);

  return (
    <footer
      style={{
        marginTop: 28,
        background: "#151122",
        border: "1px solid #302741",
        borderRadius: 16,
        padding: 20,
        display: "grid",
        gap: 16,
      }}
    >
      <div>
        <h2 style={{ fontSize: 16, margin: "0 0 10px", color: "#f5f1ff" }}>
          More Free GetYourThumbnail Tools
        </h2>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(175px, 1fr))",
            gap: 10,
          }}
        >
          {visibleTools.map((tool) => (
            <Link
              key={tool.href}
              href={tool.href}
              style={{
                display: "block",
                background: "#1c172c",
                border: "1px solid #302741",
                borderRadius: 12,
                padding: "10px 12px",
                textDecoration: "none",
                color: "#f5f1ff",
              }}
            >
              <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 3 }}>
                {tool.label} →
              </div>
              <div style={{ fontSize: 12, color: "#a39bb7", lineHeight: 1.4 }}>
                {tool.desc}
              </div>
            </Link>
          ))}
        </div>
      </div>

      <nav
        aria-label="Creator Guides and Info"
        style={{
          borderTop: "1px solid #302741",
          paddingTop: 12,
          display: "flex",
          flexWrap: "wrap",
          gap: "8px 14px",
          fontSize: 12.5,
        }}
      >
        {GUIDE_LINKS.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            style={{ color: "#c9bfe0", textDecoration: "none" }}
          >
            {item.label}
          </Link>
        ))}
      </nav>
    </footer>
  );
}

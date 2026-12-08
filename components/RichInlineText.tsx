import Link from "next/link";

const INLINE_LINK_PATTERN = /\[([^\]]+)\]\((\/[^)\s]+)\)/g;

/**
 * Renders plain prose containing Markdown-style internal links (`[label](/path)`)
 * as crawlable Next.js anchor links with zero external dependencies.
 */
export function RichInlineText({
  text,
  linkColor = "#c8a2ff",
}: {
  text: string;
  linkColor?: string;
}) {
  const parts: Array<string | { label: string; href: string; key: number }> = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyCounter = 0;

  INLINE_LINK_PATTERN.lastIndex = 0;
  while ((match = INLINE_LINK_PATTERN.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    parts.push({
      label: match[1],
      href: match[2],
      key: keyCounter++,
    });
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }

  return (
    <>
      {parts.map((part, idx) => {
        if (typeof part === "string") {
          return <span key={idx}>{part}</span>;
        }
        return (
          <Link
            key={`lnk-${part.key}-${idx}`}
            href={part.href}
            style={{
              color: linkColor,
              textDecoration: "underline",
              textUnderlineOffset: "3px",
              fontWeight: 600,
            }}
          >
            {part.label}
          </Link>
        );
      })}
    </>
  );
}

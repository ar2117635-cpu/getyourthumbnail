import TestAiClient from "@/components/TestAiClient";
import { buildPageMetadata } from "@/lib/seo";

export const metadata = buildPageMetadata({
  title: "AI Concept Test Studio",
  description: "Internal testing workspace for AI thumbnail concepts.",
  path: "/test-ai",
  noIndex: true,
});

export default function TestAiPage() {
  return <TestAiClient />;
}

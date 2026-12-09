export type LogoPackageId = "free" | "starter" | "creator" | "business_pro";

export type LogoPackageConfig = {
  id: LogoPackageId;
  name: string;
  priceUsdLabel: string;
  priceCents: number;
  currency: "USD";
  credits: number;
  isFree: boolean;
  allowsCleanDownload: boolean;
  allowsCommercialUse: boolean;
  maxVariationsPerConcept: number;
  resolutionWidth: number;
  resolutionHeight: number;
  resolutionLabel: string;
  transparentRequestedNote: string;
  commercialTerms: string;
  features: string[];
  badge?: string;
};

export type FamPayInrPackage = {
  id: Exclude<LogoPackageId, "free">;
  name: string;
  priceInr: number;
  priceInrLabel: string;
  intendedCredits: number;
  summary: string;
};

/**
 * Standalone INR package options for personal FamPay UPI QR (kept separate from USD Stripe tiers).
 * Automatic verification is unavailable; paid activation stays disabled until independently verified.
 */
export const FAMPAY_INR_PACKAGES: FamPayInrPackage[] = [
  {
    id: "starter",
    name: "STARTER (INR)",
    priceInr: 99,
    priceInrLabel: "₹99",
    intendedCredits: 3,
    summary: "3 logo concepts · Standard resolution (Pending verification)",
  },
  {
    id: "creator",
    name: "CREATOR (INR)",
    priceInr: 199,
    priceInrLabel: "₹199",
    intendedCredits: 10,
    summary: "10 logo concepts · Commercial terms (Pending verification)",
  },
  {
    id: "business_pro",
    name: "BUSINESS PRO (INR)",
    priceInr: 399,
    priceInrLabel: "₹399",
    intendedCredits: 25,
    summary: "25 logo concepts · High-res PNG + variations (Pending verification)",
  },
];

/**
 * Personal FamPay UPI QR configuration.
 * QR image is stored bit-for-bit unmodified at /payments/fampay-qr.jpg.
 * UPI ID independently decoded from that QR using jsQR + ZXing.
 */
export const FAMPAY_UPI_CONFIG = {
  providerLabel: "Personal FamPay UPI QR",
  qrImagePath: "/payments/fampay-qr.jpg",
  verifiedUpiId: "anmol252007@fam",
  automaticVerificationAvailable: false,
  qrPolarityWarning:
    "Dual-polarity QR apps (Google Pay, PhonePe, Paytm, FamApp) scan this dark-theme QR as upi://pay?pa=anmol252007@fam, whereas strict dark-on-light-only scanners can fail. If your app cannot scan it, copy the verified UPI ID instead.",
} as const;

export const LOGO_PACKAGES: Record<LogoPackageId, LogoPackageConfig> = {
  free: {
    id: "free",
    name: "FREE PREVIEW",
    priceUsdLabel: "$0",
    priceCents: 0,
    currency: "USD",
    credits: 1,
    isFree: true,
    allowsCleanDownload: false,
    allowsCommercialUse: false,
    maxVariationsPerConcept: 0,
    resolutionWidth: 512,
    resolutionHeight: 512,
    resolutionLabel: "Preview-only 512×512 PNG",
    transparentRequestedNote: "Transparent export requires a supported paid workflow.",
    commercialTerms: "No commercial-use package. Personal on-screen preview only.",
    features: [
      "1 preview",
      "Limited download access",
      "No commercial-use package",
    ],
  },
  starter: {
    id: "starter",
    name: "STARTER",
    priceUsdLabel: "$0.99",
    priceCents: 99,
    currency: "USD",
    credits: 3,
    isFree: false,
    allowsCleanDownload: true,
    allowsCommercialUse: false,
    maxVariationsPerConcept: 0,
    resolutionWidth: 1024,
    resolutionHeight: 1024,
    resolutionLabel: "1024×1024 Standard resolution PNG",
    transparentRequestedNote: "Standard solid white/black/custom background PNG.",
    commercialTerms: "Personal & creator channel use; no resale or client-transfer license.",
    features: [
      "3 logo concepts",
      "3 downloads",
      "Standard resolution",
    ],
    badge: "Introductory Pricing",
  },
  creator: {
    id: "creator",
    name: "CREATOR",
    priceUsdLabel: "$1.99",
    priceCents: 199,
    currency: "USD",
    credits: 10,
    isFree: false,
    allowsCleanDownload: true,
    allowsCommercialUse: true,
    maxVariationsPerConcept: 2,
    resolutionWidth: 1024,
    resolutionHeight: 1024,
    resolutionLabel: "1024×1024 PNG + 2 variations",
    transparentRequestedNote:
      "Transparent PNG download, only if supported (current FLUX.2 engine outputs solid backgrounds cleanly).",
    commercialTerms:
      "Commercial-use terms: Full right to use downloaded logos on monetized YouTube channels, merchandise, websites, and apps. Resale of unedited logo templates is prohibited.",
    features: [
      "10 logo concepts",
      "Transparent PNG download, only if supported",
      "2 additional variations",
      "Commercial-use terms displayed clearly",
    ],
    badge: "Most Popular · Intro",
  },
  business_pro: {
    id: "business_pro",
    name: "BUSINESS PRO",
    priceUsdLabel: "$3.99",
    priceCents: 399,
    currency: "USD",
    credits: 25,
    isFree: false,
    allowsCleanDownload: true,
    allowsCommercialUse: true,
    maxVariationsPerConcept: 5,
    resolutionWidth: 1024,
    resolutionHeight: 1024,
    resolutionLabel: "1024×1024 High-resolution PNG (upscalable 4x in Enhancer)",
    transparentRequestedNote:
      "Transparent background, only if supported (current FLUX.2 engine outputs opaque solid-background PNGs cleanly).",
    commercialTerms:
      "Commercial-use terms: Worldwide commercial rights for client branding, company trademarks/marketing assets, merchandise, and digital products.",
    features: [
      "25 logo concepts",
      "High-resolution PNG",
      "Multiple variations",
      "Transparent background, only if supported",
      "Commercial-use terms displayed clearly",
    ],
    badge: "Introductory Pricing",
  },
};

export const LOGO_PACKAGE_LIST: LogoPackageConfig[] = [
  LOGO_PACKAGES.free,
  LOGO_PACKAGES.starter,
  LOGO_PACKAGES.creator,
  LOGO_PACKAGES.business_pro,
];

export const LOGO_INDUSTRIES = [
  "Gaming",
  "YouTube",
  "Business",
  "Technology",
  "Education",
  "Food",
  "Fashion",
  "Fitness",
  "Devotional",
  "Personal Brand",
  "Other",
] as const;

export type LogoIndustry = (typeof LOGO_INDUSTRIES)[number];

export const LOGO_STYLES = [
  "Minimalist",
  "3D",
  "Mascot",
  "Modern",
  "Luxury",
  "Abstract",
  "Lettermark",
  "Emblem",
  "Wordmark",
] as const;

export type LogoStyle = (typeof LOGO_STYLES)[number];

export const LOGO_BACKGROUNDS = ["transparent", "white", "black", "custom"] as const;
export type LogoBackground = (typeof LOGO_BACKGROUNDS)[number];

/**
 * Cloudflare FLUX.2 Klein 4B produces opaque RGB PNGs without native RGBA alpha masks.
 * We expose this flag honestly in both API responses and UI controls.
 */
export const TRANSPARENT_PNG_SUPPORTED = false;

export const COLOR_PRESETS: Array<{ label: string; value: string; hex: string }> = [
  { label: "Purple & Electric Blue", value: "purple and electric blue", hex: "#a66bff" },
  { label: "Gold & Obsidian Black", value: "metallic gold and charcoal black", hex: "#eab308" },
  { label: "Crimson & White", value: "crimson red and crisp white", hex: "#ef4444" },
  { label: "Emerald & Slate", value: "emerald green and slate", hex: "#10b981" },
  { label: "Cyan & Midnight Navy", value: "cyan and midnight navy", hex: "#06b6d4" },
  { label: "Monochrome Black & White", value: "high-contrast black and white", hex: "#f5f1ff" },
];

export type ValidatedLogoInput = {
  brandName: string;
  description: string;
  industry: LogoIndustry;
  style: LogoStyle;
  colors: string;
  background: LogoBackground;
  customBackgroundColor: string;
  mode: "generate" | "variation";
  variationNote: string;
};

export function validateLogoInput(
  body: Record<string, unknown>
): { ok: true; value: ValidatedLogoInput } | { ok: false; error: string } {
  const brandName =
    typeof body.brandName === "string" ? body.brandName.trim().replace(/\s+/g, " ") : "";
  const description =
    typeof body.description === "string" ? body.description.trim().replace(/\s+/g, " ") : "";
  const industry = typeof body.industry === "string" ? body.industry.trim() : "";
  const style = typeof body.style === "string" ? body.style.trim() : "";
  const colors = typeof body.colors === "string" ? body.colors.trim().slice(0, 80) : "";
  const background = typeof body.background === "string" ? body.background.trim().toLowerCase() : "black";
  const customBackgroundColor =
    typeof body.customBackgroundColor === "string"
      ? body.customBackgroundColor.trim()
      : "#111827";
  const mode = body.mode === "variation" ? "variation" : "generate";
  const variationNote =
    typeof body.variationNote === "string"
      ? body.variationNote.trim().slice(0, 120)
      : "";

  if (!brandName || brandName.length < 2 || brandName.length > 50) {
    return {
      ok: false,
      error: "Brand, channel, or business name must be between 2 and 50 characters.",
    };
  }

  if (description.length > 260) {
    return {
      ok: false,
      error: "Short brand description must be 260 characters or fewer.",
    };
  }

  if (!LOGO_INDUSTRIES.includes(industry as LogoIndustry)) {
    return { ok: false, error: "Please select a valid industry." };
  }

  if (!LOGO_STYLES.includes(style as LogoStyle)) {
    return { ok: false, error: "Please select a valid logo style." };
  }

  if (!LOGO_BACKGROUNDS.includes(background as LogoBackground)) {
    return { ok: false, error: "Please select a valid background option." };
  }

  if (background === "custom" && !/^#[0-9a-fA-F]{6}$/.test(customBackgroundColor)) {
    return {
      ok: false,
      error: "Custom background color must be a valid 6-digit hex code (e.g. #111827).",
    };
  }

  return {
    ok: true,
    value: {
      brandName,
      description,
      industry: industry as LogoIndustry,
      style: style as LogoStyle,
      colors: colors || "purple and electric blue",
      background: background as LogoBackground,
      customBackgroundColor,
      mode,
      variationNote,
    },
  };
}

export function buildProfessionalLogoPrompt(input: ValidatedLogoInput): string {
  const safeBrand = input.brandName.replace(/["`]/g, "");
  const backgroundClause =
    input.background === "white"
      ? "isolated cleanly on a flat pure solid white (#FFFFFF) studio backdrop with zero shadows on edges"
      : input.background === "black"
        ? "isolated cleanly on a flat pure solid jet black (#050509) studio backdrop"
        : input.background === "custom"
          ? `isolated cleanly on a flat solid ${input.customBackgroundColor} studio backdrop`
          : "isolated cleanly on a uniform flat solid white (#FFFFFF) cutout-ready studio backdrop";

  const textDirective =
    input.style === "Wordmark"
      ? `Clean vector typography wordmark spelling exact text "${safeBrand}" cleanly centered, zero extra tagline words, zero typos.`
      : input.style === "Lettermark"
        ? `Clean geometric monogram lettermark symbol inspired by "${safeBrand}", centered icon mark without extra small text.`
        : `Centered scalable icon emblem logo mark for "${safeBrand}" without garbled small subtext or random words.`;

  const variationDirective =
    input.mode === "variation"
      ? `Create a fresh alternate visual composition${input.variationNote ? ` emphasizing: ${input.variationNote}` : ""}.`
      : "";

  return [
    `Professional commercial brand logo design for "${safeBrand}" in the ${input.industry} industry.`,
    `Style: ${input.style} vector-grade branding.`,
    input.description ? `Brand focus: ${input.description}.` : "",
    `Primary color palette: ${input.colors}.`,
    `Background: ${backgroundClause}.`,
    textDirective,
    variationDirective,
    "Symmetrical balanced silhouette, crisp high-contrast shapes, scalable at favicon and banner sizes.",
    "Flat vector emblem presentation, NOT a 3D paper card mockup, NOT a storefront sign, NO watermarks, NO tiny unreadable clutter, NO random decorative shapes.",
  ]
    .filter(Boolean)
    .join(" ")
    .slice(0, 1800);
}

/**
 * Detect actual image magic bytes returned by Cloudflare Workers AI (PNG, JPEG, or WebP).
 */
export function detectGeneratedImageFormat(bytes: Buffer): {
  mimeType: "image/png" | "image/jpeg" | "image/webp";
  extension: "png" | "jpg" | "webp";
} | null {
  if (
    bytes.length >= 24 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    return { mimeType: "image/png", extension: "png" };
  }

  if (bytes.length >= 16 && bytes[0] === 0xff && bytes[1] === 0xd8) {
    return { mimeType: "image/jpeg", extension: "jpg" };
  }

  if (
    bytes.length >= 16 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return { mimeType: "image/webp", extension: "webp" };
  }

  return null;
}

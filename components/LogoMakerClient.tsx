"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  COLOR_PRESETS,
  FAMPAY_INR_PACKAGES,
  FAMPAY_UPI_CONFIG,
  LOGO_BACKGROUNDS,
  LOGO_INDUSTRIES,
  LOGO_PACKAGE_LIST,
  LOGO_STYLES,
  type FamPayInrPackage,
  type LogoBackground,
  type LogoIndustry,
  type LogoPackageConfig,
  type LogoPackageId,
  type LogoStyle,
  TRANSPARENT_PNG_SUPPORTED,
} from "@/lib/logoPackages";
import type { PurchaseRecord } from "@/lib/logoStore";
import { supabase } from "@/lib/supabase";
import { ToolRelatedFooter } from "@/components/ToolRelatedFooter";

type GeneratedLogoItem = {
  assetId: string;
  brandName: string;
  industry: LogoIndustry;
  style: LogoStyle;
  background: LogoBackground;
  packageTier: LogoPackageId;
  previewOnly: boolean;
  downloadable: boolean;
  commercialUse: boolean;
  commercialTerms: string;
  width: number;
  height: number;
  previewDataUrl: string;
  downloadUrl: string | null;
  backgroundNotice: string | null;
  createdAt: string;
};

type EntitlementApiResponse = {
  success?: boolean;
  packages?: LogoPackageConfig[];
  transparentPngSupported?: boolean;
  persistenceMode?: "supabase" | "cookie-preview";
  databaseConfigured?: boolean;
  paymentConfigured?: boolean;
  paidCheckoutEnabled?: boolean;
  missingConfiguration?: string[];
  authenticated?: boolean;
  userEmail?: string | null;
  activePackage?: LogoPackageId;
  freePreviewCreditsRemaining?: number;
  paidCreditsRemaining?: number;
  totalCreditsRemaining?: number;
  purchases?: PurchaseRecord[];
};

const FAQS = [
  {
    q: "How many free logos can I preview before buying a package?",
    a: "Every visitor receives 1 Free Preview ($0) to test prompt concepts on-screen. Clean 1024×1024 downloads, extra logo variations, and commercial rights unlock with verified paid USD packages once checkout is enabled.",
  },
  {
    q: "Are the USD logo packages one-time purchases or subscriptions?",
    a: "All introductory USD packages (Starter $0.99, Creator $1.99, and Business Pro $3.99) are one-time Stripe USD purchases with no recurring subscription fees.",
  },
  {
    q: "Do exported logos support transparent PNG backgrounds?",
    a: "The current FLUX.2 Klein 4B image engine renders opaque studio-backdrop PNGs (`White`, `Black`, or `Custom` hex backgrounds). Selecting Transparent prepares a flat solid cutout-ready backdrop, and true alpha transparency is only shown where natively supported.",
  },
  {
    q: "Are unused or failed generation credits refunded automatically?",
    a: "Yes. Server validation deducts a credit only right before upstream image generation and automatically refunds that credit if image generation fails.",
  },
];

export default function LogoMakerClient() {
  const [brandName, setBrandName] = useState("");
  const [description, setDescription] = useState("");
  const [industry, setIndustry] = useState<LogoIndustry>("YouTube");
  const [style, setStyle] = useState<LogoStyle>("Modern");
  const [colors, setColors] = useState(COLOR_PRESETS[0].value);
  const [background, setBackground] = useState<LogoBackground>("black");
  const [customBackgroundColor, setCustomBackgroundColor] = useState("#111827");
  const [variationNote, setVariationNote] = useState("");

  const [packages, setPackages] = useState<LogoPackageConfig[]>(LOGO_PACKAGE_LIST);
  const [freeCredits, setFreeCredits] = useState<number>(1);
  const [paidCredits, setPaidCredits] = useState<number>(0);
  const [activePackage, setActivePackage] = useState<LogoPackageId>("free");
  const [paidCheckoutEnabled, setPaidCheckoutEnabled] = useState(false);
  const [databaseConfigured, setDatabaseConfigured] = useState(false);
  const [paymentConfigured, setPaymentConfigured] = useState(false);
  const [missingConfig, setMissingConfig] = useState<string[]>([]);
  const [authenticated, setAuthenticated] = useState(false);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [purchases, setPurchases] = useState<PurchaseRecord[]>([]);

  const [authEmailInput, setAuthEmailInput] = useState("");
  const [authStatus, setAuthStatus] = useState("");
  const [fampayPackages, setFampayPackages] = useState<FamPayInrPackage[]>(FAMPAY_INR_PACKAGES);
  const [selectedInrPkg, setSelectedInrPkg] = useState<Exclude<LogoPackageId, "free">>("starter");
  const [upiOrderId, setUpiOrderId] = useState("GYT-UPI-1001");
  const [upiUtr, setUpiUtr] = useState("");
  const [upiCopied, setUpiCopied] = useState(false);
  const [upiSubmitting, setUpiSubmitting] = useState(false);
  const [upiPendingNotice, setUpiPendingNotice] = useState<{
    status: "pending" | "error";
    text: string;
  } | null>(null);
  const [checkoutBanner, setCheckoutBanner] = useState<{
    tone: "info" | "success" | "error";
    text: string;
  } | null>(null);

  const [generating, setGenerating] = useState(false);
  const [generateError, setGenerateError] = useState("");
  const [generatedLogos, setGeneratedLogos] = useState<GeneratedLogoItem[]>([]);

  async function refreshEntitlements() {
    try {
      const res = await fetch("/api/logo-maker/entitlements", { cache: "no-store" });
      const data = (await res.json()) as EntitlementApiResponse;
      if (res.ok && data.success) {
        if (Array.isArray(data.packages)) setPackages(data.packages);
        if (Array.isArray((data as { fampayInrPackages?: FamPayInrPackage[] }).fampayInrPackages)) {
          setFampayPackages((data as { fampayInrPackages: FamPayInrPackage[] }).fampayInrPackages);
        }
        setFreeCredits(data.freePreviewCreditsRemaining ?? 0);
        setPaidCredits(data.paidCreditsRemaining ?? 0);
        setActivePackage(data.activePackage || "free");
        setPaidCheckoutEnabled(Boolean(data.paidCheckoutEnabled));
        setDatabaseConfigured(Boolean(data.databaseConfigured));
        setPaymentConfigured(Boolean(data.paymentConfigured));
        setMissingConfig(data.missingConfiguration || []);
        setAuthenticated(Boolean(data.authenticated));
        setUserEmail(data.userEmail || null);
        setPurchases(data.purchases || []);
      }
    } catch {
      // Keep safe defaults
    }
  }

  useEffect(() => {
    void refreshEntitlements();

    const params = new URLSearchParams(window.location.search);
    const checkoutState = params.get("checkout");
    const sessionId = params.get("session_id");

    if (checkoutState === "cancelled") {
      setCheckoutBanner({
        tone: "info",
        text: "Checkout was cancelled. No charge was completed and no credits were changed.",
      });
    } else if (checkoutState === "pending" && sessionId) {
      setCheckoutBanner({
        tone: "info",
        text: "Verifying your USD payment directly with Stripe...",
      });
      void (async () => {
        try {
          const r = await fetch("/api/logo-maker/verify-payment", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ sessionId }),
          });
          const data = await r.json();
          if (r.ok && data.success && data.status === "paid") {
            setCheckoutBanner({
              tone: "success",
              text: data.duplicate
                ? "Payment already confirmed earlier; credits are active in your wallet."
                : "Payment confirmed! Logo credits have been added to your account.",
            });
            await refreshEntitlements();
          } else if (data.status === "pending") {
            setCheckoutBanner({
              tone: "info",
              text: "Payment status is pending provider confirmation. Refresh once settled.",
            });
          } else {
            setCheckoutBanner({
              tone: "error",
              text: data.error || "Payment could not be verified.",
            });
          }
        } catch {
          setCheckoutBanner({
            tone: "error",
            text: "Unable to verify checkout status right now.",
          });
        }
      })();
    }
  }, []);

  async function handleGenerate(mode: "generate" | "variation") {
    setGenerateError("");
    if (brandName.trim().length < 2) {
      setGenerateError("Please enter your brand, channel, or business name (at least 2 characters).");
      return;
    }

    setGenerating(true);
    try {
      const res = await fetch("/api/logo-maker/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          brandName: brandName.trim(),
          description: description.trim(),
          industry,
          style,
          colors: colors.trim(),
          background,
          customBackgroundColor,
          mode,
          variationNote: mode === "variation" ? variationNote.trim() : "",
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        setGenerateError(data.error || "Logo generation failed.");
        await refreshEntitlements();
        return;
      }

      const item: GeneratedLogoItem = {
        assetId: data.assetId,
        brandName: data.brandName,
        industry: data.industry,
        style: data.style,
        background: data.background,
        packageTier: data.packageTier,
        previewOnly: Boolean(data.previewOnly),
        downloadable: Boolean(data.downloadable),
        commercialUse: Boolean(data.commercialUse),
        commercialTerms: data.commercialTerms,
        width: data.width,
        height: data.height,
        previewDataUrl: data.previewDataUrl,
        downloadUrl: data.downloadUrl,
        backgroundNotice: data.backgroundNotice || null,
        createdAt: new Date().toLocaleTimeString(),
      };

      setGeneratedLogos((prev) => [item, ...prev]);
      if (data.credits) {
        setFreeCredits(data.credits.freePreviewCreditsRemaining);
        setPaidCredits(data.credits.paidCreditsRemaining);
      }
    } catch {
      setGenerateError("Network error while contacting logo generation server.");
    } finally {
      setGenerating(false);
    }
  }

  async function handleStartCheckout(packageId: Exclude<LogoPackageId, "free">) {
    setCheckoutBanner(null);
    if (!paidCheckoutEnabled) {
      setCheckoutBanner({
        tone: "info",
        text: "Checkout is currently disabled until Stripe USD merchant keys and Supabase persistence are configured.",
      });
      return;
    }

    try {
      const res = await fetch("/api/logo-maker/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ packageId }),
      });
      const data = await res.json();
      if (!res.ok || !data.checkoutUrl) {
        setCheckoutBanner({
          tone: "error",
          text: data.error || "Unable to initiate USD checkout.",
        });
        return;
      }
      window.location.href = data.checkoutUrl;
    } catch {
      setCheckoutBanner({
        tone: "error",
        text: "Failed to contact payment endpoint.",
      });
    }
  }

  async function handleCopyUpiId() {
    try {
      await navigator.clipboard.writeText(FAMPAY_UPI_CONFIG.verifiedUpiId);
      setUpiCopied(true);
      setTimeout(() => setUpiCopied(false), 2500);
    } catch {
      setUpiCopied(false);
    }
  }

  async function handleSubmitUpiReference(e: React.FormEvent) {
    e.preventDefault();
    setUpiPendingNotice(null);
    setUpiSubmitting(true);
    try {
      const res = await fetch("/api/logo-maker/upi-submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          packageId: selectedInrPkg,
          orderId: upiOrderId.trim(),
          utr: upiUtr.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setUpiPendingNotice({
          status: "error",
          text: data.error || "Unable to submit UPI reference.",
        });
        return;
      }
      setUpiPendingNotice({
        status: "pending",
        text: data.message,
      });
      setUpiUtr("");
      await refreshEntitlements();
    } catch {
      setUpiPendingNotice({
        status: "error",
        text: "Network error while submitting UPI reference.",
      });
    } finally {
      setUpiSubmitting(false);
    }
  }

  async function handleSendMagicLink(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase || !authEmailInput.trim()) return;
    setAuthStatus("Sending sign-in link...");
    const { error } = await supabase.auth.signInWithOtp({
      email: authEmailInput.trim(),
      options: { emailRedirectTo: `${window.location.origin}/logo-maker` },
    });
    setAuthStatus(
      error ? error.message : "Sign-in link sent. Open the email link on this browser."
    );
  }

  const totalCredits = freeCredits + paidCredits;
  const activePkgObj = packages.find((p) => p.id === activePackage) || LOGO_PACKAGE_LIST[0];
  const canGenerateVariations = paidCredits > 0 && activePkgObj.maxVariationsPerConcept > 0;

  return (
    <main style={styles.page}>
      <div style={styles.container}>
        {/* Top bar */}
        <header style={styles.topHeader}>
          <div style={{ display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
            <Link href="/" style={styles.back}>
              ← Back to GetYourThumbnail
            </Link>
            <span style={styles.eyebrow}>AI LOGO MAKER</span>
          </div>

          <div style={styles.creditBar}>
            <span style={styles.creditPill}>
              Package: <strong>{activePkgObj.name}</strong>
            </span>
            <span style={styles.creditPill}>
              Free Preview: <strong>{freeCredits}</strong>
            </span>
            <span style={styles.creditPill}>
              Paid Credits: <strong>{paidCredits}</strong>
            </span>
          </div>
        </header>

        {/* Hero */}
        <section style={styles.heroPanel}>
          <h1 style={styles.h1}>AI Logo Maker for Creators &amp; Brands</h1>
          <p style={styles.lead}>
            Create clean brand emblems, gaming mascots, minimalist monograms, and modern YouTube
            channel logos right in your browser. Start with 1 Free Preview ($0) and compare
            transparent USD one-time packages below.
          </p>
          <div style={styles.navPills}>
            <a href="#studio" style={styles.primaryBtn}>
              ✦ Create Logo Now
            </a>
            <a href="#pricing" style={styles.secondaryBtn}>
              View Introductory USD Packages ($0 – $3.99)
            </a>
            <Link href="/?tool=thumbnail" style={styles.secondaryBtn}>
              Open Thumbnail Studio
            </Link>
          </div>
        </section>

        {checkoutBanner && (
          <div
            role="status"
            style={{
              ...styles.panel,
              borderColor:
                checkoutBanner.tone === "success"
                  ? "#22c55e"
                  : checkoutBanner.tone === "error"
                    ? "#f43f5e"
                    : "#62a9ff",
              background:
                checkoutBanner.tone === "success"
                  ? "rgba(34,197,94,0.12)"
                  : checkoutBanner.tone === "error"
                    ? "rgba(244,63,94,0.12)"
                    : "rgba(98,169,255,0.12)",
            }}
          >
            {checkoutBanner.text}
          </div>
        )}

        {/* Studio Grid */}
        <section id="studio" style={styles.studioGrid}>
          {/* Left Form */}
          <div style={styles.panel}>
            <h2 style={styles.h2}>1. Brand &amp; Style Setup</h2>

            <div style={styles.fieldGroup}>
              <label htmlFor="logo-brand-name" style={styles.label}>
                Brand, Channel, or Business Name *
              </label>
              <input
                id="logo-brand-name"
                type="text"
                maxLength={50}
                value={brandName}
                onChange={(e) => setBrandName(e.target.value)}
                placeholder="e.g. PixelForge Gaming"
                style={styles.input}
              />
            </div>

            <div style={styles.fieldGroup}>
              <label htmlFor="logo-desc" style={styles.label}>
                Short Description (optional)
              </label>
              <textarea
                id="logo-desc"
                maxLength={260}
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="e.g. Competitive FPS creator channel focusing on clean cyberpunk visuals"
                style={styles.input}
              />
            </div>

            <div style={styles.twoCol}>
              <div style={styles.fieldGroup}>
                <label htmlFor="logo-industry" style={styles.label}>
                  Industry
                </label>
                <select
                  id="logo-industry"
                  value={industry}
                  onChange={(e) => setIndustry(e.target.value as LogoIndustry)}
                  style={styles.input}
                >
                  {LOGO_INDUSTRIES.map((ind) => (
                    <option key={ind} value={ind}>
                      {ind}
                    </option>
                  ))}
                </select>
              </div>

              <div style={styles.fieldGroup}>
                <label htmlFor="logo-colors" style={styles.label}>
                  Preferred Colors
                </label>
                <input
                  id="logo-colors"
                  type="text"
                  maxLength={80}
                  value={colors}
                  onChange={(e) => setColors(e.target.value)}
                  placeholder="e.g. purple and electric blue"
                  style={styles.input}
                />
              </div>
            </div>

            <div style={styles.chipRow}>
              {COLOR_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => setColors(preset.value)}
                  style={{
                    ...styles.colorChip,
                    borderColor: colors === preset.value ? "#a66bff" : "#302741",
                  }}
                >
                  <span
                    aria-hidden="true"
                    style={{
                      width: 10,
                      height: 10,
                      borderRadius: 99,
                      background: preset.hex,
                      display: "inline-block",
                    }}
                  />
                  {preset.label}
                </button>
              ))}
            </div>

            <div style={styles.fieldGroup}>
              <span style={styles.label}>Logo Style</span>
              <div style={styles.styleGrid}>
                {LOGO_STYLES.map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStyle(st)}
                    style={{
                      ...styles.choiceBtn,
                      ...(style === st ? styles.choiceBtnActive : {}),
                    }}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            <div style={styles.fieldGroup}>
              <span style={styles.label}>Background</span>
              <div style={styles.bgRow}>
                {LOGO_BACKGROUNDS.map((bg) => (
                  <button
                    key={bg}
                    type="button"
                    onClick={() => setBackground(bg)}
                    style={{
                      ...styles.choiceBtn,
                      ...(background === bg ? styles.choiceBtnActive : {}),
                      textTransform: "capitalize",
                    }}
                  >
                    {bg === "transparent" ? "Transparent (if supported)" : bg}
                  </button>
                ))}
              </div>

              {background === "transparent" && !TRANSPARENT_PNG_SUPPORTED && (
                <p style={styles.noticeNote}>
                  Honest engine note: FLUX.2 generates opaque RGB PNGs without native RGBA alpha
                  masks. Selecting Transparent renders a flat cutout-ready studio backdrop.
                </p>
              )}

              {background === "custom" && (
                <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 8 }}>
                  <input
                    type="color"
                    aria-label="Pick custom background color"
                    value={customBackgroundColor}
                    onChange={(e) => setCustomBackgroundColor(e.target.value)}
                    style={{ width: 42, height: 34, background: "transparent", border: "none" }}
                  />
                  <input
                    type="text"
                    aria-label="Custom background hex"
                    value={customBackgroundColor}
                    onChange={(e) => setCustomBackgroundColor(e.target.value)}
                    style={{ ...styles.input, maxWidth: 140 }}
                  />
                </div>
              )}
            </div>

            {canGenerateVariations && (
              <div style={styles.fieldGroup}>
                <label htmlFor="variation-note" style={styles.label}>
                  Variation Direction (optional)
                </label>
                <input
                  id="variation-note"
                  type="text"
                  maxLength={120}
                  value={variationNote}
                  onChange={(e) => setVariationNote(e.target.value)}
                  placeholder="e.g. sharper geometric edges, bolder emblem contrast"
                  style={styles.input}
                />
              </div>
            )}

            <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 14 }}>
              <button
                type="button"
                disabled={generating || totalCredits <= 0}
                onClick={() => void handleGenerate("generate")}
                style={{
                  ...styles.primaryBtn,
                  opacity: generating || totalCredits <= 0 ? 0.55 : 1,
                  cursor: generating || totalCredits <= 0 ? "not-allowed" : "pointer",
                }}
              >
                {generating
                  ? "Generating AI Logo..."
                  : totalCredits > 0
                    ? `✦ Generate Logo Concept (1 Credit)`
                    : "No Remaining Credits"}
              </button>

              <button
                type="button"
                disabled={generating || !canGenerateVariations || generatedLogos.length === 0}
                onClick={() => void handleGenerate("variation")}
                title={
                  canGenerateVariations
                    ? "Create an alternate variation (uses 1 paid credit)"
                    : "Variations unlock on Creator ($1.99) or Business Pro ($3.99)"
                }
                style={{
                  ...styles.secondaryBtn,
                  opacity:
                    generating || !canGenerateVariations || generatedLogos.length === 0
                      ? 0.45
                      : 1,
                }}
              >
                ↻ Create Variation {canGenerateVariations ? "" : "(Creator+)"}
              </button>
            </div>

            {generateError && (
              <p role="alert" style={styles.errorText}>
                {generateError}
              </p>
            )}
          </div>

          {/* Right Preview Gallery */}
          <div style={styles.panel}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
              <h2 style={styles.h2}>2. Logo Preview Gallery</h2>
              <span style={{ fontSize: 12, color: "#a39bb7" }}>
                {generatedLogos.length} {generatedLogos.length === 1 ? "concept" : "concepts"}
              </span>
            </div>

            {generatedLogos.length === 0 ? (
              <div style={styles.emptyGallery}>
                <p style={{ margin: "0 0 8px", fontWeight: 700, color: "#f5f1ff" }}>
                  No logo concepts generated yet
                </p>
                <p style={{ margin: 0, fontSize: 13, color: "#a39bb7", lineHeight: 1.6 }}>
                  Enter your brand name, select a style and color palette, and click{" "}
                  <strong>Generate Logo Concept</strong> to preview your design here. You start with{" "}
                  <strong>{freeCredits}</strong> Free Preview credit.
                </p>
              </div>
            ) : (
              <div style={styles.galleryGrid}>
                {generatedLogos.map((logo) => (
                  <article key={logo.assetId} style={styles.logoCard}>
                    <div style={styles.previewFrame}>
                      <img
                        src={logo.previewDataUrl}
                        alt={`${logo.brandName} ${logo.style} AI logo preview`}
                        style={styles.previewImg}
                      />
                      {logo.previewOnly && (
                        <span style={styles.previewWatermarkTag}>
                          FREE PREVIEW · Non-Commercial
                        </span>
                      )}
                    </div>

                    <div style={{ padding: 12, display: "grid", gap: 8 }}>
                      <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                        <strong style={{ fontSize: 14 }}>{logo.brandName}</strong>
                        <span style={styles.metaBadge}>
                          {logo.width}×{logo.height}
                        </span>
                      </div>
                      <div style={{ fontSize: 12, color: "#a39bb7" }}>
                        {logo.industry} · {logo.style} · {logo.background} bg
                      </div>
                      <div style={{ fontSize: 11.5, color: "#c9bfe0", lineHeight: 1.45 }}>
                        {logo.commercialTerms}
                      </div>

                      {logo.backgroundNotice && (
                        <div style={{ fontSize: 11.5, color: "#93c5fd", lineHeight: 1.45 }}>
                          {logo.backgroundNotice}
                        </div>
                      )}

                      {logo.downloadable && logo.downloadUrl ? (
                        <a
                          href={logo.downloadUrl}
                          download
                          style={styles.downloadBtn}
                        >
                          ↓ Download Purchased Logo
                        </a>
                      ) : (
                        <div style={styles.lockedDownloadBox}>
                          Full clean downloads require a verified paid package ($0.99 Starter,
                          $1.99 Creator, or $3.99 Business Pro).
                        </div>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Pricing Section (USD Stripe Checkout Only) */}
        <section id="pricing" style={styles.panel}>
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 12, marginBottom: 16 }}>
            <div>
              <h2 style={styles.h2}>USD Logo Packages (Introductory Pricing · Stripe Checkout)</h2>
              <p style={{ margin: 0, fontSize: 13.5, color: "#a39bb7" }}>
                One-time introductory USD packages processed strictly through verified Stripe
                Checkout. Credits grant only after payment confirmation.
              </p>
            </div>
            {!paidCheckoutEnabled && (
              <div style={styles.statusBanner}>
                Stripe USD Checkout Disabled: awaiting merchant &amp; DB config (
                {missingConfig.join(", ") || "Stripe & Supabase"})
              </div>
            )}
          </div>

          {databaseConfigured && !authenticated && supabase && (
            <form onSubmit={handleSendMagicLink} style={styles.authBox}>
              <strong style={{ fontSize: 13 }}>Sign in to manage paid credits &amp; history:</strong>
              <input
                type="email"
                required
                value={authEmailInput}
                onChange={(e) => setAuthEmailInput(e.target.value)}
                placeholder="you@example.com"
                style={{ ...styles.input, maxWidth: 260 }}
              />
              <button type="submit" style={styles.secondaryBtn}>
                Send Sign-In Link
              </button>
              {authStatus && <span style={{ fontSize: 12, color: "#c4b5fd" }}>{authStatus}</span>}
            </form>
          )}

          {authenticated && userEmail && (
            <p style={{ fontSize: 13, color: "#86efac", margin: "0 0 14px" }}>
              Signed in as {userEmail}
            </p>
          )}

          <div style={styles.pricingGrid}>
            {packages.map((pkg) => {
              const isPaid = !pkg.isFree;
              const disabled = isPaid && (!paidCheckoutEnabled || (databaseConfigured && !authenticated));
              return (
                <article
                  key={pkg.id}
                  style={{
                    ...styles.priceCard,
                    borderColor: pkg.badge ? "#a66bff" : "#302741",
                  }}
                >
                  <div>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                      <span style={{ fontSize: 12, fontWeight: 800, color: "#d4b5ff", letterSpacing: 0.6 }}>
                        {pkg.name}
                      </span>
                      {pkg.badge && <span style={styles.popularBadge}>{pkg.badge}</span>}
                    </div>
                    <div style={{ fontSize: 30, fontWeight: 800, margin: "8px 0 4px" }}>
                      {pkg.priceUsdLabel}
                      <span style={{ fontSize: 12, fontWeight: 500, color: "#a39bb7" }}> USD</span>
                    </div>
                    <div style={{ fontSize: 12, color: "#a39bb7", marginBottom: 12 }}>
                      {pkg.isFree ? "One-time preview" : "One-time purchase"}
                    </div>

                    <ul style={styles.featureList}>
                      {pkg.features.map((f) => (
                        <li key={f}>✓ {f}</li>
                      ))}
                    </ul>

                    <p style={{ fontSize: 11.5, color: "#c9bfe0", lineHeight: 1.5, marginTop: 10 }}>
                      {pkg.commercialTerms}
                    </p>
                  </div>

                  {pkg.isFree ? (
                    <a href="#studio" style={styles.secondaryBtnFull}>
                      Use Free Preview ({freeCredits} left)
                    </a>
                  ) : (
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() =>
                        void handleStartCheckout(pkg.id as Exclude<LogoPackageId, "free">)
                      }
                      style={{
                        ...styles.primaryBtnFull,
                        opacity: disabled ? 0.45 : 1,
                        cursor: disabled ? "not-allowed" : "pointer",
                      }}
                    >
                      {!paidCheckoutEnabled
                        ? `Stripe Checkout Unavailable (${pkg.priceUsdLabel} USD)`
                        : databaseConfigured && !authenticated
                          ? "Sign In to Buy"
                          : `Pay with Stripe — ${pkg.priceUsdLabel} USD`}
                    </button>
                  )}
                </article>
              );
            })}
          </div>
        </section>

        {/* Separate INR Option: Personal FamPay UPI QR */}
        <section id="fampay-upi-checkout" style={styles.panel}>
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 12, marginBottom: 14 }}>
            <div>
              <h2 style={styles.h2}>Separate INR Payment Option — Personal FamPay UPI QR</h2>
              <p style={{ margin: 0, fontSize: 13.5, color: "#a39bb7", lineHeight: 1.55 }}>
                Independent INR manual payment option kept completely separate from Stripe USD
                orders. Because personal FamPay accounts do not offer an official merchant API or
                webhook, submitted references remain <strong>Pending</strong> and grant{" "}
                <strong>0 automatic credits</strong>.
              </p>
            </div>
            <div style={styles.statusBanner}>
              Status Rule: Manual Pending Only · No Automatic Activation
            </div>
          </div>

          <div
            style={{
              background: "#110d1e",
              border: "1px solid #302741",
              borderRadius: 16,
              padding: 18,
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
              gap: 20,
              alignItems: "start",
            }}
          >
            {/* Unmodified Original FamPay QR Column */}
            <div style={{ display: "grid", gap: 10, justifyItems: "center", textAlign: "center" }}>
              <div
                style={{
                  background: "#090710",
                  border: "1px solid #302741",
                  borderRadius: 12,
                  padding: 12,
                }}
              >
                <img
                  src={FAMPAY_UPI_CONFIG.qrImagePath}
                  alt="Supplied personal FamPay UPI QR code"
                  style={{
                    width: 240,
                    maxWidth: "100%",
                    height: "auto",
                    display: "block",
                    objectFit: "contain",
                  }}
                />
              </div>
              <div style={{ fontSize: 12.5, color: "#ded6f0" }}>
                Verified UPI ID: <strong>{FAMPAY_UPI_CONFIG.verifiedUpiId}</strong>
              </div>
              <button
                type="button"
                onClick={() => void handleCopyUpiId()}
                style={styles.secondaryBtn}
              >
                {upiCopied
                  ? "✓ UPI ID Copied"
                  : `Copy UPI ID (${FAMPAY_UPI_CONFIG.verifiedUpiId})`}
              </button>
              <p style={{ margin: 0, fontSize: 11.5, color: "#fcd34d", lineHeight: 1.5, maxWidth: 300 }}>
                {FAMPAY_UPI_CONFIG.qrPolarityWarning}
              </p>
            </div>

            {/* Standalone INR Package Details + Pending Reference Submission Form */}
            <form onSubmit={handleSubmitUpiReference} style={{ display: "grid", gap: 12 }}>
              <div>
                <h3 style={{ margin: "0 0 6px", fontSize: 16 }}>
                  Scan &amp; Pay with Supported UPI App (Pending Verification)
                </h3>
                <p style={{ margin: 0, fontSize: 12.5, color: "#a39bb7", lineHeight: 1.55 }}>
                  1. Pick a standalone INR package below. 2. Open Google Pay, PhonePe, Paytm, BHIM,
                  or FamApp and scan the QR (or paste <code>{FAMPAY_UPI_CONFIG.verifiedUpiId}</code>
                  ). 3. Submit your Order ID and UTR reference.{" "}
                  {!databaseConfigured && (
                    <strong style={{ color: "#fda4af" }}>
                      Note: Supabase database is not connected, so submissions are NOT permanently
                      stored and paid credits remain disabled.
                    </strong>
                  )}
                </p>
              </div>

              <div style={styles.fieldGroup}>
                <label htmlFor="upi-pkg-select" style={styles.label}>
                  Standalone INR Package (Separate From Stripe USD)
                </label>
                <select
                  id="upi-pkg-select"
                  value={selectedInrPkg}
                  onChange={(e) =>
                    setSelectedInrPkg(e.target.value as Exclude<LogoPackageId, "free">)
                  }
                  style={styles.input}
                >
                  {fampayPackages.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} — Exact INR: {p.priceInrLabel} ({p.intendedCredits} credits after
                      verification)
                    </option>
                  ))}
                </select>
              </div>

              <div
                style={{
                  background: "rgba(166,107,255,0.12)",
                  border: "1px solid rgba(166,107,255,0.35)",
                  borderRadius: 10,
                  padding: "10px 12px",
                  fontSize: 13.5,
                  color: "#f5f1ff",
                }}
              >
                Exact INR Amount:{" "}
                <strong>
                  {(fampayPackages.find((p) => p.id === selectedInrPkg) || fampayPackages[0]).priceInrLabel}{" "}
                  INR
                </strong>{" "}
                <span style={{ color: "#a39bb7", fontSize: 12 }}>
                  · Status stays Pending (automatic verification unavailable)
                </span>
              </div>

              <div style={styles.twoCol}>
                <div style={styles.fieldGroup}>
                  <label htmlFor="upi-order-id" style={styles.label}>
                    Order ID *
                  </label>
                  <input
                    id="upi-order-id"
                    type="text"
                    required
                    maxLength={40}
                    value={upiOrderId}
                    onChange={(e) => setUpiOrderId(e.target.value)}
                    placeholder="GYT-UPI-1001"
                    style={styles.input}
                  />
                </div>

                <div style={styles.fieldGroup}>
                  <label htmlFor="upi-utr-ref" style={styles.label}>
                    Payment Reference / UTR *
                  </label>
                  <input
                    id="upi-utr-ref"
                    type="text"
                    required
                    maxLength={35}
                    value={upiUtr}
                    onChange={(e) => setUpiUtr(e.target.value)}
                    placeholder="12-digit UPI Ref / UTR"
                    style={styles.input}
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={upiSubmitting}
                style={{
                  ...styles.secondaryBtn,
                  borderColor: "#a66bff",
                }}
              >
                {upiSubmitting
                  ? "Submitting Reference..."
                  : "Submit Payment Reference (Status: Pending)"}
              </button>

              {upiPendingNotice && (
                <div
                  role="status"
                  style={{
                    fontSize: 12.5,
                    padding: "10px 12px",
                    borderRadius: 10,
                    border:
                      upiPendingNotice.status === "error"
                        ? "1px solid rgba(244,63,94,0.4)"
                        : "1px solid rgba(245,158,11,0.4)",
                    background:
                      upiPendingNotice.status === "error"
                        ? "rgba(244,63,94,0.12)"
                        : "rgba(245,158,11,0.12)",
                    color: upiPendingNotice.status === "error" ? "#fda4af" : "#fcd34d",
                    lineHeight: 1.5,
                  }}
                >
                  {upiPendingNotice.text}
                </div>
              )}
            </form>
          </div>
        </section>

        {/* Purchase History & Security Disclosure */}
        <section style={styles.panel}>
          <h2 style={styles.h2}>Purchase History &amp; Credit Ledger</h2>
          <p style={{ fontSize: 13, color: "#a39bb7", margin: "0 0 12px", lineHeight: 1.6 }}>
            Database persistence: <strong>{databaseConfigured ? "Connected (Supabase Postgres)" : "Not configured yet"}</strong>{" "}
            · USD Payment Gateway: <strong>{paymentConfigured ? "Configured (Stripe)" : "Disabled awaiting merchant keys"}</strong>.
            Credits are granted solely after server-side payment verification.
          </p>

          {purchases.length === 0 ? (
            <p style={{ margin: 0, fontSize: 13, color: "#a39bb7" }}>
              No confirmed paid transactions on this session. Free preview credits remaining:{" "}
              <strong>{freeCredits}</strong> · Paid credits remaining: <strong>{paidCredits}</strong>.
            </p>
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table style={styles.table}>
                <thead>
                  <tr>
                    <th>Package</th>
                    <th>Amount</th>
                    <th>Credits</th>
                    <th>Status</th>
                    <th>Date</th>
                  </tr>
                </thead>
                <tbody>
                  {purchases.map((tx) => (
                    <tr key={tx.id}>
                      <td>{tx.packageName}</td>
                      <td>
                        {tx.currency === "INR" ? "₹" : "$"}
                        {(tx.amountCents / 100).toFixed(tx.currency === "INR" ? 0 : 2)} {tx.currency}
                      </td>
                      <td>+{tx.creditsGranted}</td>
                      <td style={{ textTransform: "capitalize" }}>{tx.status}</td>
                      <td>{new Date(tx.createdAt).toLocaleDateString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* SEO FAQ Section */}
        <section style={styles.panel}>
          <h2 style={styles.h2}>Frequently Asked Questions</h2>
          <div style={{ display: "grid", gap: 12 }}>
            {FAQS.map((item) => (
              <article key={item.q} style={styles.faqItem}>
                <h3 style={{ margin: "0 0 6px", fontSize: 15 }}>{item.q}</h3>
                <p style={{ margin: 0, fontSize: 13.5, color: "#a39bb7", lineHeight: 1.6 }}>
                  {item.a}
                </p>
              </article>
            ))}
          </div>
        </section>

        <ToolRelatedFooter currentPath="/logo-maker" />
      </div>
    </main>
  );
}

const styles: Record<string, React.CSSProperties> = {
  page: {
    minHeight: "100vh",
    background:
      "radial-gradient(960px 440px at 14% -4%, rgba(166,107,255,0.16), transparent 60%), radial-gradient(760px 380px at 88% 4%, rgba(98,169,255,0.12), transparent 55%), #0b0914",
    color: "#f5f1ff",
    padding: "24px 18px 64px",
    fontFamily: "var(--font-dm-sans), system-ui, -apple-system, sans-serif",
  },
  container: { maxWidth: 1120, margin: "0 auto", display: "grid", gap: 18 },
  topHeader: {
    display: "flex",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
  },
  back: { color: "#b89bff", textDecoration: "none", fontSize: 13.5, fontWeight: 600 },
  eyebrow: {
    display: "inline-block",
    padding: "4px 10px",
    borderRadius: 999,
    background: "rgba(166,107,255,0.14)",
    border: "1px solid rgba(166,107,255,0.4)",
    color: "#d8b4fe",
    fontSize: 11,
    fontWeight: 800,
    letterSpacing: 0.8,
  },
  creditBar: { display: "flex", flexWrap: "wrap", gap: 8 },
  creditPill: {
    background: "#151122",
    border: "1px solid #302741",
    borderRadius: 999,
    padding: "5px 12px",
    fontSize: 12.5,
    color: "#ded6f0",
  },
  heroPanel: {
    background: "linear-gradient(155deg, rgba(28, 23, 44, 0.94), rgba(16, 13, 28, 0.96))",
    border: "1px solid #302741",
    borderRadius: 20,
    padding: "26px 24px",
  },
  h1: {
    margin: "0 0 10px",
    fontSize: "clamp(1.75rem, 3.6vw, 2.45rem)",
    lineHeight: 1.15,
    letterSpacing: "-0.03em",
  },
  lead: {
    margin: "0 0 18px",
    maxWidth: "74ch",
    color: "#c9bfe0",
    fontSize: 15,
    lineHeight: 1.65,
  },
  navPills: { display: "flex", flexWrap: "wrap", gap: 10 },
  studioGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
    gap: 18,
    alignItems: "start",
  },
  panel: {
    background: "rgba(21, 17, 34, 0.92)",
    backdropFilter: "blur(10px)",
    border: "1px solid #302741",
    borderRadius: 18,
    padding: 20,
  },
  h2: { margin: "0 0 14px", fontSize: 18.5, letterSpacing: "-0.02em" },
  fieldGroup: { display: "grid", gap: 6, marginBottom: 12 },
  twoCol: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
    gap: 12,
  },
  label: { fontSize: 12.5, fontWeight: 700, color: "#d4cbe9" },
  input: {
    width: "100%",
    boxSizing: "border-box",
    background: "#0f0c1b",
    border: "1px solid #362c4d",
    borderRadius: 10,
    color: "#f5f1ff",
    padding: "10px 12px",
    fontSize: 13.5,
  },
  chipRow: { display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 12 },
  colorChip: {
    display: "inline-flex",
    alignItems: "center",
    gap: 6,
    background: "#1c172c",
    border: "1px solid #302741",
    color: "#ded6f0",
    borderRadius: 999,
    padding: "4px 10px",
    fontSize: 11.5,
    cursor: "pointer",
  },
  styleGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(98px, 1fr))",
    gap: 8,
  },
  bgRow: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(110px, 1fr))",
    gap: 8,
  },
  choiceBtn: {
    background: "#1c172c",
    border: "1px solid #302741",
    color: "#d4cbe9",
    borderRadius: 10,
    padding: "8px 10px",
    fontSize: 12.5,
    fontWeight: 600,
    cursor: "pointer",
    textAlign: "center",
  },
  choiceBtnActive: {
    borderColor: "#a66bff",
    background: "rgba(166,107,255,0.2)",
    color: "#ffffff",
  },
  noticeNote: {
    margin: "8px 0 0",
    fontSize: 12,
    color: "#93c5fd",
    background: "rgba(98,169,255,0.1)",
    borderRadius: 8,
    padding: "8px 10px",
    lineHeight: 1.5,
  },
  primaryBtn: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    background: "linear-gradient(135deg, #a66bff, #62a9ff)",
    color: "#0b0914",
    fontWeight: 800,
    border: "none",
    borderRadius: 11,
    padding: "11px 18px",
    fontSize: 13.5,
    textDecoration: "none",
  },
  secondaryBtn: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    background: "#1c172c",
    border: "1px solid #3c3152",
    color: "#f5f1ff",
    fontWeight: 600,
    borderRadius: 11,
    padding: "11px 16px",
    fontSize: 13.5,
    textDecoration: "none",
    cursor: "pointer",
  },
  primaryBtnFull: {
    width: "100%",
    background: "linear-gradient(135deg, #a66bff, #62a9ff)",
    color: "#0b0914",
    fontWeight: 800,
    border: "none",
    borderRadius: 10,
    padding: "10px 14px",
    fontSize: 13,
    marginTop: 12,
  },
  secondaryBtnFull: {
    display: "block",
    textAlign: "center",
    width: "100%",
    boxSizing: "border-box",
    background: "#1c172c",
    border: "1px solid #3c3152",
    color: "#f5f1ff",
    fontWeight: 700,
    borderRadius: 10,
    padding: "10px 14px",
    fontSize: 13,
    textDecoration: "none",
    marginTop: 12,
  },
  errorText: {
    marginTop: 12,
    fontSize: 13,
    color: "#fda4af",
    background: "rgba(244,63,94,0.12)",
    border: "1px solid rgba(244,63,94,0.35)",
    borderRadius: 10,
    padding: "10px 12px",
  },
  emptyGallery: {
    border: "1px dashed #3c3152",
    borderRadius: 14,
    padding: "36px 20px",
    textAlign: "center",
    background: "rgba(15,12,27,0.6)",
  },
  galleryGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
    gap: 12,
  },
  logoCard: {
    background: "#110d1e",
    border: "1px solid #302741",
    borderRadius: 14,
    overflow: "hidden",
  },
  previewFrame: {
    position: "relative",
    aspectRatio: "1 / 1",
    background: "#090710",
    display: "grid",
    placeItems: "center",
  },
  previewImg: { width: "100%", height: "100%", objectFit: "contain", display: "block" },
  previewWatermarkTag: {
    position: "absolute",
    bottom: 8,
    left: 8,
    right: 8,
    textAlign: "center",
    background: "rgba(11,9,20,0.82)",
    border: "1px solid rgba(166,107,255,0.4)",
    color: "#e9d5ff",
    fontSize: 11,
    fontWeight: 700,
    padding: "4px 8px",
    borderRadius: 8,
  },
  metaBadge: {
    fontSize: 11,
    color: "#93c5fd",
    background: "rgba(98,169,255,0.12)",
    padding: "2px 7px",
    borderRadius: 99,
  },
  downloadBtn: {
    display: "block",
    textAlign: "center",
    background: "linear-gradient(135deg, #22c55e, #16a34a)",
    color: "#07150d",
    fontWeight: 800,
    padding: "9px 12px",
    borderRadius: 9,
    textDecoration: "none",
    fontSize: 12.5,
  },
  lockedDownloadBox: {
    fontSize: 11.5,
    color: "#fda4af",
    background: "rgba(244,63,94,0.08)",
    border: "1px solid rgba(244,63,94,0.28)",
    borderRadius: 8,
    padding: "7px 9px",
    lineHeight: 1.45,
  },
  statusBanner: {
    fontSize: 12,
    color: "#fcd34d",
    background: "rgba(245,158,11,0.12)",
    border: "1px solid rgba(245,158,11,0.35)",
    borderRadius: 10,
    padding: "8px 12px",
  },
  authBox: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 10,
    marginBottom: 14,
    padding: 12,
    borderRadius: 12,
    background: "#1c172c",
    border: "1px solid #302741",
  },
  pricingGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(225px, 1fr))",
    gap: 14,
  },
  priceCard: {
    background: "#110d1e",
    border: "1px solid #302741",
    borderRadius: 16,
    padding: 18,
    display: "flex",
    flexDirection: "column",
    justifyContent: "space-between",
  },
  popularBadge: {
    fontSize: 10.5,
    fontWeight: 800,
    background: "rgba(166,107,255,0.2)",
    color: "#e9d5ff",
    border: "1px solid #a66bff",
    borderRadius: 99,
    padding: "2px 8px",
  },
  featureList: {
    margin: 0,
    padding: 0,
    listStyle: "none",
    display: "grid",
    gap: 7,
    fontSize: 13,
    color: "#ded6f0",
  },
  table: {
    width: "100%",
    borderCollapse: "collapse",
    fontSize: 13,
    textAlign: "left",
  },
  faqItem: {
    background: "#110d1e",
    border: "1px solid #302741",
    borderRadius: 12,
    padding: "14px 16px",
  },
};

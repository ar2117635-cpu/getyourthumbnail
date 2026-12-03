import { ImageResponse } from "next/og";

export const alt = "GetYourThumbnail — Free AI Creator Studio";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px",
          background:
            "linear-gradient(135deg, #0b0914 0%, #1b1332 55%, #2b1745 100%)",
          color: "#f5f1ff",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "14px",
            fontSize: 28,
            fontWeight: 700,
            color: "#d8b4fe",
          }}
        >
          <div
            style={{
              width: 24,
              height: 24,
              borderRadius: 6,
              background: "linear-gradient(135deg, #a66bff, #ec4899)",
            }}
          />
          <span>GetYourThumbnail</span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
          <div
            style={{
              fontSize: 60,
              fontWeight: 800,
              lineHeight: 1.1,
            }}
          >
            AI Thumbnail Maker, Shorts, Smart Clips &amp; Captions
          </div>
          <div style={{ fontSize: 28, color: "#c4b5fd", lineHeight: 1.4 }}>
            Create high-CTR thumbnails, upscale images in-browser, convert 9:16
            shorts, and transcribe videos.
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            fontSize: 22,
            color: "#a39bb7",
          }}
        >
          <span>getyourthumbnail-pi.vercel.app</span>
          <span>Free Creator Workspace</span>
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}

# GetYourThumbnail

A Next.js App Router creator studio for AI thumbnails, captions, browser image enhancement, vertical 9:16 shorts, AI smart clips, and video transcription.

## Features

- **Thumbnail Studio (`/`):** Extracts 2–6 video frames in the browser, analyzes them via Google Gemini (`gemini-3.5-flash-lite` on `/api/analyze`), and generates multi-aspect thumbnails (`16:9`, `9:16`, `1:1`, `4:5`, `4:3`) via Cloudflare Workers AI (`/api/generate-image`).
- **AI Caption Studio (`/`):** Chunked same-origin upload proxy (`/api/captions/upload-session` -> `/api/captions/upload-chunk`) bypassing browser CORS while staying within Vercel's 4.5 MB payload cap, generating editable `.srt` and `.vtt` subtitles via `/api/captions` (`gemini-3.8-flash`).
- **Video to Shorts (`/shorts`):** Browser-only single-thread FFmpeg.wasm (`@ffmpeg/core@0.12.9`) 1–60s trimming and 9:16 Center Crop / Blurred Background MP4 conversion with `ffprobe` + HTML5 playback verification.
- **AI Smart Clips (`/smart-clips`):** Token-bound shared Gemini file analysis (`/api/smart-clips`), editable start/end timestamps, AI engagement estimates, and browser FFmpeg MP4 clip export.
- **Video to Transcript (`/transcript`):** Token-bound shared Gemini transcription (`/api/transcript`) with a 20-minute (1,200s) MVP cap, optional timestamps, generic speaker labels (`Speaker 1`, `Speaker 2`), summary/topics, `MAX_TOKENS` incomplete warnings, and `.txt` / `.json` / `.srt` / `.vtt` exports.
- **Browser Image Enhancer (`/enhancer`):** Real-ESRGAN ONNX (`onnxruntime-web@1.31.1`) client upscaling (`2x`/`4x`), pixel-level adjustments, and optional `/api/enhance-image` cloud fallback.

## Platform & MVP Limits

- **Gemini Inline vs Files API:** Official Gemini API inline payload limit is 100 MB; Gemini Files API supports up to 2 GB per file (20 GB project storage, 48-hour retention). Vercel Serverless Functions enforce a 4.5 MB HTTP request/response cap (chunked uploads use 3 MiB chunks via `/api/captions/upload-chunk`).
- **Upload Cap vs Processing:** `/api/captions/upload-session` enforces a 300 MB upload ceiling; upload success does not guarantee AI completion under Gemini Free Tier rate/token limits.
- **Transcript Duration:** Enforces a 20-minute (1,200s) cap in UI and `/api/transcript` (relies on client-declared `videoDuration`; not tamper-proof server media probing).
- **Vercel Execution:** Fluid Compute Hobby allows up to 300s (`maxDuration`), while legacy/non-Fluid setups have tighter limits — verify your target deployment configuration.

## Setup & Run Locally

1. Install **Node.js 20+**.
2. Install dependencies:
   ```bash
   npm install
   ```
3. Copy `.env.example` to `.env.local` and configure keys:
   - `GEMINI_API_KEY` (Required for Gemini AI features)
   - `GEMINI_FILE_TOKEN_SECRET` (Recommended for HMAC token signing across API key rotations)
   - `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` (Required for `/api/generate-image` and `/api/enhance-image`)
   - `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` (Optional)
4. Verify and run:
   ```bash
   npm run typecheck
   npm run build
   npm run dev
   ```

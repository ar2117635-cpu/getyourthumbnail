import type { FaqEntry } from "@/lib/seo";

export type LandingSlug =
  | "free-ai-thumbnail-generator"
  | "ai-youtube-thumbnail-maker"
  | "gaming-thumbnail-maker"
  | "video-to-thumbnail-generator"
  | "free-youtube-thumbnail-maker";

export interface LandingFeatureCard {
  title: string;
  description: string;
}

export interface LandingWorkflowStep {
  step: string;
  title: string;
  detail: string;
}

export interface LandingLinkRef {
  label: string;
  href: string;
  description: string;
}

export interface SeoLandingPageData {
  slug: LandingSlug;
  path: `/${LandingSlug}`;
  metaTitle: string;
  metaDescription: string;
  keywords: string[];
  appName: string;
  eyebrow: string;
  h1: string;
  intro: string;
  primaryCtaLabel: string;
  primaryCtaHref: string;
  secondaryCtaLabel: string;
  secondaryCtaHref: string;
  highlights: string[];
  audienceNote: string;
  workflowTitle: string;
  workflowSteps: LandingWorkflowStep[];
  featuresTitle: string;
  features: LandingFeatureCard[];
  comparisonNoteTitle: string;
  comparisonBullets: string[];
  relatedPages: LandingLinkRef[];
  relatedGuides: LandingLinkRef[];
  faqs: FaqEntry[];
}

export const SEO_LANDING_PAGES: Record<LandingSlug, SeoLandingPageData> = {
  "free-ai-thumbnail-generator": {
    slug: "free-ai-thumbnail-generator",
    path: "/free-ai-thumbnail-generator",
    metaTitle: "Free AI Thumbnail Generator Online (No Watermark PNG)",
    metaDescription:
      "Create custom YouTube and social thumbnails online with our Free AI Thumbnail Generator. Sample local video frames or prompt concepts, choose 16:9, 9:16, or 1:1, and download crisp PNGs.",
    keywords: [
      "Free AI Thumbnail Generator",
      "AI Thumbnail Generator Online",
      "Free Thumbnail Maker Online",
      "YouTube Thumbnail Generator",
      "AI thumbnail PNG download",
    ],
    appName: "GetYourThumbnail Free AI Thumbnail Generator",
    eyebrow: "Free AI Thumbnail Generator",
    h1: "Free AI Thumbnail Generator Online",
    intro:
      "Generate scroll-stopping thumbnail concepts and high-resolution PNG exports in [Thumbnail Studio](/?tool=thumbnail). Start from a topic prompt or sample frames locally from your MP4, MOV, or WEBM video, then polish sharpness in our free [Image Enhancer](/enhancer).",
    primaryCtaLabel: "Launch Free AI Thumbnail Generator",
    primaryCtaHref: "/?tool=thumbnail",
    secondaryCtaLabel: "Upscale Image 4x Free",
    secondaryCtaHref: "/enhancer",
    highlights: [
      "4 creative directions per run: Action, Emotional Close-Up, Mystery, and Cinematic Poster",
      "Export in 16:9 widescreen, 9:16 Shorts vertical, or 1:1 square PNG",
      "Client-side frame sampling keeps large source videos on your device",
      "Free to use online with no watermark added to exported images",
    ],
    audienceNote:
      "Built for solo creators, educators, reviewers, and editors comparing AI vs manual speed—see our [AI vs manual thumbnail guide](/learn/ai-thumbnail-generator-vs-manual-design) for full workflow tips.",
    workflowTitle: "How the Free AI Thumbnail Generator Works",
    workflowSteps: [
      {
        step: "01",
        title: "Add a Video or Topic Prompt",
        detail:
          "Drop an MP4, MOV, or WEBM file into [Thumbnail Studio](/?tool=thumbnail) to capture local reference frames in your browser, or type your video title and main hook.",
      },
      {
        step: "02",
        title: "Pick From 4 AI Visual Concepts",
        detail:
          "GetYourThumbnail drafts four distinct angles—Action, Emotional Close-Up, Mystery, and Cinematic Poster—covered in our guide on [choosing the best thumbnail](/learn/how-to-choose-the-best-youtube-thumbnail).",
      },
      {
        step: "03",
        title: "Select Ratio & Export PNG",
        detail:
          "Choose 16:9 ([YouTube size specs](/learn/best-youtube-thumbnail-size-and-format)), 9:16 (Shorts cover), or 1:1, generate artwork, refine inside [Image Enhancer](/enhancer), and download PNG.",
      },
    ],
    featuresTitle: "What You Get in One Browser Workflow",
    features: [
      {
        title: "Zero Watermark PNG Downloads",
        description:
          "Download clean PNG assets ready for YouTube Studio upload, paired cleanly with our 2x/4x Real-ESRGAN [Image Enhancer](/enhancer) when you need sharper detail.",
      },
      {
        title: "Multi-Concept Creative Framing",
        description:
          "Instead of outputting one generic layout, [Thumbnail Studio](/?tool=thumbnail) suggests four contrasting visual stories tailored to your subject and video context.",
      },
      {
        title: "Privacy-Friendly Video Sampling",
        description:
          "When extracting reference frames in [Video to Thumbnail](/video-to-thumbnail-generator) mode, HTML5 canvas sampling runs locally without uploading full raw footage.",
      },
      {
        title: "Complete Creator Toolkit Next Door",
        description:
          "Turn the same video into 9:16 [Shorts clips](/shorts), [SRT/VTT captions](/?tool=captions), [AI Smart Clips](/smart-clips), or a full [Video to Transcript](/transcript).",
      },
    ],
    comparisonNoteTitle: "Best Practices Before You Publish",
    comparisonBullets: [
      "Upload final PNG or JPG files at 1280×720 or higher in 16:9—follow our [YouTube thumbnail size & format guide](/learn/best-youtube-thumbnail-size-and-format).",
      "Avoid putting crucial text or faces in the bottom-right timestamp corner—check [thumbnail design mistakes to avoid](/learn/youtube-thumbnail-design-mistakes-to-avoid).",
      "Compare your generated 16:9 design scaled down to phone width; strong subject separation beats crowded small badges.",
    ],
    relatedPages: [
      {
        label: "AI YouTube Thumbnail Maker",
        href: "/ai-youtube-thumbnail-maker",
        description: "Workflow tailored for YouTube 16:9 videos and Shorts covers.",
      },
      {
        label: "Free YouTube Thumbnail Maker",
        href: "/free-youtube-thumbnail-maker",
        description: "Create, upscale, and prep channel thumbnails at zero cost.",
      },
      {
        label: "Video to Thumbnail Generator",
        href: "/video-to-thumbnail-generator",
        description: "Sample real scenes from MP4, MOV, or WEBM footage first.",
      },
    ],
    relatedGuides: [
      {
        label: "How to Make YouTube Thumbnails for Free Using AI",
        href: "/learn/how-to-create-a-youtube-thumbnail-using-ai",
        description: "Step-by-step prompt, frame sampling, and free export guide.",
      },
      {
        label: "AI Thumbnail Generator vs Manual Design",
        href: "/learn/ai-thumbnail-generator-vs-manual-design",
        description: "When to use AI ideation vs manual layer tools—or combine both.",
      },
      {
        label: "YouTube Thumbnail Design Mistakes to Avoid",
        href: "/learn/youtube-thumbnail-design-mistakes-to-avoid",
        description: "Fix timestamp overlaps, muddy contrast, and clutter before uploading.",
      },
    ],
    faqs: [
      {
        question: "Is the Free AI Thumbnail Generator really free with no watermark?",
        answer:
          "Yes. You can generate concepts, create thumbnail images, upscale them in the browser Image Enhancer, and download clean PNG files at ₹0/$0 without watermarks.",
      },
      {
        question: "Do I have to upload my entire video file to generate a thumbnail?",
        answer:
          "No. In Thumbnail Studio, video frame extraction runs locally in your browser so only compact sampled frames or your text prompt are sent to generate concepts.",
      },
      {
        question: "Which aspect ratios does GetYourThumbnail support?",
        answer:
          "You can generate thumbnails in 16:9 widescreen for YouTube videos, 9:16 vertical for Shorts and Reels covers, and 1:1 square for community or social posts.",
      },
      {
        question: "Can I sharpen or enlarge an existing thumbnail image?",
        answer:
          "Yes. Open our free Image Enhancer to upscale images 2x or 4x right in your browser using Real-ESRGAN ONNX plus brightness, contrast, and sharpness controls.",
      },
    ],
  },

  "ai-youtube-thumbnail-maker": {
    slug: "ai-youtube-thumbnail-maker",
    path: "/ai-youtube-thumbnail-maker",
    metaTitle: "AI YouTube Thumbnail Maker — 16:9 Concepts & PNG Export",
    metaDescription:
      "Design high-contrast 16:9 YouTube thumbnails faster with our AI YouTube Thumbnail Maker. Turn video titles or local scenes into four distinct concepts and download clean PNGs.",
    keywords: [
      "AI YouTube Thumbnail Maker",
      "YouTube Thumbnail Generator",
      "Free YouTube Thumbnail Maker",
      "16:9 YouTube thumbnail AI",
      "YouTube cover creator",
    ],
    appName: "GetYourThumbnail AI YouTube Thumbnail Maker",
    eyebrow: "AI YouTube Thumbnail Maker",
    h1: "AI YouTube Thumbnail Maker Built for Higher Visual Clarity",
    intro:
      "Packaging a YouTube video starts with a clear focal subject and strong contrast. Open [Thumbnail Studio](/?tool=thumbnail) to explore four creative compositions from your topic or footage in seconds—or review our guide on [improving YouTube thumbnail CTR](/learn/how-to-improve-youtube-thumbnail-ctr).",
    primaryCtaLabel: "Open YouTube Thumbnail Maker",
    primaryCtaHref: "/?tool=thumbnail",
    secondaryCtaLabel: "Read CTR Packaging Guide",
    secondaryCtaHref: "/learn/how-to-improve-youtube-thumbnail-ctr",
    highlights: [
      "Four curated composition presets: Action, Emotional Close-Up, Mystery, Cinematic Poster",
      "16:9 widescreen framing tailored to YouTube Home, Suggested, and Search feeds",
      "Works with text topics or frames sampled from your edited MP4/MOV/WEBM file",
      "Pair with free AI Captions (.srt/.vtt) and Video to Transcript in the same suite",
    ],
    audienceNote:
      "Ideal for tutorials, commentary, tech reviews, vlogs, and documentaries—pair with our [Free AI Thumbnail Generator](/free-ai-thumbnail-generator) overview or [YouTube Thumbnail Design Mistakes](/learn/youtube-thumbnail-design-mistakes-to-avoid) audit.",
    workflowTitle: "Go From Video Idea to Ready-to-Upload YouTube Cover",
    workflowSteps: [
      {
        step: "01",
        title: "Feed Your Hook or Video File",
        detail:
          "Describe what happens in the video or attach your finished edit in [Thumbnail Studio](/?tool=thumbnail) so local frames capture your actual aesthetic.",
      },
      {
        step: "02",
        title: "Compare Four Visual Angles",
        detail:
          "Review Action, Emotional Close-Up, Mystery, and Cinematic Poster prompts using our [thumbnail selection framework](/learn/how-to-choose-the-best-youtube-thumbnail) without repeating the title verbatim.",
      },
      {
        step: "03",
        title: "Generate, Enhance & Publish",
        detail:
          "Render the 16:9 artwork, optionally run a 2x/4x pass in [Image Enhancer](/enhancer) for crisp facial detail, and export PNG for YouTube Studio.",
      },
    ],
    featuresTitle: "YouTube Creator Features Without Subscriptions",
    features: [
      {
        title: "Concept Diversity First",
        description:
          "Great packaging comes from picking the right story angle. Seeing four different visual concepts helps you avoid common [thumbnail mistakes](/learn/youtube-thumbnail-design-mistakes-to-avoid).",
      },
      {
        title: "Shorts & Community Ratios Included",
        description:
          "Need matching promotional covers? Switch from 16:9 widescreen to 9:16 vertical [Shorts](/shorts) or 1:1 square visuals inside [Thumbnail Studio](/?tool=thumbnail).",
      },
      {
        title: "Matched Clip & Subtitle Tools",
        description:
          "Once your main video thumbnail is ready, jump straight to [Video to Shorts](/shorts), [AI Smart Clips](/smart-clips), or [AI Caption Studio](/?tool=captions).",
      },
      {
        title: "Instant Browser Access",
        description:
          "No account wall just to test concepts, no paid templates, and zero watermarked preview downloads—also see our [Free YouTube Thumbnail Maker](/free-youtube-thumbnail-maker) guide.",
      },
    ],
    comparisonNoteTitle: "Packaging Checklist for YouTube Feeds",
    comparisonBullets: [
      "Make the primary subject occupy enough frame area to remain recognizable at small mobile card sizes.",
      "Let the title explain the curiosity gap while the thumbnail shows tension—read [how to choose the best YouTube thumbnail](/learn/how-to-choose-the-best-youtube-thumbnail).",
      "Check YouTube's official specs in our [size & format guide](/learn/best-youtube-thumbnail-size-and-format): 1280×720 minimum width, 16:9 ratio, under 2 MB.",
    ],
    relatedPages: [
      {
        label: "Free AI Thumbnail Generator",
        href: "/free-ai-thumbnail-generator",
        description: "Core AI thumbnail studio for any platform or aspect ratio.",
      },
      {
        label: "Gaming Thumbnail Maker",
        href: "/gaming-thumbnail-maker",
        description: "High-energy compositions for gameplay, streams, and esports.",
      },
      {
        label: "Free YouTube Thumbnail Maker",
        href: "/free-youtube-thumbnail-maker",
        description: "Zero-cost workflow from concept to enhanced PNG export.",
      },
    ],
    relatedGuides: [
      {
        label: "How to Improve YouTube Thumbnail Click-Through Rate",
        href: "/learn/how-to-improve-youtube-thumbnail-ctr",
        description: "Practical rules on contrast, focal clarity, and title pairing.",
      },
      {
        label: "How to Choose the Best YouTube Thumbnail",
        href: "/learn/how-to-choose-the-best-youtube-thumbnail",
        description: "4-step evaluation rubric before publishing in YouTube Studio.",
      },
      {
        label: "Best YouTube Thumbnail Size and Format",
        href: "/learn/best-youtube-thumbnail-size-and-format",
        description: "Recommended resolution, margins, and export checklist.",
      },
    ],
    faqs: [
      {
        question: "What makes this AI YouTube Thumbnail Maker effective for creators?",
        answer:
          "It pairs video frame context or your title idea with four distinct visual archetypes—Action, Emotional Close-Up, Mystery, and Cinematic Poster—before rendering your chosen 16:9 PNG.",
      },
      {
        question: "Should my YouTube thumbnail repeat the entire video title?",
        answer:
          "Usually no. Strong thumbnails complement the title visually instead of duplicating every word, keeping feeds clean and readable on mobile screens.",
      },
      {
        question: "Does YouTube accept PNG thumbnails downloaded from GetYourThumbnail?",
        answer:
          "Yes. YouTube Studio accepts PNG, JPG, and GIF thumbnails up to 2 MB, with 1280×720 (16:9) as the standard minimum resolution.",
      },
      {
        question: "Can I extract clips and transcripts for the same YouTube upload?",
        answer:
          "Yes. Use AI Smart Clips, Video to Shorts, AI Caption Studio (.srt/.vtt), and Video to Transcript directly from the sidebar or footer.",
      },
    ],
  },

  "gaming-thumbnail-maker": {
    slug: "gaming-thumbnail-maker",
    path: "/gaming-thumbnail-maker",
    metaTitle: "Gaming Thumbnail Maker — Free AI Thumbnails for Gameplay & Streams",
    metaDescription:
      "Build bold, high-contrast gaming thumbnails for FPS, survival, RPG, and stream highlights with our free Gaming Thumbnail Maker. Sample gameplay clips or prompt AI concepts online.",
    keywords: [
      "Gaming Thumbnail Maker",
      "AI gaming thumbnail generator",
      "Free YouTube Thumbnail Maker",
      "Twitch & YouTube gaming cover",
      "gameplay thumbnail creator",
    ],
    appName: "GetYourThumbnail Gaming Thumbnail Maker",
    eyebrow: "Gaming Thumbnail Maker",
    h1: "Free Gaming Thumbnail Maker for Gameplay, Challenges & Streams",
    intro:
      "Gaming feeds move fast—muddy screenshots blend right into dark mode sidebars. Use [Thumbnail Studio](/?tool=thumbnail) to sample peak gameplay frames or prompt bold Action and Cinematic Poster scenes, then read our full [gaming thumbnail guide](/learn/how-to-make-gaming-thumbnails).",
    primaryCtaLabel: "Make a Gaming Thumbnail Now",
    primaryCtaHref: "/?tool=thumbnail",
    secondaryCtaLabel: "Read Gaming Thumbnail Guide",
    secondaryCtaHref: "/learn/how-to-make-gaming-thumbnails",
    highlights: [
      "Pull clutch moments directly from local MP4/WEBM gameplay recordings",
      "Action & Cinematic Poster directions highlight boss fights, loadouts, and rivalries",
      "2x / 4x Real-ESRGAN Image Enhancer sharpens HUD details and character silhouettes",
      "Convert clutch rounds into 9:16 Shorts via Video to Shorts or AI Smart Clips",
    ],
    audienceNote:
      "Made for Let's Play channels, challenge runs, patch breakdowns, esports recaps, and stream editors—also explore [Video to Thumbnail](/video-to-thumbnail-generator) for clip frame workflows.",
    workflowTitle: "Turn Gameplay Into Clean, High-Contrast Thumbnails",
    workflowSteps: [
      {
        step: "01",
        title: "Sample Your Clutch Clip or Describe the Run",
        detail:
          "Load your gameplay MP4/MOV/WEBM locally in [Thumbnail Studio](/?tool=thumbnail) to grab reference frames, or type your challenge hook (for example, Hardcore Day 100 boss fight).",
      },
      {
        step: "02",
        title: "Select High-Energy Visual Direction",
        detail:
          "Pick Action for kinetic combat framing, Mystery for hidden lore/mods, or Emotional Close-Up for streamer reaction covers—learn nuances in our [gaming thumbnail tutorial](/learn/how-to-make-gaming-thumbnails).",
      },
      {
        step: "03",
        title: "Upscale & Clip Highlights Together",
        detail:
          "Download your 16:9 PNG thumbnail, boost resolution in [Image Enhancer](/enhancer), and slice vertical highlights with [AI Smart Clips](/smart-clips) or [Video to Shorts](/shorts).",
      },
    ],
    featuresTitle: "Designed for Crowded Gaming Feeds",
    features: [
      {
        title: "Dark-UI Color Separation",
        description:
          "Gameplay often happens in dim caves or neon maps. AI concepts push rim lighting and clear foreground/background depth—avoiding common [design mistakes](/learn/youtube-thumbnail-design-mistakes-to-avoid).",
      },
      {
        title: "Browser-Side Frame Grabbing",
        description:
          "Scrub OBS recordings locally in [Thumbnail Studio](/?tool=thumbnail) without waiting on multi-gigabyte uploads, or follow our [video frame extraction guide](/learn/how-to-extract-thumbnails-from-videos).",
      },
      {
        title: "AI Upscaler for In-Game Captures",
        description:
          "Upscale zoomed-in crops or older 720p captures 2x or 4x locally using our Real-ESRGAN [Image Enhancer](/enhancer).",
      },
      {
        title: "Multi-Format Exports",
        description:
          "Generate 16:9 covers for long-form episodes and 9:16 covers for [YouTube Shorts](/shorts), TikTok, and Reels highlights.",
      },
    ],
    comparisonNoteTitle: "Three Quick Fixes for Better Gaming Thumbnails",
    comparisonBullets: [
      "Hide cluttered in-game minimaps, chat overlays, or tiny damage numbers that distract at mobile size.",
      "Focus on one clear confrontation—player vs boss, rare loot reveal, or dramatic survival moment.",
      "Keep subtle rim glow and sharp foreground contrast against blurred scenery, matching [YouTube thumbnail size specs](/learn/best-youtube-thumbnail-size-and-format).",
    ],
    relatedPages: [
      {
        label: "Video to Thumbnail Generator",
        href: "/video-to-thumbnail-generator",
        description: "Turn recorded gameplay footage into sampled scenes and AI covers.",
      },
      {
        label: "AI YouTube Thumbnail Maker",
        href: "/ai-youtube-thumbnail-maker",
        description: "Packaging studio built for 16:9 YouTube growth.",
      },
      {
        label: "Free AI Thumbnail Generator",
        href: "/free-ai-thumbnail-generator",
        description: "Create watermark-free PNG thumbnails in seconds.",
      },
    ],
    relatedGuides: [
      {
        label: "How to Create Gaming Thumbnails for YouTube",
        href: "/learn/how-to-make-gaming-thumbnails",
        description: "Genre lighting, focal framing, and uncluttered compositions for gamers.",
      },
      {
        label: "How to Extract Thumbnails from Videos",
        href: "/learn/how-to-extract-thumbnails-from-videos",
        description: "Capture sharper frames from OBS and gameplay edits.",
      },
      {
        label: "YouTube Thumbnail Design Mistakes to Avoid",
        href: "/learn/youtube-thumbnail-design-mistakes-to-avoid",
        description: "Eliminate tiny HUD clutter and dark-mode contrast issues.",
      },
    ],
    faqs: [
      {
        question: "Can I use my OBS gameplay recording directly to inspire a thumbnail?",
        answer:
          "Yes. Thumbnail Studio supports MP4, MOV, and WEBM video files and samples frames locally in your browser so you do not have to upload multi-gigabyte recordings.",
      },
      {
        question: "What if a zoomed-in gameplay screenshot looks pixelated?",
        answer:
          "Run the screenshot through our free Image Enhancer (/enhancer) using 2x or 4x Real-ESRGAN upscaling and sharpness controls right in your browser.",
      },
      {
        question: "Which concept style works best for gaming thumbnails?",
        answer:
          "Action and Cinematic Poster directions work well for combat, boss fights, and challenge runs, while Mystery shines for secrets, mods, and lore videos.",
      },
      {
        question: "Can I also cut vertical clips from my gaming session here?",
        answer:
          "Yes. Use Video to Shorts (/shorts) for exact 9:16 trims or AI Smart Clips (/smart-clips) for automatic multi-clip extraction.",
      },
    ],
  },

  "video-to-thumbnail-generator": {
    slug: "video-to-thumbnail-generator",
    path: "/video-to-thumbnail-generator",
    metaTitle: "Video to Thumbnail Generator — Extract Frames & Create AI Covers",
    metaDescription:
      "Turn any MP4, MOV, or WEBM video into high-impact thumbnails. Sample frames locally in your browser, generate four AI thumbnail concepts, and download clean PNGs.",
    keywords: [
      "Video to Thumbnail Generator",
      "extract thumbnail from video",
      "video frame thumbnail maker",
      "MP4 to thumbnail AI",
      "Free AI Thumbnail Generator",
    ],
    appName: "GetYourThumbnail Video to Thumbnail Generator",
    eyebrow: "Video to Thumbnail Generator",
    h1: "Video to Thumbnail Generator From Local Footage",
    intro:
      "Stop relying on blurry auto-selected video frames. Our Video to Thumbnail flow inside [Thumbnail Studio](/?tool=thumbnail) samples key frames from MP4, MOV, or WEBM footage locally in your browser, drafts four AI concepts, and exports crisp PNG covers.",
    primaryCtaLabel: "Convert Video to Thumbnail",
    primaryCtaHref: "/?tool=thumbnail",
    secondaryCtaLabel: "Read Frame Extraction Guide",
    secondaryCtaHref: "/learn/how-to-extract-thumbnails-from-videos",
    highlights: [
      "Works locally with MP4, MOV, and WEBM files—no full-video server upload needed for Thumbnail Studio",
      "Transforms raw scene context into Action, Emotional Close-Up, Mystery, and Cinematic Poster concepts",
      "Supports 16:9 YouTube, 9:16 Shorts, and 1:1 square cover exports",
      "Also includes Video to Shorts, AI Smart Clips, Captions, and Video to Transcript",
    ],
    audienceNote:
      "Great for vloggers, interviewers, product reviewers, podcasters, and gameplay editors—see our [frame extraction tutorial](/learn/how-to-extract-thumbnails-from-videos) or try [AI Smart Clips](/smart-clips).",
    workflowTitle: "From Raw Video File to Finished Thumbnail PNG",
    workflowSteps: [
      {
        step: "01",
        title: "Drop Your Video File Locally",
        detail:
          "Select an MP4, MOV, or WEBM file in [Thumbnail Studio](/?tool=thumbnail). Browser canvas logic extracts representative frames without uploading the whole video.",
      },
      {
        step: "02",
        title: "Generate Context-Aware Concepts",
        detail:
          "Add an optional title or focus note and let AI draft four visual directions—compare them with our [thumbnail choice guide](/learn/how-to-choose-the-best-youtube-thumbnail).",
      },
      {
        step: "03",
        title: "Render PNG or Upscale Further",
        detail:
          "Export your 16:9, 9:16, or 1:1 composition, sharpen softer 720p frames inside [Image Enhancer](/enhancer), or extract clips via [Video to Shorts](/shorts).",
      },
    ],
    featuresTitle: "Why Scene Sampling Beats Random Auto-Frames",
    features: [
      {
        title: "Zero Motion-Blur Roulette",
        description:
          "Video platforms often grab mid-blink or smeared transition frames. Generating dedicated AI concepts in [Thumbnail Studio](/?tool=thumbnail) delivers cleaner focal clarity.",
      },
      {
        title: "Keep Big Files Private on Device",
        description:
          "Thumbnail Studio samples frames client-side in HTML5 canvas memory, saving bandwidth before you explore [free YouTube thumbnail workflows](/free-youtube-thumbnail-maker).",
      },
      {
        title: "Full Repurposing Pipeline",
        description:
          "From the same footage, cut 9:16 [Shorts clips](/shorts), detect highlights with [AI Smart Clips](/smart-clips), generate [captions](/?tool=captions), or export [transcripts](/transcript).",
      },
      {
        title: "Flexible Output Ratios",
        description:
          "Publish one video across channels by outputting matching 16:9 YouTube and 9:16 Shorts covers per our [thumbnail size guide](/learn/best-youtube-thumbnail-size-and-format).",
      },
    ],
    comparisonNoteTitle: "Tips When Turning Video Into Thumbnails",
    comparisonBullets: [
      "Pick source clips with clear lighting on the main person or object so extracted frames convey clean contrast.",
      "Pair your video upload with a concise topic description so the concept generator knows what tension or payoff to emphasize.",
      "For talking-head videos or podcasts, test Emotional Close-Up or Mystery concepts instead of wide studio frames.",
    ],
    relatedPages: [
      {
        label: "Free AI Thumbnail Generator",
        href: "/free-ai-thumbnail-generator",
        description: "Prompt-first or frame-first thumbnail creation online.",
      },
      {
        label: "Gaming Thumbnail Maker",
        href: "/gaming-thumbnail-maker",
        description: "Sample gameplay clips and design bold action covers.",
      },
      {
        label: "AI YouTube Thumbnail Maker",
        href: "/ai-youtube-thumbnail-maker",
        description: "Optimize 16:9 covers specifically for YouTube discovery.",
      },
    ],
    relatedGuides: [
      {
        label: "How to Extract Thumbnails from Videos",
        href: "/learn/how-to-extract-thumbnails-from-videos",
        description: "Avoid motion blur and turn raw frames into clean covers.",
      },
      {
        label: "Best YouTube Thumbnail Size and Format",
        href: "/learn/best-youtube-thumbnail-size-and-format",
        description: "Exact pixel specs, file size limits, and safe margins.",
      },
      {
        label: "How to Make YouTube Thumbnails for Free Using AI",
        href: "/learn/how-to-create-a-youtube-thumbnail-using-ai",
        description: "Complete prompt-and-frame AI thumbnail workflow.",
      },
    ],
    faqs: [
      {
        question: "Which video formats work in the Video to Thumbnail Generator?",
        answer:
          "Thumbnail Studio supports standard browser-playable video formats including MP4, MOV, and WEBM.",
      },
      {
        question: "Does GetYourThumbnail upload my entire video to sample frames for thumbnails?",
        answer:
          "No. In Thumbnail Studio, video frame sampling runs locally inside your browser using HTML5 video decoding before sending compact sampled frames for concept generation.",
      },
      {
        question: "Can I also cut short vertical clips from the same video?",
        answer:
          "Yes. Video to Shorts (/shorts) lets you trim 1–60s 9:16 MP4 clips locally via FFmpeg WASM, and AI Smart Clips (/smart-clips) helps detect multiple highlights.",
      },
      {
        question: "What resolution are downloaded thumbnail images?",
        answer:
          "Generated thumbnails download as clean PNGs, and you can upscale any PNG 2x or 4x inside our free Image Enhancer (/enhancer).",
      },
    ],
  },

  "free-youtube-thumbnail-maker": {
    slug: "free-youtube-thumbnail-maker",
    path: "/free-youtube-thumbnail-maker",
    metaTitle: "Free YouTube Thumbnail Maker Online — Zero Cost, No Watermark",
    metaDescription:
      "Create and enhance custom YouTube thumbnails free online with zero subscriptions or watermarks. Generate 16:9 AI concepts, upscale 2x/4x in browser, and download PNGs.",
    keywords: [
      "Free YouTube Thumbnail Maker",
      "Free Thumbnail Maker Online",
      "YouTube Thumbnail Generator",
      "no watermark thumbnail maker",
      "Free AI Thumbnail Generator",
    ],
    appName: "GetYourThumbnail Free YouTube Thumbnail Maker",
    eyebrow: "Free YouTube Thumbnail Maker",
    h1: "Free YouTube Thumbnail Maker With Zero Watermarks",
    intro:
      "Growing a YouTube channel shouldn't require monthly template subscriptions. Open [Thumbnail Studio](/?tool=thumbnail) to generate 16:9 concepts free, sharpen images up to 4x in our [Image Enhancer](/enhancer), and download clean PNG files at ₹0/$0.",
    primaryCtaLabel: "Start Creating Free",
    primaryCtaHref: "/?tool=thumbnail",
    secondaryCtaLabel: "Browse Free Creator Guides",
    secondaryCtaHref: "/learn",
    highlights: [
      "₹0/$0 forever core suite—no paywall traps on the download button",
      "No GetYourThumbnail watermarks stamped over your artwork",
      "Built-in Real-ESRGAN 2x/4x Image Enhancer for blurry assets",
      "Includes free Shorts cutter, Smart Clips, Captions, and Transcript tools",
    ],
    audienceNote:
      "Built for new YouTubers, students, indie educators, and gamers—read our [free AI thumbnail step-by-step tutorial](/learn/how-to-create-a-youtube-thumbnail-using-ai) or compare [AI vs manual thumbnail design](/learn/ai-thumbnail-generator-vs-manual-design).",
    workflowTitle: "Everything Free Channels Need Before Hitting Publish",
    workflowSteps: [
      {
        step: "01",
        title: "Generate Your Thumbnail Concept",
        detail:
          "Open [Thumbnail Studio](/?tool=thumbnail), enter your topic or drop your video file, and pick from 4 distinct AI concepts in 16:9, 9:16, or 1:1.",
      },
      {
        step: "02",
        title: "Sharpen or Adjust in Image Enhancer",
        detail:
          "Run any image through [Image Enhancer](/enhancer) for 2x/4x Real-ESRGAN browser upscaling plus brightness, contrast, and sharpness tuning.",
      },
      {
        step: "03",
        title: "Repurpose the Upload Across Formats",
        detail:
          "Create 9:16 [Shorts clips](/shorts), download [.srt/.vtt captions](/?tool=captions), extract [Smart Clips](/smart-clips), or export a [transcript](/transcript).",
      },
    ],
    featuresTitle: "Free Without Compromise",
    features: [
      {
        title: "Transparent ₹0 / $0 Workflow",
        description:
          "No trial countdowns or surprise export watermarks when clicking Download PNG inside [Thumbnail Studio](/?tool=thumbnail).",
      },
      {
        title: "Browser-Powered AI Upscaling",
        description:
          "[Image Enhancer](/enhancer) executes Real-ESRGAN ONNX WASM directly on your device—no cloud queue fees required.",
      },
      {
        title: "Browser-Powered FFmpeg Shorts Cutting",
        description:
          "Trim vertical 9:16 clips up to 1080p MP4 inside [Video to Shorts](/shorts) straight in your browser.",
      },
      {
        title: "Educational Guides Included",
        description:
          "Read practical tutorials in our [Creator Guides Hub](/learn) covering [specs](/learn/best-youtube-thumbnail-size-and-format), [mistakes to avoid](/learn/youtube-thumbnail-design-mistakes-to-avoid), and CTR packaging.",
      },
    ],
    comparisonNoteTitle: "Avoid Common Free-Tool Pitfalls",
    comparisonBullets: [
      "Always inspect your thumbnail at desktop and small mobile sizes using our [thumbnail selection rubric](/learn/how-to-choose-the-best-youtube-thumbnail).",
      "Keep contrast strong between foreground subjects and background scenery so covers stand out cleanly.",
      "Respect [YouTube specs](/learn/best-youtube-thumbnail-size-and-format) (1280×720, 16:9, under 2 MB) so Studio preserves crisp edges.",
    ],
    relatedPages: [
      {
        label: "Free AI Thumbnail Generator",
        href: "/free-ai-thumbnail-generator",
        description: "Full AI concept-to-PNG studio for videos and prompts.",
      },
      {
        label: "AI YouTube Thumbnail Maker",
        href: "/ai-youtube-thumbnail-maker",
        description: "Dedicated workflow for 16:9 YouTube packaging.",
      },
      {
        label: "Video to Thumbnail Generator",
        href: "/video-to-thumbnail-generator",
        description: "Sample real scenes from your MP4/MOV/WEBM file.",
      },
    ],
    relatedGuides: [
      {
        label: "How to Make YouTube Thumbnails for Free Using AI",
        href: "/learn/how-to-create-a-youtube-thumbnail-using-ai",
        description: "Complete zero-budget workflow from idea to PNG.",
      },
      {
        label: "YouTube Thumbnail Design Mistakes to Avoid",
        href: "/learn/youtube-thumbnail-design-mistakes-to-avoid",
        description: "Avoid cluttered text, blurry crops, and hidden corners.",
      },
      {
        label: "How to Improve YouTube Thumbnail Click-Through Rate",
        href: "/learn/how-to-improve-youtube-thumbnail-ctr",
        description: "Design principles that earn legitimate viewer clicks.",
      },
    ],
    faqs: [
      {
        question: "Do free exports include a GetYourThumbnail watermark?",
        answer:
          "No. Both Thumbnail Studio and Image Enhancer download clean, watermark-free PNG files ready to upload to YouTube Studio.",
      },
      {
        question: "Are the other tools like Image Enhancer and Video to Shorts also free?",
        answer:
          "Yes. Image Enhancer (/enhancer), Video to Shorts (/shorts), AI Smart Clips (/smart-clips), AI Captions (/?tool=captions), and Video to Transcript (/transcript) are all part of the free suite.",
      },
      {
        question: "Do I need Photoshop or Canva Pro alongside GetYourThumbnail?",
        answer:
          "You can generate concepts, export PNGs, upscale images, trim Shorts, and build subtitles directly here in your browser with no external subscriptions required.",
      },
      {
        question: "Which thumbnail size should free YouTube creators export?",
        answer:
          "Use the 16:9 preset for standard YouTube videos (YouTube recommends 1280×720 minimum width under 2 MB) and 9:16 for Shorts covers.",
      },
    ],
  },
};

export const SEO_LANDING_LIST: SeoLandingPageData[] = Object.values(SEO_LANDING_PAGES);

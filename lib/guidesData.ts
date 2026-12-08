import type { FaqEntry } from "@/lib/seo";

export type GuideSlug =
  | "how-to-create-a-youtube-thumbnail-using-ai"
  | "best-youtube-thumbnail-size-and-format"
  | "how-to-make-gaming-thumbnails"
  | "how-to-extract-thumbnails-from-videos"
  | "how-to-improve-youtube-thumbnail-ctr";

export interface GuideSection {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
  tip?: string;
}

export interface GuideArticleData {
  slug: GuideSlug;
  path: `/learn/${GuideSlug}`;
  title: string;
  metaTitle: string;
  metaDescription: string;
  keywords: string[];
  category: string;
  readTime: string;
  datePublished: string;
  dateModified: string;
  summary: string;
  primaryToolLabel: string;
  primaryToolHref: string;
  secondaryToolLabel: string;
  secondaryToolHref: string;
  keyTakeaways: string[];
  sections: GuideSection[];
  faqs: FaqEntry[];
  relatedLanding: { label: string; href: string; description: string };
}

export const GUIDE_ARTICLES: GuideArticleData[] = [
  {
    slug: "how-to-create-a-youtube-thumbnail-using-ai",
    path: "/learn/how-to-create-a-youtube-thumbnail-using-ai",
    title: "How to Create a YouTube Thumbnail Using AI",
    metaTitle: "How to Create a YouTube Thumbnail Using AI (Step-by-Step Guide)",
    metaDescription:
      "Learn how to create a YouTube thumbnail using AI from a topic prompt or sampled video frames. Includes 16:9 composition rules, clean PNG export, and free browser upscaling.",
    keywords: [
      "how to create a YouTube thumbnail using AI",
      "Free AI Thumbnail Generator",
      "AI YouTube Thumbnail Maker",
      "YouTube thumbnail workflow",
    ],
    category: "AI Workflow",
    readTime: "6 min read",
    datePublished: "2026-12-08",
    dateModified: "2026-12-08",
    summary:
      "A practical workflow for moving from a raw video idea or footage file to a readable 16:9 YouTube thumbnail using free browser AI tools.",
    primaryToolLabel: "Open AI Thumbnail Studio",
    primaryToolHref: "/?tool=thumbnail",
    secondaryToolLabel: "Upscale Image in Enhancer",
    secondaryToolHref: "/enhancer",
    keyTakeaways: [
      "Start with one clear visual conflict or transformation instead of crowding five objects into the frame.",
      "Sample frames locally from your MP4, MOV, or WEBM file when you want AI concepts grounded in your real scene.",
      "Compare Action, Emotional Close-Up, Mystery, and Cinematic Poster directions before rendering final 16:9 PNG artwork.",
      "Always preview the finished PNG zoomed out to phone-screen scale before uploading to YouTube Studio.",
    ],
    sections: [
      {
        heading: "1. Decide the Visual Story Before Generating",
        paragraphs: [
          "Most AI thumbnail drafts look generic when the prompt just repeats the video title word-for-word. Viewers scroll past thumbnails in fractions of a second, so the image needs to show one unmistakable moment, emotion, or contrast.",
          "Before opening Thumbnail Studio, answer one question: what single visual element proves why someone should watch? Examples include a broken gadget next to a repaired one, a dramatic close-up reaction, or a sudden twist on a familiar setup.",
        ],
        bullets: [
          "Tutorials & Reviews: Focus on the hero product or before/after outcome.",
          "Stories & Documentaries: Highlight atmosphere, stakes, or a hidden detail.",
          "Gaming & Challenges: Frame the toughest obstacle, boss, or resource scarcity.",
        ],
      },
      {
        heading: "2. Provide Real Video Frames or a Concrete Prompt",
        paragraphs: [
          "In GetYourThumbnail's Thumbnail Studio, you can describe your topic directly or drop an MP4, MOV, or WEBM recording. When you pick a video file, browser canvas logic samples reference frames on your device rather than uploading giant raw footage.",
          "Combine a strong reference frame with a brief description of your hook so AI understands both what is visually in the video and what emotion you want to amplify.",
        ],
        tip: "Keep your text description focused on visible subjects, lighting, and facial expression rather than abstract slogans.",
      },
      {
        heading: "3. Compare Four Contrasting Creative Concepts",
        paragraphs: [
          "GetYourThumbnail generates four distinct framing concepts—Action, Emotional Close-Up, Mystery, and Cinematic Poster—instead of locking you into one layout. Reviewing multiple directions makes weak compositions obvious right away.",
          "For fast-paced challenges, Action usually creates better motion energy. For commentary, interviews, or storytime uploads, Emotional Close-Up or Mystery often connects faster at small mobile sizes.",
        ],
      },
      {
        heading: "4. Render 16:9 and Sharpen With Browser Upscaling",
        paragraphs: [
          "Choose 16:9 widescreen for standard YouTube videos (or 9:16 for Shorts covers) and download your PNG directly without watermarks. If you want extra crisp edges on hair, faces, or small props, open the free Image Enhancer and run a 2x or 4x Real-ESRGAN pass right in your browser.",
          "Before publishing, check the bottom-right corner where YouTube overlays the video duration pill so no important subject detail gets hidden.",
        ],
      },
    ],
    faqs: [
      {
        question: "Do I need graphic design skills to create an AI YouTube thumbnail?",
        answer:
          "No. Starting from sampled video frames or a plain-English topic prompt lets Thumbnail Studio propose four structured compositions you can render directly as 16:9 PNGs.",
      },
      {
        question: "Should I upload PNG or JPG thumbnails to YouTube Studio?",
        answer:
          "Either PNG or JPG works as long as the image meets YouTube's 16:9 1280×720 minimum recommendation and stays under the 2 MB upload limit. PNG keeps sharp edges and gradients clean.",
      },
      {
        question: "Can I make vertical 9:16 covers with the same AI tool?",
        answer:
          "Yes. Inside Thumbnail Studio you can switch the aspect ratio control between 16:9, 9:16, and 1:1 before generating your image.",
      },
    ],
    relatedLanding: {
      label: "Free AI Thumbnail Generator",
      href: "/free-ai-thumbnail-generator",
      description: "Overview of features, ratios, and free PNG exports.",
    },
  },
  {
    slug: "best-youtube-thumbnail-size-and-format",
    path: "/learn/best-youtube-thumbnail-size-and-format",
    title: "Best YouTube Thumbnail Size and Format",
    metaTitle: "Best YouTube Thumbnail Size, Ratio & Format Specs (2026 Guide)",
    metaDescription:
      "Get the exact YouTube thumbnail size, aspect ratio, file format, and 2 MB upload limit rules—plus safe layout margins for desktop, mobile, and TV screens.",
    keywords: [
      "best YouTube thumbnail size",
      "YouTube thumbnail format",
      "1280x720 thumbnail ratio",
      "YouTube thumbnail dimensions",
    ],
    category: "Specs & Formats",
    readTime: "5 min read",
    datePublished: "2026-12-08",
    dateModified: "2026-12-08",
    summary:
      "Exact resolution, aspect ratio, file size limit, and safe-margin checklist so your YouTube thumbnails look sharp on phones, laptops, and living-room TVs.",
    primaryToolLabel: "Create 16:9 Thumbnail",
    primaryToolHref: "/?tool=thumbnail",
    secondaryToolLabel: "Upscale Image 2x / 4x",
    secondaryToolHref: "/enhancer",
    keyTakeaways: [
      "Standard YouTube thumbnail size is 1280×720 pixels (minimum width 640 pixels) in a 16:9 aspect ratio.",
      "Supported file formats are JPG, PNG, and GIF with a strict maximum file size of 2 MB for standard videos.",
      "Always protect the bottom-right corner where YouTube displays the playback duration badge.",
      "Use 9:16 vertical covers when designing dedicated YouTube Shorts, Reels, or TikTok previews.",
    ],
    sections: [
      {
        heading: "Official YouTube Thumbnail Dimensions",
        paragraphs: [
          "YouTube's published creator specification recommends uploading custom thumbnails at 1280×720 resolution (with a minimum width of 640 pixels) in a clean 16:9 widescreen ratio. Matching 16:9 prevents unwanted black bars or awkward automatic cropping across Search, Suggested, and Home feeds.",
          "If your source artwork starts smaller than 1280×720, run it through GetYourThumbnail's browser Image Enhancer at 2x or 4x before uploading so YouTube Studio does not stretch soft pixels on smart TV displays.",
        ],
        bullets: [
          "Recommended size: 1280×720 px (or 1920×1080 px if file stays under 2 MB)",
          "Aspect ratio: 16:9 for long-form YouTube videos; 9:16 for Shorts covers",
          "Accepted formats: PNG, JPG, GIF",
          "Maximum file size: 2 MB (standard custom thumbnails)",
        ],
      },
      {
        heading: "PNG vs. JPG: Which Format Should You Export?",
        paragraphs: [
          "PNG uses lossless compression, making it great for bold graphics, crisp facial contours, text edges, and high-contrast AI artwork—as long as the final file stays under 2 MB.",
          "If a heavily detailed 1080p PNG exceeds YouTube's 2 MB threshold, resizing cleanly to 1280×720 or converting to high-quality JPG keeps visual detail sharp while respecting the upload cap.",
        ],
      },
      {
        heading: "Mobile & Timestamp Safe Zones",
        paragraphs: [
          "Thumbnails appear at drastically different scales across YouTube. On smart TVs they span wide tiles, while in mobile Suggested lists they shrink to roughly the width of a thumb.",
          "Leave the bottom-right 20% clear of critical faces or text because YouTube places the black timestamp badge directly there. Keep main subjects centered or aligned cleanly to the rule-of-thirds intersections.",
        ],
        tip: "Zoom your browser window down to 25% when reviewing a 16:9 PNG—if you still read the main emotion and subject instantly, the composition holds up on mobile.",
      },
    ],
    faqs: [
      {
        question: "Is 1920×1080 better than 1280×720 for YouTube thumbnails?",
        answer:
          "1920×1080 shares the exact 16:9 ratio and works fine if the exported file stays under 2 MB, though 1280×720 PNG files stay naturally lightweight and already meet YouTube's recommended crispness.",
      },
      {
        question: "What happens if I upload a 4:3 or 1:1 image as a YouTube video thumbnail?",
        answer:
          "YouTube displays thumbnails inside 16:9 containers across feeds, so non-16:9 images either crop edges unpredictably or show dark pillarbox margins.",
      },
      {
        question: "Does GetYourThumbnail export in 16:9 and 9:16?",
        answer:
          "Yes. Thumbnail Studio lets you choose 16:9, 9:16, or 1:1 directly before generating and downloading clean PNG artwork.",
      },
    ],
    relatedLanding: {
      label: "AI YouTube Thumbnail Maker",
      href: "/ai-youtube-thumbnail-maker",
      description: "Dedicated 16:9 YouTube thumbnail workflow and specs checklist.",
    },
  },
  {
    slug: "how-to-make-gaming-thumbnails",
    path: "/learn/how-to-make-gaming-thumbnails",
    title: "How to Make Gaming Thumbnails",
    metaTitle: "How to Make Gaming Thumbnails That Pop on Dark Mode Feeds",
    metaDescription:
      "Learn practical techniques to make high-contrast gaming thumbnails from OBS footage or AI prompts. Covers focal subjects, lighting separation, HUD cleanup, and 4x upscaling.",
    keywords: [
      "how to make gaming thumbnails",
      "Gaming Thumbnail Maker",
      "YouTube gaming thumbnail tips",
      "gameplay thumbnail design",
    ],
    category: "Gaming",
    readTime: "6 min read",
    datePublished: "2026-12-08",
    dateModified: "2026-12-08",
    summary:
      "How gaming creators turn busy gameplay screenshots and OBS recordings into clean, readable 16:9 thumbnails without cluttered HUD elements.",
    primaryToolLabel: "Try Gaming Thumbnail Studio",
    primaryToolHref: "/?tool=thumbnail",
    secondaryToolLabel: "Extract Smart Gameplay Clips",
    secondaryToolHref: "/smart-clips",
    keyTakeaways: [
      "Raw gameplay screenshots contain HUD bars, minimaps, and tiny chat text that turn messy on mobile screens.",
      "Isolate one protagonist, boss, vehicle, or item confrontation per thumbnail.",
      "Boost foreground/background color separation so dim game worlds stay legible on YouTube dark mode.",
      "Sharpen zoomed game captures locally using 2x or 4x Real-ESRGAN in the Image Enhancer.",
    ],
    sections: [
      {
        heading: "Why Raw In-Game Screenshots Struggle",
        paragraphs: [
          "Modern games pack health bars, ability icons, kill feeds, and inventory slots into every corner of the screen. While useful while playing, all that UI noise shrinks into unreadable clutter inside a YouTube feed.",
          "Strong gaming thumbnails strip away peripheral HUD clutter and highlight one clear visual narrative—a dramatic showdown, an impossible base build, or a rare loot drop.",
        ],
      },
      {
        heading: "Sampling Moment Context Straight From Your Recording",
        paragraphs: [
          "Instead of pausing mid-frame blur, load your gameplay MP4, MOV, or WEBM file into GetYourThumbnail's Thumbnail Studio. Browser frame sampling reads local reference visuals without forcing a massive upload.",
          "Add a crisp topic description (for example, 'Surviving Day 100 Frost Boss solo') and compare Action versus Cinematic Poster concepts to see which composition creates stronger visual tension.",
        ],
      },
      {
        heading: "Lighting, Rim Contrast & Dark-Mode Separation",
        paragraphs: [
          "Since many viewers browse YouTube in dark theme, dark-cave or night-map thumbnails disappear unless bright rim lighting or warm/cool contrast defines the hero silhouette.",
          "Use bright focal accents—glowing weapons, dramatic sky contrast, or intense reaction lighting—against a simplified, slightly softened background.",
        ],
        bullets: [
          "Action Preset: Best for PvP clutches, racing overtakes, and boss encounters.",
          "Mystery Preset: Strong for hidden Easter eggs, horror survival, and mod showcases.",
          "Emotional Close-Up: Effective when streamer or facecam reaction drives the click.",
        ],
      },
      {
        heading: "Upscale Crops & Cut Stream Highlights",
        paragraphs: [
          "If you cropped tightly around an in-game character or vehicle, run that PNG through the free Image Enhancer (/enhancer) to clean compression blocks with 2x or 4x Real-ESRGAN upscaling.",
          "Want vertical highlights from the same recording? Switch to Video to Shorts (/shorts) or AI Smart Clips (/smart-clips) to extract 9:16 gameplay clips directly in MP4 format.",
        ],
      },
    ],
    faqs: [
      {
        question: "Should I put large paragraphs of text on gaming thumbnails?",
        answer:
          "Keep thumbnail text minimal or skip text altogether when the visual showdown already explains the video. Three punchy words work better than full sentences.",
      },
      {
        question: "How do I fix blurry zoomed gameplay captures?",
        answer:
          "Upload the cropped capture into GetYourThumbnail's free Image Enhancer and apply 2x or 4x Real-ESRGAN upscaling plus subtle sharpness.",
      },
      {
        question: "What file formats work for local gameplay frame sampling?",
        answer:
          "Thumbnail Studio works directly with standard MP4, MOV, and WEBM recordings in your browser.",
      },
    ],
    relatedLanding: {
      label: "Gaming Thumbnail Maker",
      href: "/gaming-thumbnail-maker",
      description: "Explore gaming-focused AI prompts and highlight tools.",
    },
  },
  {
    slug: "how-to-extract-thumbnails-from-videos",
    path: "/learn/how-to-extract-thumbnails-from-videos",
    title: "How to Extract Thumbnails from Videos",
    metaTitle: "How to Extract Thumbnails from Videos Without Motion Blur",
    metaDescription:
      "Learn how to extract crisp thumbnails from MP4, MOV, and WEBM videos in your browser—avoiding compression artifacts and upgrading frames with AI concepts and 4x upscaling.",
    keywords: [
      "how to extract thumbnails from videos",
      "Video to Thumbnail Generator",
      "extract frame from MP4",
      "video frame thumbnail maker",
    ],
    category: "Video Workflow",
    readTime: "5 min read",
    datePublished: "2026-12-08",
    dateModified: "2026-12-08",
    summary:
      "How to pull clean representative frames from exported videos locally, avoid smeared mid-motion frames, and convert scenes into dedicated YouTube covers.",
    primaryToolLabel: "Launch Video to Thumbnail Tool",
    primaryToolHref: "/?tool=thumbnail",
    secondaryToolLabel: "Open Image Enhancer",
    secondaryToolHref: "/enhancer",
    keyTakeaways: [
      "Platform auto-thumbnails frequently grab mid-blink expressions or heavy motion blur.",
      "Client-side HTML5 canvas frame extraction inspects local MP4, MOV, or WEBM footage without waiting on slow uploads.",
      "Using sampled frames as input for AI thumbnail concepts upgrades lighting and composition beyond a raw paused frame.",
      "Browser Real-ESRGAN upscaling rescues softer 720p source frames into sharp 16:9 PNG covers.",
    ],
    sections: [
      {
        heading: "Why Auto-Picked Video Frames Rarely Perform Well",
        paragraphs: [
          "When platforms automatically pick 3 preview frames from your upload, they rarely land on peak facial clarity, balanced framing, or strong background contrast. Even sharp dialogue moments often suffer from half-closed eyes or hand blur.",
          "Sampling scenes deliberately—and turning the strongest visual context into a dedicated cover image—gives you complete control over first impressions.",
        ],
      },
      {
        heading: "Local Browser Frame Sampling in Thumbnail Studio",
        paragraphs: [
          "With GetYourThumbnail's Thumbnail Studio, selecting an MP4, MOV, or WEBM video extracts key frames locally inside your browser using HTML5 video playback and canvas capture.",
          "Because the video itself stays on your computer during frame sampling, you avoid multi-minute uploads just to brainstorm visual directions.",
        ],
      },
      {
        heading: "Upgrading Raw Frames Into Intentional Covers",
        paragraphs: [
          "Once Thumbnail Studio samples scenes and reads your brief topic note, it builds four contrasting AI thumbnail directions (Action, Emotional Close-Up, Mystery, and Cinematic Poster).",
          "That lets you keep the authentic aesthetic and color palette of your video while giving the cover stronger focal depth than a flat paused screenshot.",
        ],
        bullets: [
          "Talking-head & podcasts: Try Emotional Close-Up for tighter subject framing.",
          "Travel, gear & tutorials: Try Cinematic Poster or Action for clean depth separation.",
          "Mystery & deep dives: Highlight a single intriguing object or question visually.",
        ],
      },
      {
        heading: "Bonus Step: Repurpose the Same Video File Immediately",
        paragraphs: [
          "Once your cover PNG is downloaded, you already have the exported video file handy. Drop it into Video to Shorts (/shorts) for 9:16 trims, AI Smart Clips (/smart-clips) for highlight detection, or AI Caption Studio (/?tool=captions) for .srt/.vtt subtitles.",
        ],
      },
    ],
    faqs: [
      {
        question: "Do I have to upload a huge 4K video just to grab thumbnail ideas?",
        answer:
          "No. Thumbnail Studio performs video frame extraction locally inside your browser before sending compact sampled frames for concept generation.",
      },
      {
        question: "Can I sharpen a frame extracted from an older 720p clip?",
        answer:
          "Yes. Use Image Enhancer (/enhancer) to run 2x or 4x Real-ESRGAN upscaling and adjust brightness, contrast, and sharpness in your browser.",
      },
      {
        question: "Which containers work best for local extraction?",
        answer:
          "Standard MP4 (H.264/AAC), MOV, and WEBM files supported by modern browsers work smoothly.",
      },
    ],
    relatedLanding: {
      label: "Video to Thumbnail Generator",
      href: "/video-to-thumbnail-generator",
      description: "Dedicated page for turning MP4, MOV, and WEBM clips into covers.",
    },
  },
  {
    slug: "how-to-improve-youtube-thumbnail-ctr",
    path: "/learn/how-to-improve-youtube-thumbnail-ctr",
    title: "How to Improve YouTube Thumbnail Click-Through Rate",
    metaTitle: "How to Improve YouTube Thumbnail CTR — Practical Visual Packaging",
    metaDescription:
      "Practical, honest principles to improve YouTube thumbnail click-through rate (CTR): focal hierarchy, mobile contrast, curiosity gap pairing, and avoiding clickbait fatigue.",
    keywords: [
      "how to improve YouTube thumbnail CTR",
      "YouTube thumbnail click-through rate",
      "YouTube Thumbnail Generator",
      "thumbnail design tips",
    ],
    category: "Creator Strategy",
    readTime: "7 min read",
    datePublished: "2026-12-08",
    dateModified: "2026-12-08",
    summary:
      "Clear visual packaging habits that help genuine viewers notice and understand your video faster—without misleading clickbait that harms watch time.",
    primaryToolLabel: "Test 4 Thumbnail Concepts",
    primaryToolHref: "/?tool=thumbnail",
    secondaryToolLabel: "Compare 16:9 Packaging Workflow",
    secondaryToolHref: "/ai-youtube-thumbnail-maker",
    keyTakeaways: [
      "Strong thumbnails create an immediate visual question that the title sharpens—never just duplicating every word.",
      "Limit each composition to one clear focal subject and at most 2–3 supporting visual elements.",
      "High foreground-to-background luminance contrast matters more than flashy neon borders.",
      "Honest alignment between thumbnail promise and the first 30 seconds protects audience retention alongside CTR.",
    ],
    sections: [
      {
        heading: "1. Pair the Thumbnail With the Title (Don't Repeat It)",
        paragraphs: [
          "Viewers see the thumbnail first and scan the title second. If both say the exact same phrase, you waste half your packaging space.",
          "Let the thumbnail communicate emotion, scale, or visual contrast—and let the title supply the specific context or curiosity hook.",
        ],
        bullets: [
          "Weak pairing: Title says '3 Desk Lighting Mistakes' and thumbnail shows tiny text reading '3 Desk Lighting Mistakes'.",
          "Stronger pairing: Thumbnail shows a dramatic split between harsh overhead glare vs. clean studio lighting, while the title explains 'Fix Bad Desk Lighting in 5 Minutes'.",
        ],
      },
      {
        heading: "2. Aim for Instant Two-Second Recognition on Mobile",
        paragraphs: [
          "Most YouTube impressions occur on small smartphone screens. Tiny collage grids, thin fonts, and crowded backgrounds collapse into visual noise.",
          "Design around one unmistakable primary subject occupying generous frame space, backed by clear tonal separation between subject and scenery.",
        ],
      },
      {
        heading: "3. Draft Multiple Directions Before Picking One",
        paragraphs: [
          "Relying on your very first visual idea makes it hard to spot clutter. Generating four contrasting concepts inside GetYourThumbnail—Action, Emotional Close-Up, Mystery, and Cinematic Poster—forces you to evaluate different emotional hooks side by side.",
          "Whenever two concepts look equally appealing, pick the simpler composition with cleaner silhouette readability at small thumbnail sizes.",
        ],
      },
      {
        heading: "4. Match Visual Promise With Your Opening Seconds",
        paragraphs: [
          "Misleading covers may trigger initial curiosity clicks, but rapid early drop-offs hurt viewer trust and long-term channel growth. Make sure the color mood, central subject, and core tension shown in your thumbnail genuinely appear in your video.",
        ],
        tip: "Pair strong visuals with accurate subtitles (/?tool=captions) and concise Shorts teasers (/shorts) so viewers stay engaged across discovery surfaces.",
      },
    ],
    faqs: [
      {
        question: "What is a good YouTube thumbnail click-through rate?",
        answer:
          "Healthy CTR varies widely by niche, audience size, and traffic source—browse and suggested impressions naturally carry different CTR ranges than subscriber feeds. Compare each upload against your own channel's past videos in YouTube Studio rather than chasing one universal number.",
      },
      {
        question: "Does changing an underperforming thumbnail later help?",
        answer:
          "Yes, creators often refresh unclear or overly dark covers in YouTube Studio when impressions are steady but viewers hesitate to click, ensuring the new cover cleanly clarifies the video's real topic.",
      },
      {
        question: "How can GetYourThumbnail help speed up thumbnail iteration?",
        answer:
          "Thumbnail Studio generates four contrasting AI directions (Action, Emotional Close-Up, Mystery, Cinematic Poster) from your topic or local video frames, letting you compare clear compositions in seconds before exporting crisp 16:9 PNGs.",
      },
    ],
    relatedLanding: {
      label: "Free YouTube Thumbnail Maker",
      href: "/free-youtube-thumbnail-maker",
      description: "Free zero-watermark workflow to generate and sharpen covers.",
    },
  },
];

export function getGuideBySlug(slug: string): GuideArticleData | undefined {
  return GUIDE_ARTICLES.find((g) => g.slug === slug);
}

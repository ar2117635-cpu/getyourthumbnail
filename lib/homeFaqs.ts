import type { FaqEntry } from "@/lib/seo";

export const HOME_FAQS: FaqEntry[] = [
  {
    question: "Is GetYourThumbnail really a free AI thumbnail generator?",
    answer:
      "Yes. You can sample frames from your video or enter a topic description, generate 4 AI thumbnail concepts, create custom 16:9, 9:16, or 1:1 thumbnail images, and download PNG files directly with no paid plan required.",
  },
  {
    question: "Do I have to upload my entire video file to generate a thumbnail?",
    answer:
      "No. In Thumbnail Studio, video frame sampling runs locally inside your browser on MP4, MOV, or WEBM files. Only the sampled frames and your optional description are sent to analyze concepts.",
  },
  {
    question: "What thumbnail sizes and aspect ratios are supported?",
    answer:
      "Thumbnail Studio supports 16:9 (standard YouTube widescreen thumbnails), 9:16 (vertical Shorts covers), and 1:1 (square social posts), downloadable as PNG files. You can also upscale output images 2x or 4x in the Image Enhancer.",
  },
  {
    question: "What other creator tools are included in GetYourThumbnail?",
    answer:
      "Alongside the AI Thumbnail Studio, GetYourThumbnail includes AI Caption Studio (SRT and VTT subtitles), Browser Image Enhancer (Real-ESRGAN 2x/4x upscaler), Video to Shorts (9:16 MP4 converter), AI Smart Clips, and Video to Transcript.",
  },
];

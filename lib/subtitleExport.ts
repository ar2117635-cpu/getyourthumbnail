export type ExportableSegment = {
  start: number;
  end: number;
  text: string;
  speaker?: string;
};

/**
 * Strictly validate and sanitize segments before export.
 * Rejects NaN, Infinity, -Infinity, negative start times, end <= start, and blank text.
 */
export function sanitizeExportSegments(
  segments: ExportableSegment[]
): ExportableSegment[] {
  return segments
    .map((item) => ({
      start: Number(item.start),
      end: Number(item.end),
      text: String(item.text || "").trim(),
      speaker:
        typeof item.speaker === "string" && item.speaker.trim()
          ? item.speaker.trim()
          : undefined,
    }))
    .filter(
      (item) =>
        Number.isFinite(item.start) &&
        Number.isFinite(item.end) &&
        item.start >= 0 &&
        item.end > item.start &&
        item.text.length > 0
    );
}

export function formatSrtTimestamp(seconds: number): string {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const secs = Math.floor(safe % 60);
  const milliseconds = Math.floor((safe % 1) * 1000);

  return (
    String(hours).padStart(2, "0") +
    ":" +
    String(minutes).padStart(2, "0") +
    ":" +
    String(secs).padStart(2, "0") +
    "," +
    String(milliseconds).padStart(3, "0")
  );
}

export function formatVttTimestamp(seconds: number): string {
  return formatSrtTimestamp(seconds).replace(",", ".");
}

export function formatReadableTimestamp(seconds: number): string {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const secs = Math.floor(safe % 60);

  if (hours > 0) {
    return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(
      2,
      "0"
    )}:${String(secs).padStart(2, "0")}`;
  }
  return `${String(minutes).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function buildSrtContent(segments: ExportableSegment[]): string {
  const valid = sanitizeExportSegments(segments);
  return valid
    .map(
      (item, index) =>
        `${index + 1}\n${formatSrtTimestamp(item.start)} --> ${formatSrtTimestamp(
          item.end
        )}\n${item.text}\n`
    )
    .join("\n");
}

export function buildVttContent(segments: ExportableSegment[]): string {
  const valid = sanitizeExportSegments(segments);
  return (
    "WEBVTT\n\n" +
    valid
      .map(
        (item) =>
          `${formatVttTimestamp(item.start)} --> ${formatVttTimestamp(
            item.end
          )}\n${item.text}\n`
      )
      .join("\n")
  );
}

export function buildTranscriptTextContent(
  segments: ExportableSegment[],
  options?: {
    includeTimestamps?: boolean;
    includeSpeakers?: boolean;
    summary?: string;
  }
): string {
  const valid = sanitizeExportSegments(segments);
  const lines: string[] = [];

  if (options?.summary?.trim()) {
    lines.push("Summary:", options.summary.trim(), "");
  }

  for (const item of valid) {
    const parts: string[] = [];
    if (options?.includeTimestamps !== false) {
      parts.push(`[${formatReadableTimestamp(item.start)}]`);
    }
    if (options?.includeSpeakers !== false && item.speaker) {
      parts.push(`${item.speaker}:`);
    }
    parts.push(item.text);
    lines.push(parts.join(" "));
  }

  return lines.join("\n");
}

export function downloadExportFile(
  filename: string,
  content: string,
  mimeType = "text/plain;charset=utf-8"
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = filename;
  link.click();

  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

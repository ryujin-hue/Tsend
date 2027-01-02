export interface LogEntry {
  msg: string;
  status: "sent" | "failed" | "info";
  time: string;
}

export interface CaptionPreset {
  id: string;
  name: string;
  caption: string;
}

export interface SavedTopic {
  messageThreadId: number;
  name: string;
}

export interface ChunkPreviewItem {
  label: string;
  count: number;
  kind: "album" | "single";
}

export interface RateLimitInfo {
  target: string;
  remainingSeconds: number;
  totalSeconds: number;
}

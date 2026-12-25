export const MAX_IMAGE_BYTES: number;
export const MAX_VIDEO_BYTES: number;
export const MAX_VALIDATE_BYTES: number;
export const MAX_MULTIPART_BYTES: number;
export const MAX_BATCH_FILES: number;
export const MAX_SESSION_BYTES: number;
export const MEDIA_RETENTION_DAYS: number;

export const CONTENT_SECURITY_POLICY: string;
export const APP_SECURITY_HEADERS: Record<string, string>;
export const API_SECURITY_HEADERS: Record<string, string>;

export interface DetectedMedia {
  fileType: "image" | "video";
  mimeType: string;
  extension: string;
}

export interface MediaValidationResult {
  ok: boolean;
  status?: number;
  code?: string;
  description?: string;
  media?: DetectedMedia & { fileSize: number };
}

export function detectMediaFromBytes(input: Uint8Array | ArrayLike<number> | null | undefined): DetectedMedia | null;
export function sanitizeOriginalName(input: unknown): string;
export function createSafeFileName(extension: string): string;
export function limitForMediaType(fileType: "image" | "video" | string): number;
export function describeSizeLimit(mimeType: string): string;
export function readBodyWithLimit(request: Request, maxBytes: number): Promise<{ tooLarge: boolean; bytes: Uint8Array }>;
export function createSlidingWindowLimiter(options: { limit: number; windowMs: number }): {
  check(key: string, now?: number): { allowed: boolean; retryAfterSeconds: number };
};
export function validateMediaUpload(bytes: Uint8Array): MediaValidationResult;

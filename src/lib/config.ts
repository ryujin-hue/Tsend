import {
  MAX_BATCH_FILES,
  MAX_IMAGE_BYTES,
  MAX_SESSION_BYTES,
  MAX_VIDEO_BYTES,
  MEDIA_RETENTION_DAYS,
} from "../../shared/media-security.mjs";

export const MAX_FILE_SIZE = MAX_IMAGE_BYTES; // 10MB image limit
export const MAX_VIDEO_SIZE = MAX_VIDEO_BYTES; // 50MB video upload limit
export const ALLOWED_TYPES = [
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
  "video/mp4",
  "video/quicktime",
  "video/webm",
];
export const ALLOWED_ACCEPT =
  "image/jpeg,image/png,image/gif,image/webp,video/mp4,video/quicktime,video/webm,.jpg,.jpeg,.png,.gif,.webp,.mp4,.mov,.webm";
export const MEDIA_CONCURRENCY = 3;
export const SEND_CONCURRENCY = 3;
export { MAX_BATCH_FILES, MAX_SESSION_BYTES, MEDIA_RETENTION_DAYS };
export const THUMBNAIL_SIZE = 300;

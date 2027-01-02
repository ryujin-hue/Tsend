import {
  createSafeFileName,
  detectMediaFromBytes,
  sanitizeOriginalName,
  type DetectedMedia,
  type MediaValidationResult,
} from "../../shared/media-security.mjs";
import { getWorkspaceHeaders } from "./client-token";
import { isNativeCapacitorPlatform } from "./capacitor";

export class MediaValidationError extends Error {
  status: number;
  code: string;

  constructor(message: string, status = 400, code = "INVALID_MEDIA") {
    super(message);
    this.name = "MediaValidationError";
    this.status = status;
    this.code = code;
  }
}

export async function detectFileMedia(blob: Blob): Promise<DetectedMedia | null> {
  const head = new Uint8Array(await blob.slice(0, 128).arrayBuffer());
  return detectMediaFromBytes(head);
}

export async function validateMediaOnServer(blob: Blob): Promise<MediaValidationResult["media"] | null> {
  // Native Capacitor APK does not host Cloudflare Pages Functions.
  if (isNativeCapacitorPlatform()) return null;

  let res: Response;
  try {
    res = await fetch("/api/media/validate", {
      method: "POST",
      headers: {
        "Content-Type": "application/octet-stream",
        ...getWorkspaceHeaders(),
      },
      body: blob,
    });
  } catch {
    throw new MediaValidationError("Pelayar tidak dapat menghubungi pelayan pengesahan fail.", 0, "NETWORK_ERROR");
  }

  // Local `next dev`, static hosts, or SPA fallbacks have no Pages Functions;
  // the client-side magic-byte check still applies.
  if (res.status === 404 || res.status === 405 || res.status === 501) return null;

  const contentType = (res.headers.get("content-type") || "").toLowerCase();
  const rawText = await res.text().catch(() => "");
  if (contentType.includes("text/html") || /^\s*<!doctype|^\s*<html/i.test(rawText)) {
    return null;
  }

  let data: (MediaValidationResult & { ok: boolean }) | null = null;
  if (rawText) {
    try {
      data = JSON.parse(rawText) as MediaValidationResult & { ok: boolean };
    } catch {
      data = null;
    }
  }

  if (!res.ok || !data?.ok) {
    throw new MediaValidationError(
      data?.description ||
        (res.status === 200
          ? "Respons pengesahan pelayan tidak sah. Semak fail dan cuba semula."
          : `Pengesahan fail gagal (HTTP ${res.status}).`),
      res.status,
      data?.code || "VALIDATION_FAILED"
    );
  }
  return data.media ?? null;
}

function addDays(iso: string, days: number): string {
  const date = new Date(iso);
  date.setDate(date.getDate() + days);
  return date.toISOString();
}

export function addDaysIso(iso: string, days: number): string {
  return addDays(iso, days);
}

async function optimizeLargeImage(file: File): Promise<File> {
  // Keep animated GIFs untouched; canvas conversion would flatten their animation.
  if (file.size <= 10 * 1024 * 1024 || !["image/jpeg", "image/png", "image/webp"].includes(file.type)) return file;

  const url = URL.createObjectURL(file);
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new MediaValidationError(`Tidak dapat membaca imej ${file.name}.`, 415, "INVALID_IMAGE"));
      element.src = url;
    });

    // Resize very large images while preserving aspect ratio and transparency.
    const maxDimension = file.type === "image/png" ? 2200 : 2560;
    const scale = Math.min(1, maxDimension / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas tidak tersedia untuk pemampatan imej.");
    context.drawImage(image, 0, 0, canvas.width, canvas.height);

    const outputType = file.type;
    const qualities = outputType === "image/png" ? [undefined] : [0.84, 0.76, 0.68, 0.60];
    let bestBlob: Blob | null = null;
    for (const quality of qualities) {
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (result) => (result ? resolve(result) : reject(new Error("Pemampatan imej gagal."))),
          outputType,
          quality
        );
      });
      if (blob.type !== outputType) {
        if (outputType === "image/webp") return file;
        throw new Error("Pelayar tidak dapat mengekalkan format imej asal.");
      }
      if (!bestBlob || blob.size < bestBlob.size) bestBlob = blob;
      if (blob.size <= 10 * 1024 * 1024) {
        bestBlob = blob;
        break;
      }
    }

    // Never replace a source with a larger or invalid result.
    if (!bestBlob || bestBlob.size >= file.size) return file;
    return new File([bestBlob], file.name, { type: outputType, lastModified: file.lastModified });
  } finally {
    URL.revokeObjectURL(url);
  }
}

function makeThumbnail(bitmap: ImageBitmap): Promise<Blob> {
  const maxDim = 360;
  const scale = Math.min(1, maxDim / Math.max(bitmap.width || 1, bitmap.height || 1));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) return Promise.resolve(new Blob([], { type: "image/jpeg" }));
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob ?? new Blob([], { type: "image/jpeg" })), "image/jpeg", 0.82);
  });
}

/**
 * Re-encode an image through a canvas. Canvas encoding drops EXIF metadata
 * (GPS, camera data) and other embedded metadata. GIFs are kept as-is to keep
 * their animation; only their dimensions are read.
 */
async function sanitizeImage(
  blob: Blob,
  mimeType: string
): Promise<{ blob: Blob; thumbnailBlob: Blob; width: number; height: number }> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(blob);
  } catch {
    throw new MediaValidationError("Imej tidak dapat dibaca. Fail mungkin rosak.", 415, "INVALID_IMAGE");
  }
  try {
    const width = bitmap.width;
    const height = bitmap.height;
    if (!width || !height) {
      throw new MediaValidationError("Dimensi imej tidak sah.", 415, "INVALID_IMAGE");
    }
    const thumbnailBlob = await makeThumbnail(bitmap);

    if (mimeType === "image/gif") {
      return { blob, thumbnailBlob, width, height };
    }

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas tidak tersedia untuk memproses imej.");
    ctx.drawImage(bitmap, 0, 0);
    const quality = mimeType === "image/png" ? undefined : 0.92;
    const clean = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (result) => (result ? resolve(result) : reject(new Error("Gagal memproses imej."))),
        mimeType,
        quality
      );
    });
    if (clean.type !== mimeType) {
      // Some Android WebViews cannot encode WebP from canvas and fall back to PNG.
      // Keep the magic-byte-verified WebP blob rather than rejecting a valid image.
      if (mimeType === "image/webp") {
        return { blob, thumbnailBlob, width, height };
      }
      throw new MediaValidationError("Pelayar tidak dapat mengekalkan format imej asal.", 415, "UNSUPPORTED_MEDIA");
    }
    return { blob: clean, thumbnailBlob, width, height };
  } finally {
    bitmap.close();
  }
}

interface VideoMetadata {
  width: number | null;
  height: number | null;
  duration: number | null;
  thumbnailBlob: Blob;
}

function captureVideoThumbnail(video: HTMLVideoElement): Promise<Blob | null> {
  try {
    const maxDim = 360;
    const w = video.videoWidth || 1;
    const h = video.videoHeight || 1;
    const scale = Math.min(1, maxDim / Math.max(w, h));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(w * scale));
    canvas.height = Math.max(1, Math.round(h * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) return Promise.resolve(null);
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    return new Promise((resolve) => {
      canvas.toBlob((frame) => resolve(frame ?? null), "image/jpeg", 0.8);
    });
  } catch {
    return Promise.resolve(null);
  }
}

function readVideoMetadata(blob: Blob): Promise<VideoMetadata> {
  const emptyThumb = new Blob([], { type: "image/jpeg" });
  const fallback: VideoMetadata = { width: null, height: null, duration: null, thumbnailBlob: emptyThumb };
  if (typeof document === "undefined") return Promise.resolve(fallback);
  const url = URL.createObjectURL(blob);
  return new Promise((resolve) => {
    const video = document.createElement("video");
    video.preload = "auto";
    video.muted = true;
    video.playsInline = true;
    let settled = false;
    const finish = (meta: VideoMetadata) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      video.onloadedmetadata = null;
      video.onseeked = null;
      video.onerror = null;
      video.removeAttribute("src");
      URL.revokeObjectURL(url);
      resolve(meta);
    };
    const timer = window.setTimeout(() => finish(fallback), 3000);
    video.onerror = () => finish(fallback);
    video.onloadedmetadata = () => {
      const meta = {
        width: video.videoWidth || null,
        height: video.videoHeight || null,
        duration: Number.isFinite(video.duration) && video.duration >= 0 ? Number(video.duration.toFixed(2)) : null,
      };
      // Capture a poster frame so grids can render an <img> instead of a <video>.
      try {
        video.currentTime = meta.duration && meta.duration > 0 ? Math.min(0.1, meta.duration / 2) : 0;
      } catch {
        finish({ ...meta, thumbnailBlob: emptyThumb });
      }
    };
    video.onseeked = () => {
      void captureVideoThumbnail(video).then((frame) =>
        finish({
          width: video.videoWidth || null,
          height: video.videoHeight || null,
          duration: Number.isFinite(video.duration) && video.duration >= 0 ? Number(video.duration.toFixed(2)) : null,
          thumbnailBlob: frame && frame.size > 0 ? frame : emptyThumb,
        })
      );
    };
    video.src = url;
  });
}

export interface PreparedMedia {
  blob: Blob;
  thumbnailBlob: Blob;
  fileType: "image" | "video";
  mimeType: string;
  extension: string;
  safeFileName: string;
  originalName: string;
  fileSize: number;
  width: number | null;
  height: number | null;
  duration: number | null;
}

export interface PrepareMediaOptions {
  optimizeLarge?: boolean;
  onStage?: (progress: number) => void;
  /** Skip the server validation call (only used when retrying a stored file). */
  skipServerValidation?: boolean;
}

/**
 * Full client intake pipeline:
 * optional large-image optimization -> magic bytes -> server validation ->
 * EXIF strip / media metadata -> UUID safe file name.
 */
export async function prepareMediaFile(file: File, options: PrepareMediaOptions = {}): Promise<PreparedMedia> {
  const { optimizeLarge = false, onStage, skipServerValidation = false } = options;
  onStage?.(5);

  const workingFile = optimizeLarge ? await optimizeLargeImage(file) : file;

  const detected = await detectFileMedia(workingFile);
  if (!detected) {
    throw new MediaValidationError(
      "Kandungan fail tidak sah. Hanya gambar JPEG/PNG/WebP/GIF atau video MP4/MOV/WebM sebenar dibenarkan.",
      415,
      "UNSUPPORTED_MEDIA"
    );
  }

  onStage?.(30);
  if (!skipServerValidation) {
    const serverMedia = await validateMediaOnServer(workingFile);
    if (serverMedia && serverMedia.mimeType !== detected.mimeType) {
      throw new MediaValidationError(
        "Jenis fail tidak sepadan dengan kandungan sebenar.",
        415,
        "MIME_MISMATCH"
      );
    }
  }
  onStage?.(55);

  const originalName = sanitizeOriginalName(file.name);
  const safeFileName = createSafeFileName(detected.extension);

  if (detected.fileType === "image") {
    const clean = await sanitizeImage(workingFile, detected.mimeType);
    onStage?.(85);
    return {
      blob: clean.blob,
      thumbnailBlob: clean.thumbnailBlob,
      fileType: "image",
      mimeType: detected.mimeType,
      extension: detected.extension,
      safeFileName,
      originalName,
      fileSize: clean.blob.size,
      width: clean.width,
      height: clean.height,
      duration: null,
    };
  }

  const meta = await readVideoMetadata(workingFile);
  onStage?.(85);
  return {
    blob: workingFile,
    thumbnailBlob: meta.thumbnailBlob,
    fileType: "video",
    mimeType: detected.mimeType,
    extension: detected.extension,
    safeFileName,
    originalName,
    fileSize: workingFile.size,
    width: meta.width,
    height: meta.height,
    duration: meta.duration,
  };
}

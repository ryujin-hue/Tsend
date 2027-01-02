import { BOT_TOKEN_HEADER } from "./client-token";
import { isNativeCapacitorPlatform } from "./capacitor";
import { SEND_CONCURRENCY } from "./config";
import { runConcurrent } from "./media-queue";
import {
  getImageRecordById,
  updateImagesStatus,
  updateJob,
  type MediaStatus,
  type SendJobItem,
  type SendRecordItem,
  type WatermarkSettings,
} from "./local-store";

export interface BotInfoResponse {
  connected: boolean;
  username?: string;
  firstName?: string;
  error?: string;
}

export interface DetectedChat {
  chatId: string;
  name: string;
  type: string;
}

interface TelegramApiResult<T> {
  ok: boolean;
  result?: T;
  description?: string;
  error_code?: number;
  parameters?: {
    retry_after?: number;
  };
}

function getRetryDelay(error: TelegramApiResult<unknown>): number | null {
  const retryAfter = error.parameters?.retry_after;
  if (error.error_code !== 429 || typeof retryAfter !== "number" || !Number.isFinite(retryAfter) || retryAfter < 0) {
    return null;
  }
  // Telegram is the sole source of the wait duration. Do not clamp or invent a fallback.
  return retryAfter * 1000;
}

function isRetryableTelegramError(error: TelegramApiResult<unknown>): boolean {
  return getRetryDelay(error) !== null;
}

let proxyAvailable: boolean | null = null;
const activeJobIds = new Set<string>();

function isHtmlPayload(res: Response, bodyText: string): boolean {
  const ct = (res.headers.get("content-type") || "").toLowerCase();
  return ct.includes("text/html") || /^\s*<!doctype|^\s*<html/i.test(bodyText);
}

function redactToken(text: string, botToken: string): string {
  const token = botToken.trim();
  let out = text;
  if (token) out = out.split(token).join("[REDACTED]");
  return out.replace(/\b\d{5,15}:[A-Za-z0-9_-]{20,}\b/g, "[REDACTED]");
}

async function parseTelegramResponse<T>(
  res: Response,
  botToken: string
): Promise<TelegramApiResult<T>> {
  const rawText = await res.text().catch(() => "");
  if (rawText) {
    try {
      const parsed = JSON.parse(rawText) as TelegramApiResult<T>;
      if (parsed && typeof parsed === "object" && "ok" in parsed) {
        if (parsed.error_code === undefined && res.status === 429) {
          parsed.error_code = 429;
        }
        if (parsed.error_code === 429 && typeof parsed.parameters?.retry_after !== "number") {
          const retryHeader = Number(res.headers.get("retry-after") || "");
          if (Number.isFinite(retryHeader) && retryHeader >= 0) {
            parsed.parameters = { ...parsed.parameters, retry_after: retryHeader };
          }
        }
        if (typeof parsed.description === "string") {
          parsed.description = redactToken(parsed.description, botToken);
        }
        return parsed;
      }
    } catch {
      // Fall through to descriptive error below.
    }
  }
  if (res.status === 200) {
    return {
      ok: false,
      description:
        "Pelayan memulangkan respons tidak sah (bukan JSON). Semak sambungan atau tetapan proksi.",
    };
  }
  return {
    ok: false,
    error_code: res.status,
    description: `Ralat sambungan Telegram (HTTP ${res.status}).`,
  };
}

async function callTelegram<T>(
  botToken: string,
  method: string,
  options: {
    httpMethod?: "GET" | "POST";
    query?: string;
    jsonBody?: Record<string, unknown>;
    formData?: FormData;
    buildFormData?: () => FormData;
  } = {}
): Promise<TelegramApiResult<T>> {
  const token = botToken.trim();
  if (!token) {
    return { ok: false, description: "Telegram Bot Token belum ditetapkan di Settings." };
  }

  const httpMethod = options.httpMethod ?? "POST";
  const query = options.query ? `?${options.query}` : "";
  const isIdempotentRead = httpMethod === "GET";

  const tryFetch = async (url: string, useHeaderToken: boolean) => {
    const headers: Record<string, string> = {};
    if (useHeaderToken) headers[BOT_TOKEN_HEADER] = token;

    let body: BodyInit | undefined;
    if (httpMethod === "POST") {
      if (options.buildFormData) {
        body = options.buildFormData();
      } else if (options.formData) {
        body = options.formData;
      } else if (options.jsonBody) {
        headers["Content-Type"] = "application/json";
        body = JSON.stringify(options.jsonBody);
      }
    }

    return fetch(url, { method: httpMethod, headers, body });
  };

  let res: Response | null = null;
  const nativeApk = isNativeCapacitorPlatform();

  // Prefer Cloudflare Pages Function proxy on web.
  // In native Capacitor APK mode, `/api/telegram/[method]` does not exist, so
  // skip the relative proxy and call the official Telegram Bot API directly.
  if (!nativeApk && proxyAvailable !== false) {
    try {
      const candidate = await tryFetch(`/api/telegram/${method}${query}`, true);
      if (candidate.status === 404 || candidate.status === 405) {
        // Route genuinely does not exist on this host; safe to fall back.
        proxyAvailable = false;
      } else {
        // Check for HTML SPA fallback (200 text/html) which never reached Telegram.
        const cloneText = await candidate.clone().text().catch(() => "");
        if (isHtmlPayload(candidate, cloneText)) {
          proxyAvailable = false;
        } else {
          proxyAvailable = true;
          res = candidate;
        }
      }
    } catch (err) {
      // Never auto-resend a non-idempotent POST directly after a network error:
      // Telegram may already have accepted the upload, which causes duplicates.
      if (!isIdempotentRead) {
        const msg = err instanceof Error ? redactToken(err.message, token) : "Ralat rangkaian";
        return {
          ok: false,
          description: `Sambungan terputus semasa menghantar (${msg}). Semak group sebelum cuba semula untuk elak mesej berganda.`,
        };
      }
      // For GET checks only, fall back for this call without permanently disabling the proxy.
    }
  }

  // Direct Telegram Bot API (native APK mode, hosts without Functions, or idempotent GET fallback)
  if (!res) {
    try {
      res = await tryFetch(`https://api.telegram.org/bot${token}/${method}${query}`, false);
    } catch (err) {
      const msg = err instanceof Error ? redactToken(err.message, token) : "Ralat rangkaian";
      return { ok: false, description: `Tidak dapat menghubungi Telegram: ${msg}` };
    }
  }

  return parseTelegramResponse<T>(res, token);
}

export async function verifyBotToken(botToken: string): Promise<BotInfoResponse> {
  if (!botToken.trim()) return { connected: false };
  try {
    const res = await callTelegram<{ username?: string; first_name?: string }>(
      botToken,
      "getMe",
      { httpMethod: "GET" }
    );
    if (res.ok && res.result) {
      return {
        connected: true,
        username: res.result.username,
        firstName: res.result.first_name,
      };
    }
    return { connected: false, error: res.description || "Token tidak sah" };
  } catch (err) {
    return {
      connected: false,
      error: err instanceof Error ? redactToken(err.message, botToken) : "Gagal menyemak token",
    };
  }
}

export async function fetchRecentChats(botToken: string): Promise<DetectedChat[]> {
  const res = await callTelegram<
    Array<{
      message?: { chat?: { id: number; title?: string; username?: string; first_name?: string; type: string } };
      channel_post?: { chat?: { id: number; title?: string; username?: string; first_name?: string; type: string } };
      my_chat_member?: { chat?: { id: number; title?: string; username?: string; first_name?: string; type: string } };
    }>
  >(botToken, "getUpdates", { httpMethod: "GET", query: "limit=100&timeout=0" });

  if (!res.ok || !Array.isArray(res.result)) {
    throw new Error(res.description || "Gagal mengambil senarai chat");
  }

  const map = new Map<string, DetectedChat>();
  for (const update of res.result) {
    const chat =
      update.message?.chat ||
      update.channel_post?.chat ||
      update.my_chat_member?.chat;
    if (chat) {
      const id = String(chat.id);
      map.set(id, {
        chatId: id,
        name: chat.title || chat.username || chat.first_name || "Unknown",
        type: chat.type,
      });
    }
  }
  return Array.from(map.values());
}

export interface CreatedForumTopic {
  messageThreadId: number;
  name: string;
}

export async function createTelegramForumTopic(
  botToken: string,
  chatId: string,
  name: string
): Promise<CreatedForumTopic> {
  const cleanName = name.trim().slice(0, 128);
  if (!cleanName) throw new Error("Nama Topic diperlukan.");
  const res = await callTelegram<{ message_thread_id: number }>(botToken, "createForumTopic", {
    httpMethod: "POST",
    jsonBody: { chat_id: chatId, name: cleanName },
  });
  if (!res.ok || !res.result?.message_thread_id) {
    throw new Error(res.description || "Gagal mencipta Forum Topic. Pastikan bot admin dan Forum Topics diaktifkan.");
  }
  return { messageThreadId: res.result.message_thread_id, name: cleanName };
}

export async function sendFileToTopic(
  botToken: string,
  chatId: string,
  messageThreadId: number | null,
  file: File,
  caption?: string
): Promise<number> {
  const sendAsPhoto =
    /^image\/(jpeg|png)$/.test(file.type) && file.size <= 10 * 1024 * 1024;
  const sendAsVideo = file.type === "video/mp4";
  const method = sendAsPhoto ? "sendPhoto" : sendAsVideo ? "sendVideo" : "sendDocument";
  const field = sendAsPhoto ? "photo" : sendAsVideo ? "video" : "document";
  const cleanCaption = (caption || "").slice(0, 1024);

  const buildFormData = () => {
    const formData = new FormData();
    formData.append("chat_id", chatId);
    if (messageThreadId !== null) formData.append("message_thread_id", String(messageThreadId));
    formData.append(field, file, file.name);
    if (cleanCaption) {
      formData.append("caption", cleanCaption);
      formData.append("parse_mode", "HTML");
    }
    return formData;
  };

  for (let attempt = 1; attempt <= 3; attempt++) {
    const res = await callTelegram<{ message_id: number }>(botToken, method, {
      httpMethod: "POST",
      buildFormData,
    });
    if (res.ok && res.result?.message_id) return res.result.message_id;
    const retryDelay = getRetryDelay(res);
    if (retryDelay !== null && attempt < 3) {
      await sleep(retryDelay);
      continue;
    }
    throw new Error(res.description || `Telegram gagal menghantar ${file.name}`);
  }
  throw new Error(`Telegram gagal menghantar ${file.name} selepas 3 percubaan.`);
}

export async function sendTestMessage(botToken: string, chatId: string): Promise<void> {
  const res = await callTelegram(botToken, "sendMessage", {
    httpMethod: "POST",
    jsonBody: {
      chat_id: chatId,
      text: "Connection Test: Tsend berjaya disambungkan ke group/channel ini.",
    },
  });
  if (!res.ok) {
    throw new Error(res.description || "Gagal menghantar mesej ujian");
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function applyWatermark(blob: Blob, settings?: WatermarkSettings): Promise<Blob> {
  // Never flatten animated GIFs.
  if (
    !blob.type.startsWith("image/") ||
    blob.type === "image/gif" ||
    !settings?.enabled ||
    (settings.mode !== "logo" && !settings.text.trim()) ||
    typeof document === "undefined"
  ) {
    return blob;
  }
  const bitmap = await createImageBitmap(blob);
  try {
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const context = canvas.getContext("2d");
    if (!context) return blob;
    context.drawImage(bitmap, 0, 0);
    if (settings.mode === "logo") {
      const logo = new Image();
      const logoLoaded = await new Promise<boolean>((resolve) => {
        logo.onload = () => resolve(true);
        logo.onerror = () => resolve(false);
        logo.src = "/brand/tsend-logo-watermark.svg";
      });
      if (logoLoaded) {
        const maxWidth = Math.round(Math.min(canvas.width, canvas.height) * 0.24);
        const ratio = logo.naturalWidth > 0 ? logo.naturalHeight / logo.naturalWidth : 1;
        const width = Math.min(maxWidth, canvas.width * 0.35);
        const height = width * ratio;
        const padding = Math.max(12, Math.round(width * 0.08));
        let x = canvas.width - width - padding;
        let y = canvas.height - height - padding;
        if (settings.position === "bottom-left") x = padding;
        if (settings.position === "center") { x = (canvas.width - width) / 2; y = (canvas.height - height) / 2; }
        context.globalAlpha = Math.min(1, Math.max(0.1, settings.opacity));
        context.drawImage(logo, x, y, width, height);
        context.globalAlpha = 1;
      }
    } else {
      const fontSize = Math.max(16, Math.round(Math.min(canvas.width, canvas.height) * 0.035));
      const padding = Math.max(12, Math.round(fontSize * 0.65));
      context.font = `600 ${fontSize}px Arial, sans-serif`;
      context.textBaseline = "middle";
      const textWidth = context.measureText(settings.text).width;
      let x = padding;
      let y = canvas.height / 2;
      if (settings.position === "bottom-right") {
        x = Math.max(padding, canvas.width - textWidth - padding);
        y = canvas.height - padding - fontSize / 2;
      } else if (settings.position === "bottom-left") {
        y = canvas.height - padding - fontSize / 2;
      } else {
        x = Math.max(padding, (canvas.width - textWidth) / 2);
      }
      context.globalAlpha = Math.min(1, Math.max(0.1, settings.opacity));
      context.fillStyle = "#ffffff";
      context.shadowColor = "rgba(0,0,0,0.7)";
      context.shadowBlur = Math.max(2, fontSize * 0.15);
      context.fillText(settings.text, x, y);
    }
    const outputMime = blob.type === "image/png" ? "image/png" : "image/jpeg";
    const quality = outputMime === "image/png" ? undefined : 0.92;
    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (result) =>
          result
            ? resolve(result)
            : reject(new Error("Gagal menghasilkan imej tera air.")),
        outputMime,
        quality
      );
    });
  } finally {
    bitmap.close();
  }
}

function toUploadFile(blob: Blob, fileName: string): File {
  const name =
    blob.type === "image/jpeg"
      ? fileName.replace(/\.[^.]+$/, "") + ".jpg"
      : blob.type === "image/png"
      ? fileName.replace(/\.[^.]+$/, "") + ".png"
      : fileName;
  return new File([blob], name, { type: blob.type || "application/octet-stream" });
}

function expandCaption(template: string, fileName: string, index: number): string {
  const date = new Date();
  const formattedDate = `${String(date.getDate()).padStart(2, "0")}/${String(date.getMonth() + 1).padStart(2, "0")}/${date.getFullYear()}`;
  const filename = fileName.replace(/\.[^.]+$/, "");
  return template.replace(/\{filename\}/g, filename).replace(/\{index\}/g, String(index)).replace(/\{date\}/g, formattedDate);
}

/** Choose the Telegram method that matches the real media type and size limit. */
function telegramMethodForMime(mimeType: string, fileSize?: number): "sendPhoto" | "sendVideo" | "sendDocument" {
  if (mimeType === "image/jpeg" || mimeType === "image/png") {
    if (typeof fileSize === "number" && fileSize > 10 * 1024 * 1024) return "sendDocument";
    return "sendPhoto";
  }
  if (mimeType === "video/mp4") return "sendVideo";
  return "sendDocument";
}

const cancelRequestedJobs = new Set<string>();
const cancelStorageKey = (jobId: string) => `tsend_cancel_job_${jobId}`;

/** Request cancellation from the current tab or another tab in the same browser. */
export function requestCancelSendJob(jobId: string): void {
  cancelRequestedJobs.add(jobId);
  try {
    if (typeof window !== "undefined") window.localStorage.setItem(cancelStorageKey(jobId), "1");
  } catch {
    // The in-memory signal still works in this tab if storage is unavailable.
  }
}

export async function executeSendJob(
  initialJob: SendJobItem,
  botToken: string,
  options: {
    shouldCancel: () => boolean;
    onUpdate: (job: SendJobItem, logLine?: { msg: string; status: "sent" | "failed" | "info"; time: string }) => void;
    onRateLimit?: (info: { target: string; remainingSeconds: number; totalSeconds: number } | null) => void;
    onlyFailed?: boolean;
  }
): Promise<SendJobItem> {
  if (activeJobIds.has(initialJob.id)) {
    return initialJob;
  }
  activeJobIds.add(initialJob.id);
  try {
  cancelRequestedJobs.delete(initialJob.id);
  try {
    if (typeof window !== "undefined") window.localStorage.removeItem(cancelStorageKey(initialJob.id));
  } catch { /* Ignore unavailable storage. */ }
  const job: SendJobItem = {
    ...initialJob,
    batchId: initialJob.batchId || initialJob.id,
    media: (initialJob.media || []).map((item) => ({ ...item })),
    status: "processing",
    startedAt: new Date().toISOString(),
    records: initialJob.records.map((r) => ({ ...r })),
  };

  if (options.onlyFailed) {
    for (const r of job.records) {
      if (r.status === "failed") {
        r.status = "pending";
        r.errorMessage = null;
        r.progress = 0;
      }
    }
    job.failedSends = 0;
  }

  const shouldCancel = () => {
    if (cancelRequestedJobs.has(job.id) || options.shouldCancel()) return true;
    try {
      return typeof window !== "undefined" && window.localStorage.getItem(cancelStorageKey(job.id)) === "1";
    } catch {
      return false;
    }
  };

  const jobSnapshot = (): SendJobItem => ({
    ...job,
    media: job.media.map((item) => ({ ...item })),
    records: job.records.map((r) => ({ ...r })),
  });

  const setMediaState = (imageId: string, status: MediaStatus, progress: number) => {
    for (const item of job.media) {
      if (item.id !== imageId) continue;
      item.status = status;
      item.progress = Math.min(100, Math.max(0, Math.round(progress)));
    }
  };

  // Aggregate the per-target record states into one media status.
  const refreshMediaStatus = (imageId: string) => {
    const related = job.records.filter((r) => r.imageId === imageId);
    if (!related.length) return;
    const anyFailed = related.some((r) => r.status === "failed");
    const anyPending = related.some((r) => r.status === "pending");
    if (anyPending) {
      setMediaState(imageId, "uploading", 50);
      return;
    }
    setMediaState(imageId, anyFailed ? "failed" : "success", 100);
  };

  updateJob(job);
  options.onUpdate(jobSnapshot(), { msg: `Memulakan penghantaran (${job.records.filter(r => r.status === "pending").length} item)...`, status: "info", time: new Date().toLocaleTimeString() });

  const recalcCounts = () => {
    job.completedSends = job.records.filter((r) => r.status === "sent").length;
    job.failedSends = job.records.filter((r) => r.status === "failed").length;
  };

  const waitForTelegramRateLimit = async (error: TelegramApiResult<unknown>, target: string): Promise<boolean> => {
    const retryDelay = getRetryDelay(error);
    if (retryDelay === null) return false;
    const totalSeconds = Math.ceil(retryDelay / 1000);
    options.onUpdate(jobSnapshot(), {
      msg: `Telegram meminta jeda ${totalSeconds}s sebelum mencuba semula ${target}.`,
      status: "info",
      time: new Date().toLocaleTimeString(),
    });
    // Wait in short slices so the user can cancel even when Telegram
    // returns a long retry_after value.
    const deadline = Date.now() + retryDelay;
    options.onRateLimit?.({ target, remainingSeconds: totalSeconds, totalSeconds });
    try {
      while (Date.now() < deadline) {
        if (shouldCancel()) return false;
        const remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
        options.onRateLimit?.({ target, remainingSeconds: remaining, totalSeconds });
        await sleep(Math.min(1000, deadline - Date.now()));
      }
      return !shouldCancel();
    } finally {
      options.onRateLimit?.(null);
    }
  };

  const pendingRecords = job.records.filter((r) => r.status === "pending");
  const mimeForImage = (imageId: string) => job.media.find((item) => item.id === imageId)?.mimeType;

  type SendTask = { kind: "single"; record: SendRecordItem } | { kind: "album"; records: SendRecordItem[] };
  const tasks: SendTask[] = [];

  const isAlbumCompatible = (record: SendRecordItem) => {
    const mime = mimeForImage(record.imageId);
    // Legacy jobs have no media snapshot; keep the old album behaviour.
    if (!mime) return true;
    return mime === "image/jpeg" || mime === "image/png" || mime === "video/mp4";
  };

  if (job.sendAsAlbum && pendingRecords.length > 1) {
    // Group by target chat, then split media into album batches. All batches
    // run through the shared concurrency pool below.
    const byGroup = new Map<string, SendRecordItem[]>();
    for (const rec of pendingRecords) {
      const list = byGroup.get(rec.groupId) ?? [];
      list.push(rec);
      byGroup.set(rec.groupId, list);
    }
    const batchSize = Math.min(Math.max(2, job.albumSize), 10);
    for (const groupRecords of byGroup.values()) {
      const albumRecords: SendRecordItem[] = [];
      for (const rec of groupRecords) {
        if (isAlbumCompatible(rec)) albumRecords.push(rec);
        else tasks.push({ kind: "single", record: rec });
      }
      for (let i = 0; i < albumRecords.length; i += batchSize) {
        const batch = albumRecords.slice(i, i + batchSize);
        if (batch.length === 1) tasks.push({ kind: "single", record: batch[0] });
        else tasks.push({ kind: "album", records: batch });
      }
    }
  } else {
    for (const rec of pendingRecords) tasks.push({ kind: "single", record: rec });
  }

  // Bounded concurrency: up to SEND_CONCURRENCY tasks in flight. One failed
  // file or batch never cancels the other tasks.
  await runConcurrent(
    tasks,
    async (task) => {
      if (shouldCancel()) return;
      if (task.kind === "single") await sendSingleRecord(task.record);
      else await sendAlbumBatch(task.records);
    },
    SEND_CONCURRENCY
  );

  async function sendAlbumBatch(batch: SendRecordItem[]) {
    if (shouldCancel()) return;
    for (const rec of batch) setMediaState(rec.imageId, "uploading", 25);
    updateJob(job);
    options.onUpdate(jobSnapshot(), {
      msg: `Menyediakan batch (${batch.length} media) untuk "${batch[0].groupTitle}"...`,
      status: "info",
      time: new Date().toLocaleTimeString(),
    });

    try {
      const preparedFiles: Array<{ fieldName: string; file: File }> = [];
      const media: Array<Record<string, unknown>> = [];

      for (let idx = 0; idx < batch.length; idx++) {
        const rec = batch[idx];
        const img = await getImageRecordById(rec.imageId);
        if (!img) {
          throw new Error(`Gambar "${rec.imageName}" tidak dijumpai dalam pelayar.`);
        }
        const fieldName = `file${idx}`;
        const uploadBlob = await applyWatermark(img.blob, job.watermark);
        const uploadFile = toUploadFile(uploadBlob, img.safeFileName || img.fileName);
        preparedFiles.push({ fieldName, file: uploadFile });
        const itemCaption =
          idx === 0
            ? (job.caption ? expandCaption(job.caption, rec.imageName, job.records.findIndex((item) => item.id === rec.id) + 1) : img.caption || undefined)
            : undefined;
        media.push({
          type: img.mimeType === "video/mp4" ? "video" : "photo",
          media: `attach://${fieldName}`,
          ...(itemCaption ? { caption: itemCaption, parse_mode: "HTML" } : {}),
        });
        setMediaState(rec.imageId, "uploading", 60);
      }

      // Build fresh FormData on every attempt to avoid empty/corrupt multipart bodies on retry.
      const buildFormData = () => {
        const fd = new FormData();
        fd.append("chat_id", batch[0].groupChatId);
        if (batch[0].messageThreadId != null) {
          fd.append("message_thread_id", String(batch[0].messageThreadId));
        }
        for (const item of preparedFiles) {
          fd.append(item.fieldName, item.file, item.file.name);
        }
        fd.append("media", JSON.stringify(media));
        return fd;
      };

      // Stop before starting a new Telegram request if cancellation arrived during file preparation.
      if (shouldCancel()) return;
      updateJob(job);
      options.onUpdate(jobSnapshot());
      let res: TelegramApiResult<Array<{ message_id: number }>> | null = null;
      while (!shouldCancel()) {
        res = await callTelegram<Array<{ message_id: number }>>(
          botToken,
          "sendMediaGroup",
          { httpMethod: "POST", buildFormData }
        );
        if (res.ok || !isRetryableTelegramError(res)) break;
        const canContinue = await waitForTelegramRateLimit(res, "album");
        if (!canContinue) break;
      }

      // A request already accepted by Telegram must still be recorded as sent,
      // even if the user pressed Cancel while the network request was in flight.
      if (!res?.ok && shouldCancel()) return;
      if (!res?.ok) {
        throw new Error(res?.description || "Gagal menghantar album");
      }

      const now = new Date().toISOString();
      batch.forEach((rec, idx) => {
        rec.status = "sent";
        rec.sentAt = now;
        rec.updatedAt = now;
        rec.progress = 100;
        rec.errorMessage = null;
        rec.telegramMsgId = res.result?.[idx]?.message_id
          ? String(res.result[idx].message_id)
          : null;
        refreshMediaStatus(rec.imageId);
      });
      await updateImagesStatus(batch.map((r) => r.imageId), "sent");
      recalcCounts();
      updateJob(job);
      options.onUpdate(jobSnapshot(), {
        msg: `Album (${batch.length} media) dihantar ke "${batch[0].groupTitle}"`,
        status: "sent",
        time: new Date().toLocaleTimeString(),
      });
    } catch (err) {
      if (shouldCancel()) {
        updateJob(job);
        return;
      }
      const message = err instanceof Error ? err.message : "Ralat tidak diketahui";
      const now = new Date().toISOString();
      for (const rec of batch) {
        rec.status = "failed";
        rec.errorMessage = message;
        rec.retryCount += 1;
        rec.updatedAt = now;
        rec.progress = 100;
        refreshMediaStatus(rec.imageId);
      }
      await updateImagesStatus(batch.map((r) => r.imageId), "failed");
      recalcCounts();
      updateJob(job);
      options.onUpdate(jobSnapshot(), {
        msg: `Gagal hantar album ke "${batch[0].groupTitle}": ${message}`,
        status: "failed",
        time: new Date().toLocaleTimeString(),
      });
    }
  }

  async function sendSingleRecord(rec: SendRecordItem) {
    let attempt = 0;
    let lastError = "";
    let success = false;
    setMediaState(rec.imageId, "uploading", 25);
    updateJob(job);
    options.onUpdate(jobSnapshot());

    // Telegram may return 429 repeatedly during large multi-group sends.
    // Keep retrying using Telegram's retry_after instead of failing after 3 attempts.
    while (!success && !shouldCancel()) {
      attempt++;
      try {
        const img = await getImageRecordById(rec.imageId);
        if (!img) {
          lastError = `Gambar "${rec.imageName}" tidak dijumpai dalam pelayar.`;
          break;
        }
        const uploadBlob = await applyWatermark(img.blob, job.watermark);
        const uploadFile = toUploadFile(uploadBlob, img.safeFileName || img.fileName);
        const method = telegramMethodForMime(uploadFile.type || img.mimeType, uploadFile.size);
        const formData = new FormData();
        formData.append("chat_id", rec.groupChatId);
        if (rec.messageThreadId != null) {
          formData.append("message_thread_id", String(rec.messageThreadId));
        }
        const field = method === "sendPhoto" ? "photo" : method === "sendVideo" ? "video" : "document";
        formData.append(field, uploadFile, uploadFile.name);
        const caption = job.caption
          ? expandCaption(job.caption, rec.imageName, job.records.findIndex((item) => item.id === rec.id) + 1)
          : img.caption || "";
        if (caption) {
          formData.append("caption", caption);
          formData.append("parse_mode", "HTML");
        }

        // Do not start another upload if Cancel was pressed during preparation.
        if (shouldCancel()) break;
        setMediaState(rec.imageId, "uploading", 60);
        updateJob(job);
        options.onUpdate(jobSnapshot());
        const res = await callTelegram<{ message_id: number }>(
          botToken,
          method,
          { httpMethod: "POST", formData }
        );

        if (!res.ok) {
          lastError = res.description || "Gagal menghantar gambar";
          if (isRetryableTelegramError(res)) {
            const canContinue = await waitForTelegramRateLimit(res, "media");
            if (canContinue) continue;
            break;
          }
          break;
        }

        const now = new Date().toISOString();
        rec.status = "sent";
        rec.sentAt = now;
        rec.updatedAt = now;
        rec.progress = 100;
        rec.errorMessage = null;
        rec.telegramMsgId = res.result?.message_id ? String(res.result.message_id) : null;
        await updateImagesStatus([rec.imageId], "sent");
        success = true;
      } catch (err) {
        // A network failure may happen after Telegram accepted the upload.
        // Do not resend automatically because that could create duplicates.
        lastError = err instanceof Error ? err.message : "Ralat rangkaian";
        break;
      }
    }

    if (!success && !shouldCancel()) {
      rec.status = "failed";
      rec.errorMessage = lastError;
      rec.retryCount += attempt;
      rec.updatedAt = new Date().toISOString();
      rec.progress = 100;
      const anyOtherSent = job.records.some(
        (other) => other.imageId === rec.imageId && other.id !== rec.id && other.status === "sent"
      );
      if (!anyOtherSent) {
        await updateImagesStatus([rec.imageId], "failed");
      }
    }

    refreshMediaStatus(rec.imageId);
    recalcCounts();
    updateJob(job);
    options.onUpdate(
      jobSnapshot(),
      success
        ? {
            msg: `"${rec.imageName}" dihantar ke "${rec.groupTitle}"`,
            status: "sent",
            time: new Date().toLocaleTimeString(),
          }
        : shouldCancel()
        ? undefined
        : {
            msg: `Gagal "${rec.imageName}" → "${rec.groupTitle}": ${lastError}`,
            status: "failed",
            time: new Date().toLocaleTimeString(),
          }
    );
  }

  recalcCounts();
  if (shouldCancel()) {
    for (const item of job.media) {
      if (item.status === "uploading" && !job.records.some((r) => r.imageId === item.id && r.status !== "pending")) {
        item.status = "queued";
        item.progress = 0;
      }
    }
  }
  job.status = shouldCancel()
    ? "cancelled"
    : job.failedSends === job.totalSends && job.totalSends > 0
    ? "failed"
    : "completed";
  job.completedAt = new Date().toISOString();
  updateJob(job);
  options.onUpdate(
    jobSnapshot(),
    {
      msg:
        job.status === "cancelled"
          ? "Penghantaran dibatalkan."
          : `Selesai: ${job.completedSends} berjaya, ${job.failedSends} gagal.`,
      status: job.status === "failed" ? "failed" : "info",
      time: new Date().toLocaleTimeString(),
    }
  );

  cancelRequestedJobs.delete(job.id);
  try {
    if (typeof window !== "undefined") window.localStorage.removeItem(cancelStorageKey(job.id));
  } catch { /* Ignore unavailable storage. */ }
  return job;
  } finally {
    activeJobIds.delete(initialJob.id);
  }
}

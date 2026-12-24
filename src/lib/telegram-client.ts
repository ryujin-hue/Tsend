import { BOT_TOKEN_HEADER } from "./client-token";
import {
  getImageRecordById,
  updateImagesStatus,
  updateJob,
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

async function callTelegram<T>(
  botToken: string,
  method: string,
  options: {
    httpMethod?: "GET" | "POST";
    query?: string;
    jsonBody?: Record<string, unknown>;
    formData?: FormData;
  } = {}
): Promise<TelegramApiResult<T>> {
  const token = botToken.trim();
  if (!token) {
    return { ok: false, description: "Telegram Bot Token belum ditetapkan di Settings." };
  }

  const httpMethod = options.httpMethod ?? "POST";
  const query = options.query ? `?${options.query}` : "";

  const tryFetch = async (url: string, useHeaderToken: boolean) => {
    const headers: Record<string, string> = {};
    if (useHeaderToken) headers[BOT_TOKEN_HEADER] = token;

    let body: BodyInit | undefined;
    if (httpMethod === "POST") {
      if (options.formData) {
        body = options.formData;
      } else if (options.jsonBody) {
        headers["Content-Type"] = "application/json";
        body = JSON.stringify(options.jsonBody);
      }
    }

    return fetch(url, { method: httpMethod, headers, body });
  };

  let res: Response | null = null;

  // Prefer Cloudflare Pages Function proxy when deployed on Cloudflare Pages
  if (proxyAvailable !== false) {
    try {
      const candidate = await tryFetch(`/api/telegram/${method}${query}`, true);
      if (candidate.status === 404 || candidate.status === 405) {
        proxyAvailable = false;
      } else {
        proxyAvailable = true;
        res = candidate;
      }
    } catch {
      proxyAvailable = false;
    }
  }

  // Fallback directly to Telegram Bot API (supports CORS in browsers & local dev)
  if (!res) {
    res = await tryFetch(`https://api.telegram.org/bot${token}/${method}${query}`, false);
  }

  const data = (await res.json().catch(() => ({
    ok: false,
    description: `HTTP ${res.status}`,
  }))) as TelegramApiResult<T>;

  return data;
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
      error: err instanceof Error ? err.message : "Gagal menyemak token",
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
  const formData = new FormData();
  formData.append("chat_id", chatId);
  if (messageThreadId !== null) formData.append("message_thread_id", String(messageThreadId));
  formData.append(sendAsPhoto ? "photo" : sendAsVideo ? "video" : "document", file, file.name);
  const cleanCaption = (caption || "").slice(0, 1024);
  if (cleanCaption) {
    formData.append("caption", cleanCaption);
    formData.append("parse_mode", "HTML");
  }

  for (let attempt = 1; attempt <= 3; attempt++) {
    const res = await callTelegram<{ message_id: number }>(botToken, method, {
      httpMethod: "POST",
      formData,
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
  if (!blob.type.startsWith("image/") || !settings?.enabled || (settings.mode !== "logo" && !settings.text.trim()) || typeof document === "undefined") return blob;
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
    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((result) => result ? resolve(result) : reject(new Error("Gagal menghasilkan imej tera air.")), "image/jpeg", 0.92);
    });
  } finally {
    bitmap.close();
  }
}

function toUploadFile(blob: Blob, fileName: string): File {
  const name = blob.type === "image/jpeg" ? fileName.replace(/\.[^.]+$/, "") + ".jpg" : fileName;
  return new File([blob], name, { type: blob.type || "application/octet-stream" });
}

function expandCaption(template: string, fileName: string, index: number): string {
  const date = new Date();
  const formattedDate = `${String(date.getDate()).padStart(2, "0")}/${String(date.getMonth() + 1).padStart(2, "0")}/${date.getFullYear()}`;
  const filename = fileName.replace(/\.[^.]+$/, "");
  return template.replace(/\{filename\}/g, filename).replace(/\{index\}/g, String(index)).replace(/\{date\}/g, formattedDate);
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
    onlyFailed?: boolean;
  }
): Promise<SendJobItem> {
  cancelRequestedJobs.delete(initialJob.id);
  try {
    if (typeof window !== "undefined") window.localStorage.removeItem(cancelStorageKey(initialJob.id));
  } catch { /* Ignore unavailable storage. */ }
  const job: SendJobItem = {
    ...initialJob,
    status: "processing",
    startedAt: new Date().toISOString(),
    records: initialJob.records.map((r) => ({ ...r })),
  };

  if (options.onlyFailed) {
    for (const r of job.records) {
      if (r.status === "failed") {
        r.status = "pending";
        r.errorMessage = null;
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

  updateJob(job);
  options.onUpdate({ ...job }, { msg: `Memulakan penghantaran (${job.records.filter(r => r.status === "pending").length} item)...`, status: "info", time: new Date().toLocaleTimeString() });

  const recalcCounts = () => {
    job.completedSends = job.records.filter((r) => r.status === "sent").length;
    job.failedSends = job.records.filter((r) => r.status === "failed").length;
  };

  const waitForTelegramRateLimit = async (error: TelegramApiResult<unknown>, target: string): Promise<boolean> => {
    const retryDelay = getRetryDelay(error);
    if (retryDelay === null) return false;
    const seconds = Math.ceil(retryDelay / 1000);
    options.onUpdate(
      { ...job, records: job.records.map((record) => ({ ...record })) },
      {
        msg: `Telegram meminta jeda ${seconds}s sebelum mencuba semula ${target}.`,
        status: "info",
        time: new Date().toLocaleTimeString(),
      }
    );
    // Wait in short slices so the user can cancel even when Telegram
    // returns a long retry_after value.
    const deadline = Date.now() + retryDelay;
    while (Date.now() < deadline) {
      if (shouldCancel()) return false;
      await sleep(Math.min(1000, deadline - Date.now()));
    }
    return !shouldCancel();
  };

  const pendingRecords = job.records.filter((r) => r.status === "pending");

  if (job.sendAsAlbum && pendingRecords.length > 1) {
    // Group by target chat
    const byGroup = new Map<string, SendRecordItem[]>();
    for (const rec of pendingRecords) {
      const list = byGroup.get(rec.groupId) ?? [];
      list.push(rec);
      byGroup.set(rec.groupId, list);
    }

    // Fan out to every selected group concurrently. Each group keeps its own
    // sequential album queue so Telegram receives batches in order per chat.
    await Promise.all(Array.from(byGroup.values(), async (groupRecords) => {
      if (shouldCancel()) return;
      const batchSize = Math.min(Math.max(2, job.albumSize), 10);

      const totalBatches = Math.ceil(groupRecords.length / batchSize);
      for (let i = 0; i < groupRecords.length; i += batchSize) {
        if (shouldCancel()) break;
        const batch = groupRecords.slice(i, i + batchSize);
        options.onUpdate(
          { ...job, records: job.records.map((record) => ({ ...record })) },
          {
            msg: `Menyediakan batch ${Math.floor(i / batchSize) + 1}/${totalBatches} (${batch.length} media) untuk "${batch[0].groupTitle}"...`,
            status: "info",
            time: new Date().toLocaleTimeString(),
          }
        );

        // If only 1 item left in batch, send as single photo
        if (batch.length === 1) {
          await sendSingleRecord(batch[0]);
          continue;
        }

        try {
          const formData = new FormData();
          formData.append("chat_id", batch[0].groupChatId);
          if (batch[0].messageThreadId != null) {
            formData.append("message_thread_id", String(batch[0].messageThreadId));
          }
          const media = [];

          for (let idx = 0; idx < batch.length; idx++) {
            const rec = batch[idx];
            const img = await getImageRecordById(rec.imageId);
            if (!img) {
              throw new Error(`Gambar "${rec.imageName}" tidak dijumpai dalam pelayar.`);
            }
            const fieldName = `file${idx}`;
            const uploadBlob = await applyWatermark(img.blob, job.watermark);
            const uploadFile = toUploadFile(uploadBlob, img.fileName);
            formData.append(fieldName, uploadFile, uploadFile.name);
            const itemCaption =
              idx === 0
                ? (job.caption ? expandCaption(job.caption, rec.imageName, job.records.findIndex((item) => item.id === rec.id) + 1) : img.caption || undefined)
                : undefined;
            media.push({
              type: img.mimeType === "video/mp4" ? "video" : "photo",
              media: `attach://${fieldName}`,
              ...(itemCaption ? { caption: itemCaption, parse_mode: "HTML" } : {}),
            });
          }

          // Stop before starting a new Telegram request if cancellation arrived during file preparation.
          if (shouldCancel()) break;
          formData.append("media", JSON.stringify(media));
          let res: TelegramApiResult<Array<{ message_id: number }>> | null = null;
          while (!shouldCancel()) {
            res = await callTelegram<Array<{ message_id: number }>>(
              botToken,
              "sendMediaGroup",
              { httpMethod: "POST", formData }
            );
            if (res.ok || !isRetryableTelegramError(res)) break;
            const canContinue = await waitForTelegramRateLimit(res, "album");
            if (!canContinue) break;
          }

          // A request already accepted by Telegram must still be recorded as sent,
          // even if the user pressed Cancel while the network request was in flight.
          if (!res?.ok && shouldCancel()) break;
          if (!res?.ok) {
            throw new Error(res?.description || "Gagal menghantar album");
          }

          const now = new Date().toISOString();
          batch.forEach((rec, idx) => {
            rec.status = "sent";
            rec.sentAt = now;
            rec.updatedAt = now;
            rec.errorMessage = null;
            rec.telegramMsgId = res.result?.[idx]?.message_id
              ? String(res.result[idx].message_id)
              : null;
          });
          await updateImagesStatus(batch.map((r) => r.imageId), "sent");
          recalcCounts();
          updateJob(job);
          options.onUpdate(
            { ...job, records: job.records.map((r) => ({ ...r })) },
            {
              msg: `Album (${batch.length} media) dihantar ke "${batch[0].groupTitle}"`,
              status: "sent",
              time: new Date().toLocaleTimeString(),
            }
          );
        } catch (err) {
          if (shouldCancel()) {
            updateJob(job);
            break;
          }
          const message = err instanceof Error ? err.message : "Ralat tidak diketahui";
          const now = new Date().toISOString();
          for (const rec of batch) {
            rec.status = "failed";
            rec.errorMessage = message;
            rec.retryCount += 1;
            rec.updatedAt = now;
          }
          await updateImagesStatus(batch.map((r) => r.imageId), "failed");
          recalcCounts();
          updateJob(job);
          options.onUpdate(
            { ...job, records: job.records.map((r) => ({ ...r })) },
            {
              msg: `Gagal hantar album ke "${batch[0].groupTitle}": ${message}`,
              status: "failed",
              time: new Date().toLocaleTimeString(),
            }
          );
        }

      }
    }));
  } else {
    for (const rec of pendingRecords) {
      if (shouldCancel()) break;
      await sendSingleRecord(rec);
    }
  }

  async function sendSingleRecord(rec: SendRecordItem) {
    let attempt = 0;
    let lastError = "";
    let success = false;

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
        const formData = new FormData();
        formData.append("chat_id", rec.groupChatId);
        if (rec.messageThreadId != null) {
          formData.append("message_thread_id", String(rec.messageThreadId));
        }
        const uploadBlob = await applyWatermark(img.blob, job.watermark);
        const uploadFile = toUploadFile(uploadBlob, img.fileName);
        const isVideo = img.mimeType === "video/mp4";
        formData.append(isVideo ? "video" : "photo", uploadFile, uploadFile.name);
        const caption = job.caption
          ? expandCaption(job.caption, rec.imageName, job.records.findIndex((item) => item.id === rec.id) + 1)
          : img.caption || "";
        if (caption) {
          formData.append("caption", caption);
          formData.append("parse_mode", "HTML");
        }

        // Do not start another upload if Cancel was pressed during preparation.
        if (shouldCancel()) break;
        const res = await callTelegram<{ message_id: number }>(
          botToken,
          isVideo ? "sendVideo" : "sendPhoto",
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
      await updateImagesStatus([rec.imageId], "failed");
    }

    recalcCounts();
    updateJob(job);
    options.onUpdate(
      { ...job, records: job.records.map((r) => ({ ...r })) },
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
  job.status = shouldCancel()
    ? "cancelled"
    : job.failedSends === job.totalSends && job.totalSends > 0
    ? "failed"
    : "completed";
  job.completedAt = new Date().toISOString();
  updateJob(job);
  options.onUpdate(
    { ...job, records: job.records.map((r) => ({ ...r })) },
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
}

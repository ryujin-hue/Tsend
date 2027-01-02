import { MEDIA_CONCURRENCY, MEDIA_RETENTION_DAYS } from "./config";
import { addDaysIso, prepareMediaFile } from "./media-client";
import { runConcurrent } from "./media-queue";

export type MediaFileType = "image" | "video";
export type MediaStatus = "queued" | "uploading" | "success" | "failed";

/** Full media metadata snapshot stored on every send batch. */
export interface MediaAsset {
  id: string;
  batchId: string;
  safeFileName: string;
  originalName: string;
  fileType: MediaFileType;
  mimeType: string;
  fileSize: number;
  dimensions: { width: number; height: number } | null;
  duration: number | null;
  secureUrl: string | null;
  thumbnailUrl: string | null;
  status: MediaStatus;
  progress: number;
  createdAt: string;
  expiresAt: string;
}

export interface StoredGroup {
  id: string;
  chatId: string;
  title: string;
  type: "group" | "supergroup" | "channel" | "private" | string;
  isActive: boolean;
  testStatus?: "success" | "failed" | null;
  testMessage?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface StoredImageRecord {
  id: string;
  batchId: string;
  safeFileName: string;
  originalName: string;
  /** Display name kept for existing UI components. Same as originalName. */
  fileName: string;
  folderPath?: string | null;
  fileType: MediaFileType;
  mimeType: string;
  fileSize: number;
  width: number | null;
  height: number | null;
  duration: number | null;
  caption: string | null;
  status: "pending" | "sent" | "failed";
  blob: Blob;
  thumbnailBlob: Blob;
  createdAt: string;
  updatedAt: string;
  expiresAt: string;
}

export interface ImageItem {
  id: string;
  batchId: string;
  safeFileName: string;
  originalName: string;
  fileName: string;
  folderPath?: string | null;
  fileType: MediaFileType;
  mimeType: string;
  fileSize: number;
  width: number | null;
  height: number | null;
  duration: number | null;
  caption: string | null;
  status: "pending" | "sent" | "failed";
  createdAt: string;
  updatedAt: string;
  expiresAt: string;
  previewUrl: string;
  thumbnailUrl: string;
  /** True when a real image thumbnail exists (videos may have a poster frame). */
  hasThumbnail?: boolean;
}

export interface SendRecordItem {
  id: string;
  jobId: string;
  batchId: string;
  progress: number;
  groupId: string;
  groupTitle: string;
  groupChatId: string;
  groupType: string;
  imageId: string;
  imageName: string;
  messageThreadId?: number | null;
  status: "pending" | "sent" | "failed";
  telegramMsgId?: string | null;
  errorMessage?: string | null;
  retryCount: number;
  sentAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface WatermarkSettings {
  enabled: boolean;
  mode?: "text" | "logo";
  text: string;
  position: "bottom-right" | "bottom-left" | "center";
  opacity: number;
}

export interface SendJobItem {
  id: string;
  batchId: string;
  /** Full list of media objects in this batch transfer session. */
  media: MediaAsset[];
  watermark?: WatermarkSettings;
  status: "pending" | "processing" | "completed" | "failed" | "cancelled";
  totalSends: number;
  completedSends: number;
  failedSends: number;
  delayMs: number;
  sendAsAlbum: boolean;
  albumSize: number;
  caption: string | null;
  startedAt?: string | null;
  completedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  records: SendRecordItem[];
}

export interface DefaultPreferences {
  delayMs: number;
  sendAsAlbum: boolean;
  albumSize: number;
}

const GROUPS_KEY = "tsend_groups_v1";
const JOBS_KEY = "tsend_jobs_v1";
const PREFS_KEY = "tsend_prefs_v1";

const DB_NAME = "tsend_media_db";
const DB_VERSION = 1;
const IMAGES_STORE = "images";

function uid(prefix = "id"): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

function readJson<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(key, JSON.stringify(value));
}

// --- Preferences ---
export function getPreferences(): DefaultPreferences {
  const saved = readJson<Partial<DefaultPreferences>>(PREFS_KEY, {});
  return {
    delayMs: typeof saved.delayMs === "number" ? saved.delayMs : 1200,
    sendAsAlbum: typeof saved.sendAsAlbum === "boolean" ? saved.sendAsAlbum : true,
    albumSize: typeof saved.albumSize === "number" ? saved.albumSize : 10,
  };
}

export function savePreferences(prefs: DefaultPreferences): void {
  writeJson(PREFS_KEY, prefs);
}

// --- Groups ---
export function getGroups(): StoredGroup[] {
  const groups = readJson<StoredGroup[]>(GROUPS_KEY, []);
  return groups.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function saveGroups(groups: StoredGroup[]): void {
  writeJson(GROUPS_KEY, groups);
}

export function addGroup(input: {
  title: string;
  chatId: string;
  type: string;
}): StoredGroup {
  const now = new Date().toISOString();
  const groups = getGroups();
  const existing = groups.find((g) => g.chatId === input.chatId.trim());
  if (existing) {
    existing.title = input.title.trim();
    existing.type = input.type || existing.type;
    existing.updatedAt = now;
    saveGroups(groups);
    return existing;
  }
  const created: StoredGroup = {
    id: uid("grp"),
    chatId: input.chatId.trim(),
    title: input.title.trim(),
    type: input.type || "group",
    isActive: true,
    testStatus: null,
    testMessage: null,
    createdAt: now,
    updatedAt: now,
  };
  saveGroups([created, ...groups]);
  return created;
}

export function toggleGroup(id: string): StoredGroup | null {
  const groups = getGroups();
  const target = groups.find((g) => g.id === id);
  if (!target) return null;
  target.isActive = !target.isActive;
  target.updatedAt = new Date().toISOString();
  saveGroups(groups);
  return target;
}

export function updateGroupTestStatus(
  id: string,
  status: "success" | "failed",
  message: string
): StoredGroup | null {
  const groups = getGroups();
  const target = groups.find((g) => g.id === id);
  if (!target) return null;
  target.testStatus = status;
  target.testMessage = message;
  target.updatedAt = new Date().toISOString();
  saveGroups(groups);
  return target;
}

export function deleteGroup(id: string): void {
  saveGroups(getGroups().filter((g) => g.id !== id));
}

// --- Send Jobs / History ---
export function getJobs(): SendJobItem[] {
  const jobs = readJson<SendJobItem[]>(JOBS_KEY, []);
  // Migrate jobs created before the batch media schema existed.
  return jobs
    .map((job) => ({
      ...job,
      batchId: job.batchId || job.id,
      media: Array.isArray(job.media) ? job.media : [],
    }))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/** Blob URLs only live in the current tab. Do not persist dead URLs. */
function toStoredJob(job: SendJobItem): SendJobItem {
  return {
    ...job,
    media: (job.media || []).map((media) => ({
      ...media,
      secureUrl: media.secureUrl && !media.secureUrl.startsWith("blob:") ? media.secureUrl : null,
      thumbnailUrl: media.thumbnailUrl && !media.thumbnailUrl.startsWith("blob:") ? media.thumbnailUrl : null,
    })),
  };
}

export function saveJobs(jobs: SendJobItem[]): void {
  // Keep latest 150 jobs to keep localStorage fast and bounded
  writeJson(JOBS_KEY, jobs.slice(0, 150).map(toStoredJob));
}

export interface JobImageInput {
  id: string;
  fileName: string;
  batchId?: string;
  safeFileName?: string;
  originalName?: string;
  fileType?: MediaFileType;
  mimeType?: string;
  fileSize?: number;
  width?: number | null;
  height?: number | null;
  duration?: number | null;
  createdAt?: string;
  expiresAt?: string;
  previewUrl?: string | null;
  thumbnailUrl?: string | null;
}

export function createJob(input: {
  images: JobImageInput[];
  groups: StoredGroup[];
  sendAsAlbum: boolean;
  albumSize: number;
  delayMs: number;
  caption: string | null;
  topicByGroup?: Record<string, number | null>;
  watermark?: WatermarkSettings;
}): SendJobItem {
  const now = new Date().toISOString();
  const jobId = uid("job");
  const batchId = uid("batch");
  const records: SendRecordItem[] = [];
  const mediaById = new Map<string, MediaAsset>();
  for (const img of input.images) {
    const id = uid("media");
    const mimeType = img.mimeType || "application/octet-stream";
    const fileType: MediaFileType = img.fileType || (mimeType.startsWith("video/") ? "video" : "image");
    const createdAt = img.createdAt || now;
    mediaById.set(img.id, {
      id: img.id,
      batchId,
      safeFileName: img.safeFileName || id,
      originalName: img.originalName || img.fileName,
      fileType,
      mimeType,
      fileSize: img.fileSize ?? 0,
      dimensions: img.width && img.height ? { width: img.width, height: img.height } : null,
      duration: img.duration ?? null,
      secureUrl: img.previewUrl ?? null,
      thumbnailUrl: img.thumbnailUrl ?? null,
      status: "queued",
      progress: 0,
      createdAt,
      expiresAt: img.expiresAt || addDaysIso(createdAt, MEDIA_RETENTION_DAYS),
    });
    for (const grp of input.groups) {
      records.push({
        id: uid("rec"),
        jobId,
        batchId,
        progress: 0,
        groupId: grp.id,
        groupTitle: grp.title,
        groupChatId: grp.chatId,
        groupType: grp.type,
        imageId: img.id,
        imageName: img.fileName,
        messageThreadId: input.topicByGroup?.[grp.id] ?? null,
        status: "pending",
        telegramMsgId: null,
        errorMessage: null,
        retryCount: 0,
        sentAt: null,
        createdAt: now,
        updatedAt: now,
      });
    }
  }

  const job: SendJobItem = {
    id: jobId,
    batchId,
    media: Array.from(mediaById.values()),
    watermark: input.watermark,
    status: "pending",
    totalSends: records.length,
    completedSends: 0,
    failedSends: 0,
    delayMs: input.delayMs,
    sendAsAlbum: input.sendAsAlbum,
    albumSize: input.albumSize,
    caption: input.caption,
    startedAt: null,
    completedAt: null,
    createdAt: now,
    updatedAt: now,
    records,
  };

  saveJobs([job, ...getJobs()]);
  return job;
}

export function updateJob(job: SendJobItem): void {
  const jobs = getJobs();
  const idx = jobs.findIndex((j) => j.id === job.id);
  const updated = { ...job, updatedAt: new Date().toISOString() };
  if (idx >= 0) {
    jobs[idx] = updated;
  } else {
    jobs.unshift(updated);
  }
  saveJobs(jobs);
}

export function clearJobs(): void {
  writeJson(JOBS_KEY, []);
}

export function getJobById(id: string): SendJobItem | null {
  return getJobs().find((j) => j.id === id) ?? null;
}

function escapeCsvCell(value: unknown): string {
  const str = String(value ?? "");
  // Neutralize spreadsheet formula injection when opened in Excel/Sheets.
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function exportJobsCsv(): string {
  const jobs = getJobs();
  const headers = ["Date", "JobID", "Image", "Group", "ChatID", "Type", "Status", "TelegramMsgId", "Error"];
  const rows: string[][] = [];
  for (const job of jobs) {
    for (const r of job.records) {
      rows.push([
        r.createdAt,
        job.id,
        r.imageName,
        r.groupTitle,
        r.groupChatId,
        r.groupType,
        r.status,
        r.telegramMsgId ?? "",
        r.errorMessage ?? "",
      ]);
    }
  }
  return [
    headers.join(","),
    ...rows.map((row) => row.map((c) => escapeCsvCell(c)).join(",")),
  ].join("\n");
}

// --- IndexedDB Images Store ---
function openMediaDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IMAGES_STORE)) {
        db.createObjectStore(IMAGES_STORE, { keyPath: "id" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export interface MediaQueueUpdate {
  status: "queued" | "uploading" | "success" | "failed";
  progress: number;
  error?: string;
}

export type SavedImageMeta = Omit<StoredImageRecord, "blob" | "thumbnailBlob">;

export async function addImageFiles(
  files: File[],
  onProgress?: (done: number, total: number) => void,
  optimizeLarge = false,
  onItemUpdate?: (index: number, update: MediaQueueUpdate) => void
): Promise<SavedImageMeta[]> {
  if (!files.length) return [];
  const db = await openMediaDb();
  const batchId = uid("batch");
  const savedByIndex: Array<SavedImageMeta | null> = new Array(files.length).fill(null);
  let finished = 0;

  const putRecord = (record: StoredImageRecord) =>
    new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IMAGES_STORE, "readwrite");
      tx.objectStore(IMAGES_STORE).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });

  await runConcurrent(
    files,
    async (originalFile, index) => {
      onItemUpdate?.(index, { status: "uploading", progress: 5 });
      try {
        const prepared = await prepareMediaFile(originalFile, {
          optimizeLarge,
          onStage: (progress) => onItemUpdate?.(index, { status: "uploading", progress }),
        });
        const now = new Date().toISOString();
        const record: StoredImageRecord = {
          id: uid("img"),
          batchId,
          safeFileName: prepared.safeFileName,
          originalName: prepared.originalName,
          fileName: prepared.originalName,
          folderPath:
            (originalFile as File & { webkitRelativePath?: string }).webkitRelativePath?.split("/").slice(0, -1).join("/") || null,
          fileType: prepared.fileType,
          mimeType: prepared.mimeType,
          fileSize: prepared.fileSize,
          width: prepared.width,
          height: prepared.height,
          duration: prepared.duration,
          caption: null,
          status: "pending",
          blob: prepared.blob,
          thumbnailBlob: prepared.thumbnailBlob,
          createdAt: now,
          updatedAt: now,
          expiresAt: addDaysIso(now, MEDIA_RETENTION_DAYS),
        };
        await putRecord(record);
        // Drop blob references immediately so 100-file / 200MB imports stay lean in RAM.
        const { blob: _blob, thumbnailBlob: _thumb, ...meta } = record;
        void _blob;
        void _thumb;
        savedByIndex[index] = meta;
        finished += 1;
        onProgress?.(finished, files.length);
        onItemUpdate?.(index, { status: "success", progress: 100 });
      } catch (error) {
        finished += 1;
        onProgress?.(finished, files.length);
        const message = error instanceof Error ? error.message : "Gagal menyimpan fail.";
        onItemUpdate?.(index, { status: "failed", progress: 100, error: message });
      }
    },
    MEDIA_CONCURRENCY
  );

  db.close();
  return savedByIndex.filter((record): record is SavedImageMeta => Boolean(record));
}

export async function getAllImageRecords(): Promise<StoredImageRecord[]> {
  if (typeof indexedDB === "undefined") return [];
  const db = await openMediaDb();
  const records = await new Promise<StoredImageRecord[]>((resolve, reject) => {
    const tx = db.transaction(IMAGES_STORE, "readonly");
    const req = tx.objectStore(IMAGES_STORE).getAll();
    req.onsuccess = () => resolve((req.result as StoredImageRecord[]) ?? []);
    req.onerror = () => reject(req.error);
  });
  db.close();
  return records.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function getImageRecordById(id: string): Promise<StoredImageRecord | null> {
  if (typeof indexedDB === "undefined") return null;
  const db = await openMediaDb();
  const record = await new Promise<StoredImageRecord | null>((resolve, reject) => {
    const tx = db.transaction(IMAGES_STORE, "readonly");
    const req = tx.objectStore(IMAGES_STORE).get(id);
    req.onsuccess = () => resolve((req.result as StoredImageRecord) ?? null);
    req.onerror = () => reject(req.error);
  });
  db.close();
  return record;
}

export function toImageItem(record: StoredImageRecord): ImageItem {
  const mimeType = record.mimeType || "image/jpeg";
  const fileType: MediaFileType = record.fileType || (mimeType.startsWith("video/") ? "video" : "image");
  return {
    id: record.id,
    batchId: record.batchId || record.id,
    safeFileName: record.safeFileName || record.fileName,
    originalName: record.originalName || record.fileName,
    fileName: record.fileName,
    folderPath: record.folderPath ?? null,
    fileType,
    mimeType,
    fileSize: record.fileSize,
    width: record.width,
    height: record.height,
    duration: record.duration ?? null,
    caption: record.caption,
    status: record.status,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    expiresAt: record.expiresAt || addDaysIso(record.createdAt, MEDIA_RETENTION_DAYS),
    previewUrl: URL.createObjectURL(record.blob),
    thumbnailUrl: URL.createObjectURL(
      record.thumbnailBlob && record.thumbnailBlob.size > 0 ? record.thumbnailBlob : record.blob
    ),
    hasThumbnail: Boolean(record.thumbnailBlob && record.thumbnailBlob.size > 0),
  };
}

export function revokeImageItems(items: ImageItem[]): void {
  for (const item of items) {
    URL.revokeObjectURL(item.previewUrl);
    URL.revokeObjectURL(item.thumbnailUrl);
  }
}

export async function updateImageCaption(id: string, caption: string): Promise<void> {
  const db = await openMediaDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(IMAGES_STORE, "readwrite");
    const store = tx.objectStore(IMAGES_STORE);
    const req = store.get(id);
    req.onsuccess = () => {
      const rec = req.result as StoredImageRecord | undefined;
      if (rec) {
        rec.caption = caption.trim() || null;
        rec.updatedAt = new Date().toISOString();
        store.put(rec);
      }
    };
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export async function updateImagesStatus(
  ids: string[],
  status: "pending" | "sent" | "failed"
): Promise<void> {
  if (!ids.length) return;
  const db = await openMediaDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(IMAGES_STORE, "readwrite");
    const store = tx.objectStore(IMAGES_STORE);
    for (const id of ids) {
      const req = store.get(id);
      req.onsuccess = () => {
        const rec = req.result as StoredImageRecord | undefined;
        if (rec) {
          rec.status = status;
          rec.updatedAt = new Date().toISOString();
          store.put(rec);
        }
      };
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export async function deleteImages(ids: string[]): Promise<void> {
  if (!ids.length) return;
  const db = await openMediaDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(IMAGES_STORE, "readwrite");
    const store = tx.objectStore(IMAGES_STORE);
    for (const id of ids) {
      store.delete(id);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export async function clearAllImages(): Promise<void> {
  const db = await openMediaDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(IMAGES_STORE, "readwrite");
    tx.objectStore(IMAGES_STORE).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export async function getStorageSummary(): Promise<{
  imageCount: number;
  totalBytes: number;
  groupCount: number;
  jobCount: number;
}> {
  const images = await getAllImageRecords();
  const totalBytes = images.reduce(
    (sum, img) => sum + (img.blob?.size ?? img.fileSize ?? 0),
    0
  );
  return {
    imageCount: images.length,
    totalBytes,
    groupCount: getGroups().length,
    jobCount: getJobs().length,
  };
}

export async function getDashboardStats(): Promise<{
  totalImages: number;
  totalGroups: number;
  sentToday: number;
  successRate: number;
  recentActivity: SendRecordItem[];
}> {
  const images = await getAllImageRecords();
  const groups = getGroups();
  const jobs = getJobs();

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  const allRecords: SendRecordItem[] = [];
  let sent = 0;
  let failed = 0;
  let sentToday = 0;

  for (const job of jobs) {
    for (const r of job.records) {
      allRecords.push(r);
      if (r.status === "sent") {
        sent++;
        if (r.sentAt && new Date(r.sentAt) >= startOfToday) sentToday++;
      } else if (r.status === "failed") {
        failed++;
      }
    }
  }

  allRecords.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const attempts = sent + failed;

  return {
    totalImages: images.length,
    totalGroups: groups.filter((g) => g.isActive).length,
    sentToday,
    successRate: attempts > 0 ? Math.round((sent / attempts) * 100) : 100,
    recentActivity: allRecords.slice(0, 8),
  };
}

export interface WorkspaceBackup {
  version: 1;
  exportedAt: string;
  groups: StoredGroup[];
  forumTopics: Record<string, Array<{ messageThreadId: number; name: string }>>;
  captionPresets: Array<{ id: string; name: string; caption: string }>;
  preferences: DefaultPreferences;
}

export function exportWorkspaceBackup(): WorkspaceBackup {
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    groups: getGroups(),
    forumTopics: readJson("tsend_forum_topics_v1", {}),
    captionPresets: readJson("tsend_caption_presets_v1", []),
    preferences: getPreferences(),
  };
}

export function importWorkspaceBackup(value: unknown): void {
  if (!value || typeof value !== "object") throw new Error("Format sandaran tidak sah.");
  const data = value as Partial<WorkspaceBackup>;
  if (data.version !== 1 || !Array.isArray(data.groups) || !data.forumTopics || typeof data.forumTopics !== "object" || !Array.isArray(data.captionPresets) || !data.preferences || typeof data.preferences !== "object") {
    throw new Error("Struktur sandaran tidak lengkap atau tidak disokong.");
  }
  const validGroups = data.groups.every((group) => group && typeof group.id === "string" && typeof group.chatId === "string" && typeof group.title === "string" && typeof group.isActive === "boolean");
  const validTopics = Object.values(data.forumTopics).every((topics) => Array.isArray(topics) && topics.every((topic) => topic && Number.isInteger(topic.messageThreadId) && typeof topic.name === "string"));
  const validPresets = data.captionPresets.every((preset) => preset && typeof preset.id === "string" && typeof preset.name === "string" && typeof preset.caption === "string");
  const prefs = data.preferences as DefaultPreferences;
  if (!validGroups || !validTopics || !validPresets || typeof prefs.delayMs !== "number" || typeof prefs.sendAsAlbum !== "boolean" || typeof prefs.albumSize !== "number") {
    throw new Error("Data sandaran mengandungi medan yang tidak sah.");
  }
  const now = new Date().toISOString();
  const cleanGroups: StoredGroup[] = data.groups.map((group) => ({
    id: group.id,
    chatId: group.chatId.trim(),
    title: group.title.trim().slice(0, 128),
    type: typeof group.type === "string" ? group.type.slice(0, 32) : "group",
    isActive: group.isActive,
    testStatus: group.testStatus === "success" || group.testStatus === "failed" ? group.testStatus : null,
    testMessage: typeof group.testMessage === "string" ? group.testMessage.slice(0, 240) : null,
    createdAt: typeof group.createdAt === "string" ? group.createdAt : now,
    updatedAt: typeof group.updatedAt === "string" ? group.updatedAt : now,
  }));
  const existingGroups = getGroups();
  const importedGroupIds = new Set(cleanGroups.map((group) => group.id));
  saveGroups([...cleanGroups, ...existingGroups.filter((group) => !importedGroupIds.has(group.id))]);

  const existingTopics = readJson<Record<string, Array<{ messageThreadId: number; name: string }>>>("tsend_forum_topics_v1", {});
  const mergedTopics = { ...existingTopics };
  for (const [groupId, topics] of Object.entries(data.forumTopics)) {
    const byThreadId = new Map((existingTopics[groupId] || []).map((topic) => [topic.messageThreadId, topic]));
    for (const topic of topics) {
      byThreadId.set(topic.messageThreadId, {
        messageThreadId: topic.messageThreadId,
        name: topic.name.trim().slice(0, 128),
      });
    }
    mergedTopics[groupId] = Array.from(byThreadId.values());
  }
  writeJson("tsend_forum_topics_v1", mergedTopics);

  const existingPresets = readJson<Array<{ id: string; name: string; caption: string }>>("tsend_caption_presets_v1", []);
  const mergedPresets = new Map(existingPresets.map((preset) => [preset.id, preset]));
  for (const preset of data.captionPresets) {
    mergedPresets.set(preset.id, {
      id: preset.id,
      name: preset.name.trim().slice(0, 80),
      caption: preset.caption.slice(0, 1024),
    });
  }
  writeJson("tsend_caption_presets_v1", Array.from(mergedPresets.values()));
  savePreferences({
    delayMs: Number.isFinite(prefs.delayMs) ? Math.max(0, Math.min(60_000, Math.round(prefs.delayMs))) : 0,
    sendAsAlbum: prefs.sendAsAlbum,
    albumSize: Number.isFinite(prefs.albumSize) ? Math.max(2, Math.min(10, Math.round(prefs.albumSize))) : 10,
  });
}

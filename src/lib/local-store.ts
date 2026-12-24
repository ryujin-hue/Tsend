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
  fileName: string;
  folderPath?: string | null;
  mimeType: string;
  fileSize: number;
  width: number | null;
  height: number | null;
  caption: string | null;
  status: "pending" | "sent" | "failed";
  blob: Blob;
  thumbnailBlob: Blob;
  createdAt: string;
  updatedAt: string;
}

export interface ImageItem {
  id: string;
  fileName: string;
  folderPath?: string | null;
  mimeType: string;
  fileSize: number;
  width: number | null;
  height: number | null;
  caption: string | null;
  status: "pending" | "sent" | "failed";
  createdAt: string;
  updatedAt: string;
  previewUrl: string;
  thumbnailUrl: string;
}

export interface SendRecordItem {
  id: string;
  jobId: string;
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
  return jobs.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function saveJobs(jobs: SendJobItem[]): void {
  // Keep latest 150 jobs to keep localStorage fast and bounded
  writeJson(JOBS_KEY, jobs.slice(0, 150));
}

export function createJob(input: {
  images: Array<{ id: string; fileName: string }>;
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
  const records: SendRecordItem[] = [];
  for (const img of input.images) {
    for (const grp of input.groups) {
      records.push({
        id: uid("rec"),
        jobId,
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
    ...rows.map((row) => row.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")),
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

async function createThumbnailAndMeta(file: File): Promise<{
  thumbnailBlob: Blob;
  width: number | null;
  height: number | null;
}> {
  // Videos use their original preview URL in the gallery. Do not decode them
  // as images or store a second full-size copy as a fake thumbnail.
  if (file.type.startsWith("video/")) {
    return { thumbnailBlob: new Blob([], { type: "image/jpeg" }), width: null, height: null };
  }

  if (typeof document === "undefined") {
    return { thumbnailBlob: file, width: null, height: null };
  }

  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const width = img.naturalWidth || null;
      const height = img.naturalHeight || null;
      const maxDim = 360;
      const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        URL.revokeObjectURL(url);
        resolve({ thumbnailBlob: file, width, height });
        return;
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      canvas.toBlob(
        (blob) => {
          URL.revokeObjectURL(url);
          resolve({
            thumbnailBlob: blob ?? file,
            width,
            height,
          });
        },
        "image/jpeg",
        0.82
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve({ thumbnailBlob: file, width: null, height: null });
    };
    img.src = url;
  });
}

async function optimizeLargeImage(file: File): Promise<File> {
  // Keep animated GIFs untouched; canvas conversion would flatten their animation.
  if (file.size <= 10 * 1024 * 1024 || !["image/jpeg", "image/png", "image/webp"].includes(file.type)) return file;

  const url = URL.createObjectURL(file);
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error(`Tidak dapat membaca imej ${file.name}.`));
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
          (result) => result ? resolve(result) : reject(new Error("Pemampatan imej gagal.")),
          outputType,
          quality
        );
      });
      if (blob.type !== outputType) throw new Error("Pelayar tidak dapat mengekalkan format imej asal.");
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

export async function addImageFiles(
  files: File[],
  onProgress?: (index: number, total: number) => void,
  optimizeLarge = false
): Promise<StoredImageRecord[]> {
  const db = await openMediaDb();
  const saved: StoredImageRecord[] = [];

  for (let i = 0; i < files.length; i++) {
    const originalFile = files[i];
    const file = optimizeLarge ? await optimizeLargeImage(originalFile) : originalFile;
    const { thumbnailBlob, width, height } = await createThumbnailAndMeta(file);
    const now = new Date().toISOString();
    const record: StoredImageRecord = {
      id: uid("img"),
      fileName: file.name,
      folderPath: (originalFile as File & { webkitRelativePath?: string }).webkitRelativePath?.split("/").slice(0, -1).join("/") || null,
      mimeType: file.type || "image/jpeg",
      fileSize: file.size,
      width,
      height,
      caption: null,
      status: "pending",
      blob: file,
      thumbnailBlob,
      createdAt: now,
      updatedAt: now,
    };

    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IMAGES_STORE, "readwrite");
      tx.objectStore(IMAGES_STORE).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });

    saved.push(record);
    onProgress?.(i + 1, files.length);
  }

  db.close();
  return saved;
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
  return {
    id: record.id,
    fileName: record.fileName,
    folderPath: record.folderPath ?? null,
    mimeType: record.mimeType,
    fileSize: record.fileSize,
    width: record.width,
    height: record.height,
    caption: record.caption,
    status: record.status,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    previewUrl: URL.createObjectURL(record.blob),
    thumbnailUrl: URL.createObjectURL(record.thumbnailBlob || record.blob),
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
  const existingGroups = getGroups();
  const importedGroupIds = new Set(data.groups.map((group) => group.id));
  saveGroups([...data.groups, ...existingGroups.filter((group) => !importedGroupIds.has(group.id))]);

  const existingTopics = readJson<Record<string, Array<{ messageThreadId: number; name: string }>>>("tsend_forum_topics_v1", {});
  const mergedTopics = { ...existingTopics };
  for (const [groupId, topics] of Object.entries(data.forumTopics)) {
    const byThreadId = new Map((existingTopics[groupId] || []).map((topic) => [topic.messageThreadId, topic]));
    for (const topic of topics) byThreadId.set(topic.messageThreadId, topic);
    mergedTopics[groupId] = Array.from(byThreadId.values());
  }
  writeJson("tsend_forum_topics_v1", mergedTopics);

  const existingPresets = readJson<Array<{ id: string; name: string; caption: string }>>("tsend_caption_presets_v1", []);
  const mergedPresets = new Map(existingPresets.map((preset) => [preset.id, preset]));
  for (const preset of data.captionPresets) mergedPresets.set(preset.id, preset);
  writeJson("tsend_caption_presets_v1", Array.from(mergedPresets.values()));
  savePreferences(prefs);
}

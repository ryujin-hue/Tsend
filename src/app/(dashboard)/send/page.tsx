"use client";

import React, { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Send,
  Image as ImageIcon,
  Users,
  Search,
  Check,
  Clock,
  AlertCircle,
  CheckCircle2,
  XCircle,
  Ban,
  Loader2,
  Layers,
  Bot,
  FolderOpen,
  Film,
  ArrowUp,
  ArrowDown,
  Eye,
  Timer,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn, formatFileSize, isVideoMedia } from "@/lib/utils";
import { toast } from "sonner";
import { getStoredBotToken } from "@/lib/client-token";
import {
  ALLOWED_TYPES,
  MAX_BATCH_FILES,
  MAX_FILE_SIZE,
  MAX_SESSION_BYTES,
  MAX_VIDEO_SIZE,
} from "@/lib/config";
import {
  createJob,
  getAllImageRecords,
  getGroups,
  getPreferences,
  revokeImageItems,
  toImageItem,
  addImageFiles,
  type ImageItem,
  type SendJobItem,
  type StoredGroup,
  type WatermarkSettings,
} from "@/lib/local-store";
import { executeSendJob, requestCancelSendJob } from "@/lib/telegram-client";
import { createRafBatcher } from "@/lib/perf";

interface LogEntry {
  msg: string;
  status: "sent" | "failed" | "info";
  time: string;
}

interface CaptionPreset {
  id: string;
  name: string;
  caption: string;
}

function renderSafeCaption(value: string): React.ReactNode {
  if (typeof DOMParser === "undefined") return value;
  const parsed = new DOMParser().parseFromString(value, "text/html");
  let keyCounter = 0;

  const toNode = (node: Node): React.ReactNode => {
    if (node.nodeType === Node.TEXT_NODE) return node.textContent;
    if (!(node instanceof HTMLElement)) return null;
    const key = keyCounter++;
    const children = Array.from(node.childNodes).map(toNode);
    switch (node.tagName) {
      case "B":
      case "STRONG":
        return <strong key={key}>{children}</strong>;
      case "I":
      case "EM":
        return <em key={key}>{children}</em>;
      case "U":
        return <u key={key}>{children}</u>;
      case "S":
        return <s key={key}>{children}</s>;
      case "CODE":
        return <code key={key} className="rounded bg-black/10 px-1 font-mono text-[11px]">{children}</code>;
      case "PRE":
        return <pre key={key} className="overflow-x-auto rounded bg-black/10 p-1.5 font-mono text-[11px]">{children}</pre>;
      case "BR":
        return <br key={key} />;
      case "A": {
        const href = node.getAttribute("href") || "";
        if (!href.startsWith("https://") && !href.startsWith("http://")) {
          return <React.Fragment key={key}>{children}</React.Fragment>;
        }
        return (
          <a key={key} href={href} target="_blank" rel="noopener noreferrer" className="underline">
            {children}
          </a>
        );
      }
      default:
        return <React.Fragment key={key}>{children}</React.Fragment>;
    }
  };

  return Array.from(parsed.body.childNodes).map(toNode);
}

export default function SendPage() {
  const [images, setImages] = useState<ImageItem[]>([]);
  const [groups, setGroups] = useState<StoredGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasToken, setHasToken] = useState(false);

  const [selectedImages, setSelectedImages] = useState<string[]>([]);
  const [selectedGroups, setSelectedGroups] = useState<string[]>([]);
  const [imgSearch, setImgSearch] = useState("");
  const [grpSearch, setGrpSearch] = useState("");
  const [selectedFolder, setSelectedFolder] = useState("all");
  const [topicSelections, setTopicSelections] = useState<Record<string, string>>({});
  const [topicRegistry, setTopicRegistry] = useState<Record<string, Array<{ messageThreadId: number; name: string }>>>({});
  const folderInputRef = useRef<HTMLInputElement>(null);

  // Settings
  const [sendAsAlbum, setSendAsAlbum] = useState(true);
  const [albumSize, setAlbumSize] = useState(10);
  const [caption, setCaption] = useState("");
  const [watermarkEnabled, setWatermarkEnabled] = useState(false);
  const [watermarkMode, setWatermarkMode] = useState<"text" | "logo">("text");
  const [watermarkText, setWatermarkText] = useState("@username");
  const [watermarkPosition, setWatermarkPosition] = useState<WatermarkSettings["position"]>("bottom-right");
  const [watermarkOpacity, setWatermarkOpacity] = useState(0.65);
  const [captionPresets, setCaptionPresets] = useState<CaptionPreset[]>([]);
  const [presetName, setPresetName] = useState("");
  const [draggedImageId, setDraggedImageId] = useState<string | null>(null);
  const [mobilePreviewOpen, setMobilePreviewOpen] = useState(false);

  // Execution state
  const [sending, setSending] = useState(false);
  const [cancelRequested, setCancelRequested] = useState(false);
  const [activeJob, setActiveJob] = useState<SendJobItem | null>(null);
  const [progressOpen, setProgressOpen] = useState(false);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [rateLimit, setRateLimit] = useState<{
    target: string;
    remainingSeconds: number;
    totalSeconds: number;
  } | null>(null);
  const cancelRef = useRef(false);
  const sendingRef = useRef(false);
  const imagesRef = useRef<ImageItem[]>([]);
  const logEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const prefs = getPreferences();
    setSendAsAlbum(prefs.sendAsAlbum);
    setAlbumSize(prefs.albumSize);
    setHasToken(Boolean(getStoredBotToken()));
    try {
      const savedPresets = JSON.parse(localStorage.getItem("tsend_caption_presets_v1") || "[]") as CaptionPreset[];
      setCaptionPresets(Array.isArray(savedPresets) ? savedPresets : []);
    } catch {
      setCaptionPresets([]);
    }
    try {
      const savedTopics = JSON.parse(localStorage.getItem("tsend_forum_topics_v1") || "{}") as Record<string, Array<{ messageThreadId: number; name: string }>>;
      setTopicRegistry(savedTopics);
      const initial: Record<string, string> = {};
      for (const groupId of Object.keys(savedTopics)) initial[groupId] = "general";
      setTopicSelections(initial);
    } catch {
      setTopicSelections({});
    }
    folderInputRef.current?.setAttribute("webkitdirectory", "");

    const load = async () => {
      try {
        const recs = await getAllImageRecords();
        revokeImageItems(imagesRef.current);
        const mapped = recs.map(toImageItem);
        imagesRef.current = mapped;
        setImages(mapped);
        setGroups(getGroups().filter((g) => g.isActive));
      } finally {
        setLoading(false);
      }
    };
    load();
    return () => revokeImageItems(imagesRef.current);
  }, []);

  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [logs]);

  const deferredImgSearch = useDeferredValue(imgSearch);
  const deferredGrpSearch = useDeferredValue(grpSearch);
  const selectedImageSet = useMemo(() => new Set(selectedImages), [selectedImages]);
  const selectedGroupSet = useMemo(() => new Set(selectedGroups), [selectedGroups]);
  const imagesById = useMemo(() => new Map(images.map((image) => [image.id, image])), [images]);

  const filteredImages = useMemo(() => {
    const q = deferredImgSearch.trim().toLowerCase();
    return images.filter((i) => {
      const matchesSearch = !q || i.fileName.toLowerCase().includes(q);
      const folder = i.folderPath || "";
      const matchesFolder = selectedFolder === "all" || folder === selectedFolder || folder.startsWith(selectedFolder + "/");
      return matchesSearch && matchesFolder;
    });
  }, [images, deferredImgSearch, selectedFolder]);

  const folderOptions = useMemo(
    () => Array.from(new Set(images.map((image) => image.folderPath).filter((path): path is string => Boolean(path)))).sort(),
    [images]
  );

  const filteredGroups = useMemo(() => {
    const q = deferredGrpSearch.trim().toLowerCase();
    return groups.filter(
      (g) => !q || g.title.toLowerCase().includes(q) || g.chatId.includes(q)
    );
  }, [groups, deferredGrpSearch]);

  const selectWithLimits = (candidates: ImageItem[]) => {
    const picked: string[] = [];
    let bytes = 0;
    let skipped = 0;
    for (const item of candidates) {
      if (picked.length >= MAX_BATCH_FILES || bytes + item.fileSize > MAX_SESSION_BYTES) {
        skipped += 1;
        continue;
      }
      picked.push(item.id);
      bytes += item.fileSize;
    }
    if (skipped > 0) {
      toast.warning(`Had sesi ${MAX_BATCH_FILES} fail / 200MB: ${skipped} media tidak dipilih.`);
    }
    return picked;
  };

  const toggleImage = (id: string) => {
    setSelectedImages((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      const item = imagesById.get(id);
      if (!item) return prev;
      if (prev.length >= MAX_BATCH_FILES) {
        toast.error(`Had ${MAX_BATCH_FILES} fail setiap sesi dicapai.`);
        return prev;
      }
      const currentBytes = prev.reduce((sum, imgId) => sum + (imagesById.get(imgId)?.fileSize ?? 0), 0);
      if (currentBytes + item.fileSize > MAX_SESSION_BYTES) {
        toast.error("Jumlah saiz pilihan melebihi had 200MB setiap sesi.");
        return prev;
      }
      return [...prev, id];
    });
  };

  const toggleGroup = (id: string) => {
    setSelectedGroups((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const orderedImages = selectedImages
    .map((id) => imagesById.get(id))
    .filter((image): image is ImageItem => Boolean(image));
  const selectedTotalBytes = useMemo(
    () => orderedImages.reduce((sum, image) => sum + image.fileSize, 0),
    [orderedImages]
  );
  const totalHits = selectedImages.length * selectedGroups.length;

  /** Pre-flight album chunking preview (per target group). */
  const chunkPreview = useMemo(() => {
    if (!orderedImages.length) return [];
    const compatible = orderedImages.filter(
      (img) => img.mimeType === "image/jpeg" || img.mimeType === "image/png" || img.mimeType === "video/mp4"
    );
    const nonAlbum = orderedImages.length - compatible.length;
    const chunks: Array<{ label: string; count: number; kind: "album" | "single" }> = [];
    if (sendAsAlbum && compatible.length > 1) {
      const size = Math.min(Math.max(2, albumSize), 10);
      let albumIdx = 1;
      for (let i = 0; i < compatible.length; i += size) {
        const count = Math.min(size, compatible.length - i);
        if (count === 1) chunks.push({ label: "Individu", count: 1, kind: "single" });
        else chunks.push({ label: `Album ${albumIdx++}`, count, kind: "album" });
      }
      if (nonAlbum > 0) chunks.push({ label: "Dokumen/GIF", count: nonAlbum, kind: "single" });
    } else {
      chunks.push({ label: "Individu", count: orderedImages.length, kind: "single" });
    }
    return chunks;
  }, [orderedImages, sendAsAlbum, albumSize]);

  const moveSelectedImage = (id: string, offset: number) => {
    setSelectedImages((current) => {
      const index = current.indexOf(id);
      const nextIndex = index + offset;
      if (index < 0 || nextIndex < 0 || nextIndex >= current.length) return current;
      const next = [...current];
      [next[index], next[nextIndex]] = [next[nextIndex], next[index]];
      return next;
    });
  };

  const persistPresets = (next: CaptionPreset[]) => {
    setCaptionPresets(next);
    localStorage.setItem("tsend_caption_presets_v1", JSON.stringify(next));
  };

  const saveCaptionPreset = () => {
    const name = presetName.trim();
    if (!name || !caption.trim()) {
      toast.error("Masukkan nama templat dan kapsyen terlebih dahulu.");
      return;
    }
    persistPresets([...captionPresets, { id: `cap_${Date.now()}`, name, caption }]);
    setPresetName("");
    toast.success("Templat kapsyen disimpan.");
  };

  const progressPct = useMemo(() => {
    if (!activeJob || activeJob.totalSends === 0) return 0;
    return Math.round(
      ((activeJob.completedSends + activeJob.failedSends) / activeJob.totalSends) * 100
    );
  }, [activeJob]);

  const handleStart = async () => {
    if (sendingRef.current) return;
    const token = getStoredBotToken();
    if (!token) {
      toast.error("Masukkan Telegram Bot Token anda di halaman Settings dahulu.");
      return;
    }
    if (!selectedImages.length || !selectedGroups.length) {
      toast.error("Pilih sekurang-kurangnya 1 media dan 1 group.");
      return;
    }
    sendingRef.current = true;

    const pickedImages = selectedImages
      .map((id) => images.find((image) => image.id === id))
      .filter((image): image is ImageItem => Boolean(image))
      .map((image) => ({
        id: image.id,
        fileName: image.fileName,
        batchId: image.batchId,
        safeFileName: image.safeFileName,
        originalName: image.originalName,
        fileType: image.fileType,
        mimeType: image.mimeType,
        fileSize: image.fileSize,
        width: image.width,
        height: image.height,
        duration: image.duration,
        createdAt: image.createdAt,
        expiresAt: image.expiresAt,
        previewUrl: image.previewUrl,
        thumbnailUrl: image.thumbnailUrl,
      }));
    const pickedGroups = groups.filter((g) => selectedGroups.includes(g.id));

    const job = createJob({
      images: pickedImages,
      groups: pickedGroups,
      sendAsAlbum,
      albumSize,
      delayMs: 0,
      caption: caption.trim() || null,
      watermark: { enabled: watermarkEnabled, mode: watermarkMode, text: watermarkText, position: watermarkPosition, opacity: watermarkOpacity },
      topicByGroup: Object.fromEntries(
        pickedGroups.map((group) => [
          group.id,
          topicSelections[group.id] && topicSelections[group.id] !== "general"
            ? Number(topicSelections[group.id])
            : null,
        ])
      ),
    });

    cancelRef.current = false;
    setCancelRequested(false);
    setRateLimit(null);
    setActiveJob(job);
    setLogs([]);
    setSending(true);
    setProgressOpen(true);

    let pendingJob: SendJobItem | null = null;
    let pendingLogs: LogEntry[] = [];
    const uiFlusher = createRafBatcher<void>(() => {
      if (pendingJob) {
        const nextJob = pendingJob;
        pendingJob = null;
        setActiveJob(nextJob);
      }
      if (pendingLogs.length) {
        const nextLogs = pendingLogs;
        pendingLogs = [];
        setLogs((prev) => [...prev, ...nextLogs]);
      }
    });

    try {
      const done = await executeSendJob(job, token, {
        shouldCancel: () => cancelRef.current,
        onRateLimit: (info) => setRateLimit(info),
        onUpdate: (updated, logLine) => {
          pendingJob = updated;
          if (logLine) pendingLogs.push(logLine);
          uiFlusher.push();
        },
      });
      uiFlusher.flush();
      if (done.status === "completed") {
        toast.success(`Selesai: ${done.completedSends} berjaya dihantar.`);
      } else if (done.status === "cancelled") {
        toast.info("Penghantaran dibatalkan.");
      } else {
        toast.error("Semua penghantaran gagal. Semak log untuk butiran.");
      }
    } finally {
      uiFlusher.flush();
      setRateLimit(null);
      sendingRef.current = false;
      setSending(false);
      setCancelRequested(false);
    }
  };

  const renderPreviewBubble = () => (
    <div className="rounded-lg border border-border bg-muted/50 p-3">
      <div className="ml-auto max-w-[94%] rounded-xl rounded-br-sm border border-primary/25 bg-accent p-2.5 text-xs text-foreground">
        {orderedImages.length > 0 && (
          <div className="mb-2 grid grid-cols-2 gap-1">
            {orderedImages.slice(0, albumSize).map((image) => {
              const isVideo = isVideoMedia(image.mimeType, image.fileName);
              return (
                <div key={image.id} className="relative aspect-square overflow-hidden rounded-md bg-muted">
                  {isVideo ? (
                    <>
                      <video src={image.previewUrl} muted playsInline preload="metadata" className="h-full w-full object-cover" />
                      <Film className="absolute inset-0 m-auto h-5 w-5 text-white drop-shadow" />
                    </>
                  ) : (
                    <img src={image.thumbnailUrl} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />
                  )}
                  {watermarkEnabled && !isVideo && (
                    <span
                      className={cn(
                        "pointer-events-none absolute rounded bg-black/55 px-1 py-0.5 font-mono text-[8px] text-white/90",
                        watermarkPosition === "center"
                          ? "left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
                          : watermarkPosition === "bottom-left"
                          ? "bottom-1 left-1"
                          : "bottom-1 right-1"
                      )}
                      style={{ opacity: watermarkOpacity }}
                    >
                      {watermarkMode === "logo" ? "TS" : watermarkText || "@wm"}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )}
        <div className="whitespace-pre-wrap break-words">
          {renderSafeCaption(caption || "Pratonton kapsyen akan muncul di sini.")}
        </div>
        <p className="mt-1 text-right font-mono text-[9px] text-muted-foreground">✓✓</p>
      </div>
    </div>
  );

  return (
    <div className="space-y-5 pb-20 lg:pb-0">
      {/* Crisp Studio Header + Pre-flight Strip */}
      <header className="flex flex-col justify-between gap-4 border-b border-border pb-5 lg:flex-row lg:items-end">
        <div>
          <span className="studio-eyebrow">04 · Telegram Publisher</span>
          <h1 className="mt-1.5">Hantar ke Group</h1>
          <p className="mt-1 max-w-xl text-sm text-muted-foreground">
            Pilih media, tentukan group/topic sasaran dan pantau penghantaran secara masa nyata.
          </p>
          <div className="mt-3 flex flex-wrap gap-1.5 font-mono text-[10.5px] text-muted-foreground">
            <span className="rounded border border-border bg-card px-2 py-0.5 tabular-nums">{images.length} media</span>
            <span className="rounded border border-border bg-card px-2 py-0.5 tabular-nums">{groups.length} group aktif</span>
            <span className="rounded border border-border bg-card px-2 py-0.5">Maks 10 / album</span>
          </div>
          <Button
            type="button"
            variant="outline"
            className="mt-3 min-h-[44px] lg:hidden"
            onClick={() => setMobilePreviewOpen(true)}
          >
            <Eye className="h-4 w-4" />
            Pratonton
          </Button>
        </div>

        <div className="grid shrink-0 grid-cols-3 gap-2 sm:min-w-[300px]">
          <div className="rounded-lg border border-border bg-card px-3 py-2.5">
            <p className="text-[10.5px] font-medium text-muted-foreground">Dipilih</p>
            <p className="mt-0.5 font-mono text-lg font-semibold text-foreground tabular-nums">{selectedImages.length}</p>
          </div>
          <div className="rounded-lg border border-border bg-card px-3 py-2.5">
            <p className="text-[10.5px] font-medium text-muted-foreground">Sasaran</p>
            <p className="mt-0.5 font-mono text-lg font-semibold text-foreground tabular-nums">{selectedGroups.length}</p>
          </div>
          <div className="rounded-lg border border-primary/35 bg-accent px-3 py-2.5">
            <p className="text-[10.5px] font-medium text-accent-foreground/80">Hantaran</p>
            <p className="mt-0.5 font-mono text-lg font-semibold text-accent-foreground tabular-nums">{totalHits}</p>
          </div>
        </div>
      </header>

      {!hasToken && (
        <div className="surface-card flex flex-col justify-between gap-3 border-amber-500/35 bg-amber-500/[0.08] p-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3 text-amber-800 dark:text-amber-200">
            <Bot className="h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
            <p className="text-sm font-medium">
              Bot token anda belum ditetapkan. Tambah token anda sendiri di Settings sebelum menghantar.
            </p>
          </div>
          <Button asChild size="sm" variant="outline" className="min-h-[40px] shrink-0 border-amber-500/40">
            <Link href="/settings">Buka Settings</Link>
          </Button>
        </div>
      )}

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
        {/* Left: Media & Groups Selection */}
        <div className="space-y-5 lg:col-span-8">
          {/* 1. Select Media */}
          <section className="surface-card overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3.5 sm:px-5">
              <div className="flex items-center gap-2">
                <ImageIcon className="h-4 w-4 text-primary" />
                <h2 className="text-sm font-semibold text-foreground">1. Pilih Media</h2>
                <Badge variant="outline" className="font-mono text-[10.5px] tabular-nums">
                  {selectedImages.length}/{images.length}
                </Badge>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Input
                  ref={folderInputRef}
                  type="file"
                  multiple
                  className="hidden"
                  onChange={async (event) => {
                    const files = Array.from(event.target.files || []);
                    event.target.value = "";
                    if (!files.length) return;
                    const supported: File[] = [];
                    let totalBytes = 0;
                    let skipped = 0;
                    for (const incoming of files) {
                      const ext = incoming.name.split(".").pop()?.toLowerCase() ?? "";
                      const inferred =
                        incoming.type ||
                        (ext === "mp4" ? "video/mp4" :
                          ext === "mov" ? "video/quicktime" :
                          ext === "webm" ? "video/webm" :
                          ext === "jpg" || ext === "jpeg" ? "image/jpeg" :
                          ext === "png" ? "image/png" :
                          ext === "gif" ? "image/gif" :
                          ext === "webp" ? "image/webp" : "");
                      if (!ALLOWED_TYPES.includes(inferred)) continue;
                      const isVid = inferred.startsWith("video/");
                      if (isVid && incoming.size > MAX_VIDEO_SIZE) { skipped += 1; continue; }
                      if (!isVid && incoming.size > MAX_FILE_SIZE * 3) { skipped += 1; continue; }
                      if (supported.length >= MAX_BATCH_FILES || totalBytes + incoming.size > MAX_SESSION_BYTES) {
                        skipped += 1;
                        continue;
                      }
                      totalBytes += incoming.size;
                      supported.push(
                        incoming.type === inferred
                          ? incoming
                          : new File([incoming], incoming.name, { type: inferred, lastModified: incoming.lastModified })
                      );
                    }
                    if (!supported.length) {
                      toast.error("Folder ini tiada media yang disokong dalam had 100 fail / 200MB.");
                      return;
                    }
                    try {
                      await addImageFiles(supported, undefined, true);
                      const records = await getAllImageRecords();
                      revokeImageItems(imagesRef.current);
                      const mapped = records.map(toImageItem);
                      imagesRef.current = mapped;
                      setImages(mapped);
                      setSelectedFolder("all");
                      toast.success(
                        skipped > 0
                          ? `${supported.length} media ditambah (${skipped} dilangkau kerana had 100 fail / 200MB).`
                          : `${supported.length} media daripada folder berjaya ditambah ke Gallery.`
                      );
                    } catch (error) {
                      toast.error(error instanceof Error ? error.message : "Gagal membaca folder.");
                    }
                  }}
                />
                <Button
                  size="sm"
                  variant="outline"
                  className="min-h-[38px] text-xs"
                  onClick={() => folderInputRef.current?.click()}
                  disabled={sending}
                >
                  <FolderOpen className="h-3.5 w-3.5" /> Pilih Folder
                </Button>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    placeholder="Cari gambar..."
                    value={imgSearch}
                    onChange={(e) => setImgSearch(e.target.value)}
                    className="h-9 w-36 bg-muted/40 pl-8 text-xs sm:w-44"
                  />
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  className="min-h-[38px] text-xs text-primary"
                  onClick={() =>
                    setSelectedImages(
                      selectedImages.length === filteredImages.length
                        ? []
                        : selectWithLimits(filteredImages)
                    )
                  }
                >
                  {selectedImages.length === filteredImages.length && filteredImages.length > 0
                    ? "Nyahpilih"
                    : "Pilih semua"}
                </Button>
              </div>
            </div>

            {folderOptions.length > 0 && (
              <div className="border-b border-border/60 px-4 py-2.5">
                <label className="block space-y-1">
                  <span className="text-[11px] font-medium text-muted-foreground">Tapis mengikut folder</span>
                  <Select
                    value={selectedFolder}
                    onValueChange={(nextFolder) => {
                      setSelectedFolder(nextFolder);
                      if (nextFolder !== "all") {
                        setSelectedImages(
                          selectWithLimits(
                            images.filter((image) => {
                              const folder = image.folderPath || "";
                              return folder === nextFolder || folder.startsWith(nextFolder + "/");
                            })
                          )
                        );
                      }
                    }}
                  >
                    <SelectTrigger className="h-10 w-full rounded-lg bg-card text-xs">
                      <SelectValue placeholder="Pilih folder" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Semua folder</SelectItem>
                      {folderOptions.map((folder) => (
                        <SelectItem key={folder} value={folder}>{folder}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </label>
              </div>
            )}

            <div className="p-4">
              {loading ? (
                <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 md:grid-cols-5 xl:grid-cols-6" aria-busy="true" aria-label="Memuatkan media">
                  {Array.from({ length: 12 }).map((_, index) => (
                    <div key={index} className="skeleton-shimmer aspect-square rounded-lg bg-muted" />
                  ))}
                </div>
              ) : filteredImages.length === 0 ? (
                <div className="py-10 text-center">
                  <p className="text-sm text-muted-foreground">Tiada gambar tersedia.</p>
                  <Button asChild size="sm" variant="outline" className="mt-3 min-h-[40px]">
                    <Link href="/upload">Muat Naik Gambar</Link>
                  </Button>
                </div>
              ) : (
                <div className="grid max-h-80 grid-cols-3 gap-2.5 overflow-y-auto pr-1 scrollbar-thin sm:grid-cols-4 md:grid-cols-5 xl:grid-cols-6">
                  {filteredImages.map((img) => {
                    const active = selectedImageSet.has(img.id);
                    const isVideo = isVideoMedia(img.mimeType, img.fileName);
                    const showPoster = isVideo && Boolean(img.hasThumbnail);
                    return (
                      <button
                        key={img.id}
                        type="button"
                        onClick={() => toggleImage(img.id)}
                        className={cn(
                          "group relative aspect-square overflow-hidden rounded-lg border-2 bg-muted text-left transition-[border-color,transform] active:scale-[0.97]",
                          active ? "border-primary ring-2 ring-primary/25" : "border-transparent hover:border-border"
                        )}
                      >
                        {showPoster ? (
                          <div className="relative h-full w-full bg-[#0b0f15]">
                            <img src={img.thumbnailUrl} alt={img.fileName} loading="lazy" decoding="async" className="h-full w-full object-cover" />
                            <span className="pointer-events-none absolute inset-0 flex items-center justify-center">
                              <span className="rounded-full bg-black/60 p-1.5 text-white"><Film className="h-4 w-4" /></span>
                            </span>
                          </div>
                        ) : isVideo ? (
                          <div className="relative h-full w-full bg-[#0b0f15]">
                            <video src={img.previewUrl} muted playsInline preload="metadata" className="h-full w-full object-cover" aria-label={`Pratonton ${img.fileName}`} />
                            <span className="pointer-events-none absolute inset-0 flex items-center justify-center">
                              <span className="rounded-full bg-black/60 p-1.5 text-white"><Film className="h-4 w-4" /></span>
                            </span>
                          </div>
                        ) : (
                          <img src={img.thumbnailUrl} alt={img.fileName} loading="lazy" decoding="async" className="h-full w-full object-cover" />
                        )}
                        <div
                          className={cn(
                            "absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-md border transition-colors",
                            active
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-white/75 bg-black/35 text-transparent"
                          )}
                        >
                          <Check className="h-3 w-3" />
                        </div>
                        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent px-1.5 py-1">
                          <p className="truncate font-mono text-[9.5px] text-white tabular-nums">
                            {formatFileSize(img.fileSize)}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </section>

          {/* Album Ordering */}
          {orderedImages.length > 0 && (
            <section className="surface-card space-y-3 p-4">
              <div>
                <h2 className="text-sm font-semibold text-foreground">Turutan Album</h2>
                <p className="text-xs text-muted-foreground">
                  Item pertama menjadi kulit hadapan dan menerima kapsyen utama. Seret atau gunakan anak panah.
                </p>
              </div>
              <div className="space-y-1.5">
                {orderedImages.map((image, index) => (
                  <div
                    key={image.id}
                    draggable
                    onDragStart={() => setDraggedImageId(image.id)}
                    onDragOver={(event) => event.preventDefault()}
                    onDrop={() => {
                      if (!draggedImageId || draggedImageId === image.id) return;
                      setSelectedImages((current) => {
                        const next = [...current];
                        const from = next.indexOf(draggedImageId);
                        const to = next.indexOf(image.id);
                        if (from < 0 || to < 0) return current;
                        next.splice(to, 0, ...next.splice(from, 1));
                        return next;
                      });
                      setDraggedImageId(null);
                    }}
                    className="flex items-center gap-2.5 rounded-lg border border-border bg-muted/30 p-2"
                  >
                    <Badge className="font-mono tabular-nums">{index + 1}</Badge>
                    <div className="relative h-9 w-9 shrink-0 overflow-hidden rounded bg-muted">
                      {isVideoMedia(image.mimeType, image.fileName) ? (
                        image.hasThumbnail ? (
                          <img src={image.thumbnailUrl} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />
                        ) : (
                          <video src={image.previewUrl} muted playsInline preload="metadata" className="h-full w-full object-cover" />
                        )
                      ) : (
                        <img src={image.thumbnailUrl} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />
                      )}
                    </div>
                    <span className="min-w-0 flex-1 truncate text-xs font-medium text-foreground">
                      {image.fileName}
                    </span>
                    <div className="flex shrink-0 items-center gap-1">
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        className="h-9 w-9 sm:h-8 sm:w-8"
                        disabled={index === 0}
                        onClick={() => moveSelectedImage(image.id, -1)}
                        aria-label="Alih ke atas"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        className="h-9 w-9 sm:h-8 sm:w-8"
                        disabled={index === orderedImages.length - 1}
                        onClick={() => moveSelectedImage(image.id, 1)}
                        aria-label="Alih ke bawah"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* 2. Select Groups */}
          <section className="surface-card overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3.5 sm:px-5">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                <h2 className="text-sm font-semibold text-foreground">2. Pilih Group Sasaran</h2>
                <Badge variant="outline" className="font-mono text-[10.5px] tabular-nums">
                  {selectedGroups.length}/{groups.length}
                </Badge>
              </div>
              <div className="flex items-center gap-2">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    placeholder="Cari group..."
                    value={grpSearch}
                    onChange={(e) => setGrpSearch(e.target.value)}
                    className="h-9 w-36 bg-muted/40 pl-8 text-xs sm:w-44"
                  />
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  className="min-h-[38px] text-xs text-primary"
                  onClick={() =>
                    setSelectedGroups(
                      selectedGroups.length === filteredGroups.length
                        ? []
                        : filteredGroups.map((g) => g.id)
                    )
                  }
                >
                  {selectedGroups.length === filteredGroups.length && filteredGroups.length > 0
                    ? "Nyahpilih"
                    : "Pilih semua"}
                </Button>
              </div>
            </div>

            <div className="p-4">
              {filteredGroups.length === 0 ? (
                <div className="py-10 text-center">
                  <p className="text-sm text-muted-foreground">Tiada group aktif ditemui.</p>
                  <Button asChild size="sm" variant="outline" className="mt-3 min-h-[40px]">
                    <Link href="/groups">Urus Group</Link>
                  </Button>
                </div>
              ) : (
                <div className="grid max-h-64 grid-cols-1 gap-2 overflow-y-auto pr-1 scrollbar-thin sm:grid-cols-2">
                  {filteredGroups.map((g) => {
                    const active = selectedGroupSet.has(g.id);
                    return (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => toggleGroup(g.id)}
                        className={cn(
                          "flex min-h-[56px] items-center gap-3 rounded-lg border p-3 text-left transition-colors active:scale-[0.99]",
                          active
                            ? "border-primary/60 bg-accent"
                            : "border-border bg-card hover:bg-muted/45"
                        )}
                      >
                        <div
                          className={cn(
                            "flex h-5 w-5 shrink-0 items-center justify-center rounded border",
                            active
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-border bg-background text-transparent"
                          )}
                        >
                          <Check className="h-3 w-3" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-foreground">{g.title}</p>
                          <p className="truncate font-mono text-[10.5px] text-muted-foreground">{g.chatId}</p>
                        </div>
                        <Badge variant="outline" className="shrink-0 text-[10px] capitalize">
                          {g.type}
                        </Badge>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        </div>

        {/* Right: Send Configuration & Pre-flight Summary */}
        <aside className="space-y-4 lg:sticky lg:top-[76px] lg:col-span-4">
          <section className="surface-card space-y-4 p-4 sm:p-5">
            <div>
              <h2 className="text-sm font-semibold text-foreground">3. Tetapan Penghantaran</h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Sesuaikan mod album, topik dan kapsyen.
              </p>
            </div>

            {selectedGroups.length > 0 && (
              <div className="space-y-2">
                <div>
                  <p className="text-xs font-semibold text-foreground">Topic Telegram</p>
                  <p className="text-[11px] text-muted-foreground">
                    Pilih destinasi Topic bagi setiap group.
                  </p>
                </div>
                <div className="max-h-48 space-y-2 overflow-y-auto scrollbar-thin">
                  {groups
                    .filter((group) => selectedGroups.includes(group.id))
                    .map((group) => (
                      <label key={group.id} className="block space-y-1 rounded-lg border border-border bg-muted/30 p-2.5">
                        <span className="block truncate text-[11px] font-medium text-foreground">
                          {group.title}
                        </span>
                        <Select
                          value={topicSelections[group.id] || "general"}
                          onValueChange={(value) =>
                            setTopicSelections((current) => ({ ...current, [group.id]: value }))
                          }
                        >
                          <SelectTrigger className="h-10 w-full rounded-lg bg-card text-xs">
                            <SelectValue placeholder="Pilih Topic" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="general">General (lalai)</SelectItem>
                            {(topicRegistry[group.id] || []).map((topic) => (
                              <SelectItem key={topic.messageThreadId} value={String(topic.messageThreadId)}>
                                {topic.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </label>
                    ))}
                </div>
              </div>
            )}

            <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-muted/35 p-3">
              <div className="flex items-center gap-2.5">
                <Layers className="h-4 w-4 shrink-0 text-primary" />
                <div>
                  <p className="text-sm font-medium text-foreground">Mod Album</p>
                  <p className="text-[11px] text-muted-foreground">Gabung hingga 10 gambar</p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <span className={cn("font-mono text-[11px] font-medium", sendAsAlbum ? "text-primary" : "text-muted-foreground")}>
                  {sendAsAlbum ? "Aktif" : "Mati"}
                </span>
                <Switch checked={sendAsAlbum} onCheckedChange={setSendAsAlbum} aria-label="Mod Album" />
              </div>
            </div>

            {sendAsAlbum && (
              <div className="space-y-2">
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-foreground">Saiz setiap album</span>
                  <span className="font-mono font-semibold text-primary tabular-nums">{albumSize} gambar</span>
                </div>
                <Slider min={2} max={10} step={1} value={[albumSize]} onValueChange={([v]) => setAlbumSize(v)} />
              </div>
            )}

            {/* Album Chunking Preview */}
            {chunkPreview.length > 0 && (
              <div className="space-y-1.5 rounded-lg border border-border bg-muted/30 p-3">
                <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                  Pratonton Pembahagian Batch
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {chunkPreview.map((chunk, i) => (
                    <span
                      key={i}
                      className={cn(
                        "inline-flex items-center gap-1 rounded border px-2 py-0.5 font-mono text-[10.5px] tabular-nums",
                        chunk.kind === "album"
                          ? "border-primary/30 bg-accent text-accent-foreground"
                          : "border-border bg-card text-muted-foreground"
                      )}
                    >
                      {chunk.label} ({chunk.count})
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-2">
              <label className="text-xs font-medium text-foreground">Kapsyen (HTML Telegram)</label>
              <Textarea
                rows={3}
                placeholder="Contoh: <b>Promosi Hari Ini!</b>"
                value={caption}
                onChange={(event) => setCaption(event.target.value)}
                className="resize-none text-sm"
              />
              <div className="flex flex-wrap gap-1.5">
                {["{filename}", "{index}", "{date}"].map((variable) => (
                  <Button
                    key={variable}
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-8 px-2 font-mono text-[11px]"
                    onClick={() => setCaption((current) => current + variable)}
                  >
                    {variable}
                  </Button>
                ))}
              </div>
              <div className="flex gap-2">
                <Input
                  value={presetName}
                  onChange={(event) => setPresetName(event.target.value)}
                  placeholder="Nama templat"
                  className="h-9 min-w-0 text-xs"
                />
                <Button type="button" size="sm" variant="outline" className="h-9 shrink-0" onClick={saveCaptionPreset}>
                  Simpan
                </Button>
              </div>
              {captionPresets.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {captionPresets.map((preset) => (
                    <span
                      key={preset.id}
                      className="inline-flex items-center gap-1 rounded-md border border-border bg-muted/40 px-2 py-1 text-[11px]"
                    >
                      <button type="button" className="hover:text-primary" onClick={() => setCaption(preset.caption)}>
                        {preset.name}
                      </button>
                      <button
                        type="button"
                        aria-label={`Padam ${preset.name}`}
                        onClick={() => persistPresets(captionPresets.filter((item) => item.id !== preset.id))}
                        className="ml-0.5 text-destructive hover:opacity-80"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            <section className="space-y-3 rounded-lg border border-border bg-muted/25 p-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-foreground">Tera Air (Watermark)</p>
                  <p className="text-[11px] text-muted-foreground">Diterapkan pada salinan semasa penghantaran sahaja.</p>
                </div>
                <Switch checked={watermarkEnabled} onCheckedChange={setWatermarkEnabled} aria-label="Tera Air (Watermark)" />
              </div>
              {watermarkEnabled && (
                <>
                  <Select value={watermarkMode} onValueChange={(value) => setWatermarkMode(value as "text" | "logo")}>
                    <SelectTrigger className="h-9 rounded-lg bg-card text-xs"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="text">Teks</SelectItem>
                      <SelectItem value="logo">Logo Lut Sinar (/brand/tsend-logo-watermark.svg)</SelectItem>
                    </SelectContent>
                  </Select>
                  {watermarkMode === "text" && (
                    <Input
                      value={watermarkText}
                      onChange={(event) => setWatermarkText(event.target.value)}
                      maxLength={80}
                      placeholder="@username"
                      className="h-9 text-xs"
                    />
                  )}
                  <Select value={watermarkPosition} onValueChange={(value) => setWatermarkPosition(value as WatermarkSettings["position"])}>
                    <SelectTrigger className="h-9 rounded-lg bg-card text-xs"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="bottom-right">Bawah Kanan</SelectItem>
                      <SelectItem value="bottom-left">Bawah Kiri</SelectItem>
                      <SelectItem value="center">Tengah</SelectItem>
                    </SelectContent>
                  </Select>
                  <div>
                    <div className="mb-1 flex justify-between font-mono text-[11px] text-muted-foreground tabular-nums">
                      <span>Kelegapan</span>
                      <span>{Math.round(watermarkOpacity * 100)}%</span>
                    </div>
                    <Slider min={10} max={100} step={5} value={[Math.round(watermarkOpacity * 100)]} onValueChange={([value]) => setWatermarkOpacity(value / 100)} />
                  </div>
                </>
              )}
            </section>

            {/* Desktop Telegram Preview */}
            <section className="hidden space-y-1.5 lg:block">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                Pratonton Telegram
              </p>
              {renderPreviewBubble()}
            </section>

            {/* Pre-flight Summary */}
            <div className="space-y-1.5 rounded-lg border border-border bg-muted/40 p-3 text-xs">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Gambar dipilih</span>
                <span className="font-mono font-semibold text-foreground tabular-nums">
                  {selectedImages.length}/{MAX_BATCH_FILES}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Saiz sesi dipilih</span>
                <span className="font-mono font-semibold text-foreground tabular-nums">
                  {formatFileSize(selectedTotalBytes)} / 200 MB
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Group dipilih</span>
                <span className="font-mono font-semibold text-foreground tabular-nums">{selectedGroups.length}</span>
              </div>
              <div className="flex justify-between border-t border-border pt-1.5">
                <span className="font-medium text-foreground">Jumlah hantaran</span>
                <span className="font-mono font-bold text-primary tabular-nums">{totalHits}</span>
              </div>
            </div>

            <Button onClick={handleStart} disabled={sending || totalHits === 0} className="h-11 w-full font-semibold">
              {sending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Menghantar...
                </>
              ) : (
                <>
                  <Send className="h-4 w-4" />
                  Hantar Sekarang
                </>
              )}
            </Button>
          </section>
        </aside>
      </div>

      {/* Mobile Sticky Action Bar (respects bottom nav + safe area) */}
      <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-20 border-t border-border bg-card/95 px-3.5 py-2.5 backdrop-blur-md lg:hidden">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
          <div className="min-w-0 text-xs">
            <p className="truncate font-mono font-semibold text-foreground tabular-nums">
              {selectedImages.length} × {selectedGroups.length}
            </p>
            <p className="text-[11px] text-muted-foreground tabular-nums">{totalHits} penghantaran</p>
          </div>
          <Button onClick={handleStart} disabled={sending || totalHits === 0} className="min-h-[44px] shrink-0 px-4">
            <Send className="h-4 w-4" />
            Hantar Sekarang
          </Button>
        </div>
      </div>

      {/* Mobile Preview Dialog */}
      <Dialog open={mobilePreviewOpen} onOpenChange={setMobilePreviewOpen}>
        <DialogContent className="max-h-[85dvh] overflow-y-auto lg:hidden">
          <DialogHeader>
            <DialogTitle>Pratonton Telegram</DialogTitle>
          </DialogHeader>
          {renderPreviewBubble()}
        </DialogContent>
      </Dialog>

      {/* Live Progress Dialog */}
      <Dialog open={progressOpen} onOpenChange={(o) => !sending && setProgressOpen(o)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {sending ? (
                <Loader2 className="h-4 w-4 animate-spin text-primary" />
              ) : activeJob?.status === "completed" ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
              ) : (
                <AlertCircle className="h-4 w-4 text-destructive" />
              )}
              {sending
                ? "Sedang menghantar..."
                : activeJob?.status === "cancelled"
                ? "Penghantaran dibatalkan"
                : "Penghantaran selesai"}
            </DialogTitle>
          </DialogHeader>

          {activeJob && (
            <div className="space-y-4">
              <div>
                <div className="mb-1.5 flex justify-between font-mono text-xs font-medium text-muted-foreground tabular-nums">
                  <span>
                    {activeJob.completedSends} berjaya · {activeJob.failedSends} gagal ·{" "}
                    {Math.max(0, activeJob.totalSends - activeJob.completedSends - activeJob.failedSends)} baki
                  </span>
                  <span className="text-foreground">{progressPct}%</span>
                </div>
                <Progress value={progressPct} className="h-2" />
              </div>

              {/* HTTP 429 retry_after Countdown Banner */}
              {rateLimit && (
                <div
                  role="status"
                  aria-live="polite"
                  className="space-y-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-amber-800 dark:text-amber-200"
                >
                  <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                    <span className="inline-flex items-center gap-1.5">
                      <Timer className="h-4 w-4 shrink-0" />
                      Had kadar Telegram (HTTP 429) — {rateLimit.target}
                    </span>
                    <span className="font-mono tabular-nums">
                      retry_after: {rateLimit.remainingSeconds}s
                    </span>
                  </div>
                  <Progress
                    value={
                      rateLimit.totalSeconds > 0
                        ? Math.round(((rateLimit.totalSeconds - rateLimit.remainingSeconds) / rateLimit.totalSeconds) * 100)
                        : 100
                    }
                    className="h-1.5 bg-amber-500/20"
                  />
                </div>
              )}

              {(activeJob.media?.length ?? 0) > 0 && (
                <div className="max-h-40 space-y-2 overflow-y-auto rounded-lg border border-border bg-muted/35 p-2.5 scrollbar-thin">
                  <p className="text-[11px] font-semibold text-foreground">
                    Media dalam batch ({activeJob.media.filter((item) => item.status === "success").length}/{activeJob.media.length} selesai)
                  </p>
                  {activeJob.media.map((item) => (
                    <div key={item.id} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="min-w-0 truncate font-medium text-foreground">{item.originalName}</span>
                        <span
                          className={cn(
                            "shrink-0 font-mono font-semibold tabular-nums",
                            item.status === "success"
                              ? "text-emerald-600 dark:text-emerald-400"
                              : item.status === "failed"
                              ? "text-destructive"
                              : "text-primary"
                          )}
                        >
                          {item.status === "queued" ? "menunggu" : item.status} · {item.progress}%
                        </span>
                      </div>
                      <Progress value={item.progress} className="h-1" />
                    </div>
                  ))}
                </div>
              )}

              {sending && (
                <div
                  className={cn(
                    "rounded-lg border px-3 py-2 text-xs",
                    cancelRequested
                      ? "border-amber-500/35 bg-amber-500/10 text-amber-800 dark:text-amber-200"
                      : "border-primary/25 bg-accent/60 text-accent-foreground"
                  )}
                >
                  {cancelRequested
                    ? "Pembatalan diminta. Sistem sedang menamatkan permintaan Telegram yang sudah bermula dan tidak akan memulakan batch baharu."
                    : "Anda boleh membatalkan pada bila-bila masa. Permintaan yang sudah dihantar kepada Telegram mungkin masih selesai."}
                </div>
              )}

              <div className="h-52 space-y-1.5 overflow-y-auto rounded-lg border border-border bg-[#0b1016] p-3 font-mono text-[11px] text-slate-200 scrollbar-thin">
                <div className="mb-2 flex items-center justify-between border-b border-white/10 pb-2">
                  <span aria-label="Tsend" className="font-sans text-sm font-extrabold tracking-tight text-white">
                    T<span className="text-sky-400">send</span>
                  </span>
                  <span className="text-[10px] tracking-wider text-slate-400">LOG PENGHANTARAN</span>
                </div>
                {logs.length === 0 ? (
                  <p className="text-slate-400">Menunggu respons daripada Telegram...</p>
                ) : (
                  logs.map((line, i) => (
                    <div key={i} className="flex items-start gap-2">
                      <span className="shrink-0 text-slate-500 tabular-nums">{line.time}</span>
                      {line.status === "sent" ? (
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                      ) : line.status === "failed" ? (
                        <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" />
                      ) : (
                        <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-400" />
                      )}
                      <span className="break-all">{line.msg}</span>
                    </div>
                  ))
                )}
                <div ref={logEndRef} />
              </div>

              <div className="flex justify-end gap-2">
                {sending ? (
                  <Button
                    variant="outline"
                    onClick={() => {
                      cancelRef.current = true;
                      if (activeJob?.id) requestCancelSendJob(activeJob.id);
                      setCancelRequested(true);
                      toast.info("Pembatalan diterima. Permintaan Telegram yang sudah bermula akan direkodkan jika berjaya; batch seterusnya dihentikan.");
                    }}
                    disabled={cancelRequested}
                    className="min-h-[40px] border-destructive/35 text-destructive hover:bg-destructive/10 disabled:opacity-60"
                  >
                    {cancelRequested ? <Loader2 className="h-4 w-4 animate-spin" /> : <Ban className="h-4 w-4" />}
                    {cancelRequested ? "Sedang membatalkan..." : "Batal Penghantaran"}
                  </Button>
                ) : (
                  <>
                    <Button asChild variant="outline" className="min-h-[40px]">
                      <Link href="/history">Lihat Sejarah</Link>
                    </Button>
                    <Button onClick={() => setProgressOpen(false)} className="min-h-[40px]">
                      Tutup
                    </Button>
                  </>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

"use client";

import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Bot, Eye, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
  addImageFiles,
  createJob,
  getAllImageRecords,
  getGroups,
  getPreferences,
  revokeImageItems,
  toImageItem,
  type ImageItem,
  type SendJobItem,
  type StoredGroup,
  type WatermarkSettings,
} from "@/lib/local-store";
import { executeSendJob, requestCancelSendJob } from "@/lib/telegram-client";
import { createRafBatcher } from "@/lib/perf";
import { SendAlbumOrder } from "@/components/send/send-album-order";
import { SendGroupPicker } from "@/components/send/send-group-picker";
import { SendMediaPicker } from "@/components/send/send-media-picker";
import { SendOptionsPanel } from "@/components/send/send-options-panel";
import { SendPreviewBubble } from "@/components/send/send-preview-bubble";
import { SendProgressDialog } from "@/components/send/send-progress-dialog";
import type {
  CaptionPreset,
  ChunkPreviewItem,
  LogEntry,
  RateLimitInfo,
  SavedTopic,
} from "@/components/send/types";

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
  const [topicRegistry, setTopicRegistry] = useState<Record<string, SavedTopic[]>>({});
  const folderInputRef = useRef<HTMLInputElement>(null);

  // Settings
  const [sendAsAlbum, setSendAsAlbum] = useState(true);
  const [albumSize, setAlbumSize] = useState(10);
  const [caption, setCaption] = useState("");
  const [watermarkEnabled, setWatermarkEnabled] = useState(false);
  const [watermarkMode, setWatermarkMode] = useState<"text" | "logo">("text");
  const [watermarkText, setWatermarkText] = useState("@username");
  const [watermarkPosition, setWatermarkPosition] =
    useState<WatermarkSettings["position"]>("bottom-right");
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
  const [rateLimit, setRateLimit] = useState<RateLimitInfo | null>(null);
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
      const savedPresets = JSON.parse(
        localStorage.getItem("tsend_caption_presets_v1") || "[]"
      ) as CaptionPreset[];
      setCaptionPresets(Array.isArray(savedPresets) ? savedPresets : []);
    } catch {
      setCaptionPresets([]);
    }
    try {
      const savedTopics = JSON.parse(
        localStorage.getItem("tsend_forum_topics_v1") || "{}"
      ) as Record<string, SavedTopic[]>;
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
  const imagesById = useMemo(
    () => new Map(images.map((image) => [image.id, image])),
    [images]
  );

  const filteredImages = useMemo(() => {
    const q = deferredImgSearch.trim().toLowerCase();
    return images.filter((i) => {
      const matchesSearch = !q || i.fileName.toLowerCase().includes(q);
      const folder = i.folderPath || "";
      const matchesFolder =
        selectedFolder === "all" ||
        folder === selectedFolder ||
        folder.startsWith(selectedFolder + "/");
      return matchesSearch && matchesFolder;
    });
  }, [images, deferredImgSearch, selectedFolder]);

  const folderOptions = useMemo(
    () =>
      Array.from(
        new Set(
          images
            .map((image) => image.folderPath)
            .filter((path): path is string => Boolean(path))
        )
      ).sort(),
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
      toast.warning(
        `Had sesi ${MAX_BATCH_FILES} fail / 200MB: ${skipped} media tidak dipilih.`
      );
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
      const currentBytes = prev.reduce(
        (sum, imgId) => sum + (imagesById.get(imgId)?.fileSize ?? 0),
        0
      );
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

  const handleFolderFilesSelected = async (files: File[]) => {
    if (!files.length) return;
    const supported: File[] = [];
    let totalBytes = 0;
    let skipped = 0;
    for (const incoming of files) {
      const ext = incoming.name.split(".").pop()?.toLowerCase() ?? "";
      const inferred =
        incoming.type ||
        (ext === "mp4"
          ? "video/mp4"
          : ext === "mov"
          ? "video/quicktime"
          : ext === "webm"
          ? "video/webm"
          : ext === "jpg" || ext === "jpeg"
          ? "image/jpeg"
          : ext === "png"
          ? "image/png"
          : ext === "gif"
          ? "image/gif"
          : ext === "webp"
          ? "image/webp"
          : "");
      if (!ALLOWED_TYPES.includes(inferred)) continue;
      const isVid = inferred.startsWith("video/");
      if (isVid && incoming.size > MAX_VIDEO_SIZE) {
        skipped += 1;
        continue;
      }
      if (!isVid && incoming.size > MAX_FILE_SIZE * 3) {
        skipped += 1;
        continue;
      }
      if (
        supported.length >= MAX_BATCH_FILES ||
        totalBytes + incoming.size > MAX_SESSION_BYTES
      ) {
        skipped += 1;
        continue;
      }
      totalBytes += incoming.size;
      supported.push(
        incoming.type === inferred
          ? incoming
          : new File([incoming], incoming.name, {
              type: inferred,
              lastModified: incoming.lastModified,
            })
      );
    }
    if (!supported.length) {
      toast.error(
        "Folder ini tiada media yang disokong dalam had 100 fail / 200MB."
      );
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
  };

  const orderedImages = selectedImages
    .map((id) => imagesById.get(id))
    .filter((image): image is ImageItem => Boolean(image));
  const selectedTotalBytes = useMemo(
    () => orderedImages.reduce((sum, image) => sum + image.fileSize, 0),
    [orderedImages]
  );
  const totalHits = selectedImages.length * selectedGroups.length;

  const chunkPreview = useMemo<ChunkPreviewItem[]>(() => {
    if (!orderedImages.length) return [];
    const compatible = orderedImages.filter(
      (img) =>
        img.mimeType === "image/jpeg" ||
        img.mimeType === "image/png" ||
        img.mimeType === "video/mp4"
    );
    const nonAlbum = orderedImages.length - compatible.length;
    const chunks: ChunkPreviewItem[] = [];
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

  const handleDropReorder = (targetId: string) => {
    if (!draggedImageId || draggedImageId === targetId) return;
    setSelectedImages((current) => {
      const next = [...current];
      const from = next.indexOf(draggedImageId);
      const to = next.indexOf(targetId);
      if (from < 0 || to < 0) return current;
      next.splice(to, 0, ...next.splice(from, 1));
      return next;
    });
    setDraggedImageId(null);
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
      watermark: {
        enabled: watermarkEnabled,
        mode: watermarkMode,
        text: watermarkText,
        position: watermarkPosition,
        opacity: watermarkOpacity,
      },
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

  return (
    <div className="space-y-5 pb-20 lg:pb-0">
      <header className="flex flex-col justify-between gap-4 border-b border-border pb-5 lg:flex-row lg:items-end">
        <div>
          <span className="studio-eyebrow">04 · Telegram Publisher</span>
          <h1 className="mt-1.5">Hantar ke Group</h1>
          <p className="mt-1 max-w-xl text-sm text-muted-foreground">
            Pilih media, tentukan group/topic sasaran dan pantau penghantaran secara masa nyata.
          </p>
          <div className="mt-3 flex flex-wrap gap-1.5 font-mono text-[10.5px] text-muted-foreground">
            <span className="rounded border border-border bg-card px-2 py-0.5 tabular-nums">
              {images.length} media
            </span>
            <span className="rounded border border-border bg-card px-2 py-0.5 tabular-nums">
              {groups.length} group aktif
            </span>
            <span className="rounded border border-border bg-card px-2 py-0.5">
              Maks 10 / album
            </span>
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
            <p className="mt-0.5 font-mono text-lg font-semibold text-foreground tabular-nums">
              {selectedImages.length}
            </p>
          </div>
          <div className="rounded-lg border border-border bg-card px-3 py-2.5">
            <p className="text-[10.5px] font-medium text-muted-foreground">Sasaran</p>
            <p className="mt-0.5 font-mono text-lg font-semibold text-foreground tabular-nums">
              {selectedGroups.length}
            </p>
          </div>
          <div className="rounded-lg border border-primary/35 bg-accent px-3 py-2.5">
            <p className="text-[10.5px] font-medium text-accent-foreground/80">Hantaran</p>
            <p className="mt-0.5 font-mono text-lg font-semibold text-accent-foreground tabular-nums">
              {totalHits}
            </p>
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
        <div className="space-y-5 lg:col-span-8">
          <SendMediaPicker
            loading={loading}
            sending={sending}
            totalCount={images.length}
            filteredImages={filteredImages}
            selectedImages={selectedImages}
            selectedImageSet={selectedImageSet}
            folderOptions={folderOptions}
            selectedFolder={selectedFolder}
            imgSearch={imgSearch}
            folderInputRef={folderInputRef}
            onImgSearchChange={setImgSearch}
            onFolderFilesSelected={(files) => void handleFolderFilesSelected(files)}
            onFolderFilterChange={(nextFolder) => {
              setSelectedFolder(nextFolder);
              if (nextFolder !== "all") {
                setSelectedImages(
                  selectWithLimits(
                    images.filter((image) => {
                      const folder = image.folderPath || "";
                      return (
                        folder === nextFolder || folder.startsWith(nextFolder + "/")
                      );
                    })
                  )
                );
              }
            }}
            onToggleSelectAll={() =>
              setSelectedImages(
                selectedImages.length === filteredImages.length
                  ? []
                  : selectWithLimits(filteredImages)
              )
            }
            onToggleImage={toggleImage}
          />

          <SendAlbumOrder
            orderedImages={orderedImages}
            draggedImageId={draggedImageId}
            onDragStart={setDraggedImageId}
            onDropOn={handleDropReorder}
            onMove={moveSelectedImage}
          />

          <SendGroupPicker
            totalCount={groups.length}
            filteredGroups={filteredGroups}
            selectedGroups={selectedGroups}
            selectedGroupSet={selectedGroupSet}
            grpSearch={grpSearch}
            onGrpSearchChange={setGrpSearch}
            onToggleSelectAll={() =>
              setSelectedGroups(
                selectedGroups.length === filteredGroups.length
                  ? []
                  : filteredGroups.map((g) => g.id)
              )
            }
            onToggleGroup={toggleGroup}
          />
        </div>

        <SendOptionsPanel
          groups={groups}
          selectedGroups={selectedGroups}
          selectedImagesCount={selectedImages.length}
          selectedTotalBytes={selectedTotalBytes}
          totalHits={totalHits}
          orderedImages={orderedImages}
          topicRegistry={topicRegistry}
          topicSelections={topicSelections}
          sendAsAlbum={sendAsAlbum}
          albumSize={albumSize}
          chunkPreview={chunkPreview}
          caption={caption}
          presetName={presetName}
          captionPresets={captionPresets}
          watermarkEnabled={watermarkEnabled}
          watermarkMode={watermarkMode}
          watermarkText={watermarkText}
          watermarkPosition={watermarkPosition}
          watermarkOpacity={watermarkOpacity}
          sending={sending}
          onTopicChange={(groupId, value) =>
            setTopicSelections((current) => ({ ...current, [groupId]: value }))
          }
          onSendAsAlbumChange={setSendAsAlbum}
          onAlbumSizeChange={setAlbumSize}
          onCaptionChange={setCaption}
          onAppendCaptionVar={(variable) =>
            setCaption((current) => current + variable)
          }
          onPresetNameChange={setPresetName}
          onSavePreset={saveCaptionPreset}
          onDeletePreset={(id) =>
            persistPresets(captionPresets.filter((item) => item.id !== id))
          }
          onWatermarkEnabledChange={setWatermarkEnabled}
          onWatermarkModeChange={setWatermarkMode}
          onWatermarkTextChange={setWatermarkText}
          onWatermarkPositionChange={setWatermarkPosition}
          onWatermarkOpacityChange={setWatermarkOpacity}
          onStart={handleStart}
        />
      </div>

      {/* Mobile Sticky Action Bar (respects bottom nav + safe area) */}
      <div className="android-send-bar fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-20 border-t border-border bg-card/95 px-3.5 py-2.5 backdrop-blur-md lg:hidden">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
          <div className="min-w-0 text-xs">
            <p className="truncate font-mono font-semibold text-foreground tabular-nums">
              {selectedImages.length} × {selectedGroups.length}
            </p>
            <p className="text-[11px] text-muted-foreground tabular-nums">
              {totalHits} penghantaran
            </p>
          </div>
          <Button
            onClick={handleStart}
            disabled={sending || totalHits === 0}
            className="min-h-[44px] shrink-0 px-4"
          >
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
          <SendPreviewBubble
            orderedImages={orderedImages}
            albumSize={albumSize}
            caption={caption}
            watermarkEnabled={watermarkEnabled}
            watermarkMode={watermarkMode}
            watermarkText={watermarkText}
            watermarkPosition={watermarkPosition}
            watermarkOpacity={watermarkOpacity}
          />
        </DialogContent>
      </Dialog>

      <SendProgressDialog
        open={progressOpen}
        sending={sending}
        cancelRequested={cancelRequested}
        activeJob={activeJob}
        progressPct={progressPct}
        rateLimit={rateLimit}
        logs={logs}
        logEndRef={logEndRef}
        onOpenChange={setProgressOpen}
        onCancel={() => {
          cancelRef.current = true;
          if (activeJob?.id) requestCancelSendJob(activeJob.id);
          setCancelRequested(true);
          toast.info(
            "Pembatalan diterima. Permintaan Telegram yang sudah bermula akan direkodkan jika berjaya; batch seterusnya dihentikan."
          );
        }}
        onClose={() => setProgressOpen(false)}
      />
    </div>
  );
}

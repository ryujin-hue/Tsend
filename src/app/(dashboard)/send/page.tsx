"use client";

import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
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
import { cn, formatFileSize } from "@/lib/utils";
import { toast } from "sonner";
import { getStoredBotToken } from "@/lib/client-token";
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

function sanitizeCaptionHtml(value: string): string {
  if (typeof DOMParser === "undefined") return value.replace(/[<>]/g, "");
  const parsed = new DOMParser().parseFromString(value, "text/html");
  const allowed = new Set(["B", "STRONG", "I", "EM", "U", "S", "CODE", "PRE", "A"]);
  const clean = (node: Node): string => {
    if (node.nodeType === Node.TEXT_NODE) return (node.textContent || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    if (!(node instanceof HTMLElement)) return "";
    const children = Array.from(node.childNodes).map(clean).join("");
    if (!allowed.has(node.tagName)) return children;
    if (node.tagName === "A") {
      const href = node.getAttribute("href") || "";
      if (!href.startsWith("https://") && !href.startsWith("http://")) return children;
      return `<a href="${href.replace(/&/g, "&amp;").replace(/"/g, "&quot;")}" rel="noopener noreferrer">${children}</a>`;
    }
    return `<${node.tagName.toLowerCase()}>${children}</${node.tagName.toLowerCase()}>`;
  };
  return Array.from(parsed.body.childNodes).map(clean).join("");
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
  const [logLogoFailed, setLogLogoFailed] = useState(false);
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
  const cancelRef = useRef(false);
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
    } catch { setTopicSelections({}); }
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

  const folderOptions = useMemo(() => Array.from(new Set(images.map((image) => image.folderPath).filter((path): path is string => Boolean(path)))).sort(), [images]);

  const filteredGroups = useMemo(() => {
    const q = deferredGrpSearch.trim().toLowerCase();
    return groups.filter(
      (g) => !q || g.title.toLowerCase().includes(q) || g.chatId.includes(q)
    );
  }, [groups, deferredGrpSearch]);

  const toggleImage = (id: string) => {
    setSelectedImages((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const toggleGroup = (id: string) => {
    setSelectedGroups((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const orderedImages = selectedImages
    .map((id) => imagesById.get(id))
    .filter((image): image is ImageItem => Boolean(image));
  const totalHits = selectedImages.length * selectedGroups.length;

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
    const token = getStoredBotToken();
    if (!token) {
      toast.error("Masukkan Telegram Bot Token anda di halaman Settings dahulu.");
      return;
    }
    if (!selectedImages.length || !selectedGroups.length) {
      toast.error("Pilih sekurang-kurangnya 1 media dan 1 group.");
      return;
    }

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
      topicByGroup: Object.fromEntries(pickedGroups.map((group) => [group.id, topicSelections[group.id] && topicSelections[group.id] !== "general" ? Number(topicSelections[group.id]) : null])),
    });

    cancelRef.current = false;
    setCancelRequested(false);
    setActiveJob(job);
    setLogs([]);
    setSending(true);
    setProgressOpen(true);

    // Coalesce fast job/progress snapshots so each frame renders once.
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
      setSending(false);
      setCancelRequested(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="relative overflow-hidden rounded-2xl border border-sky-100 bg-gradient-to-br from-sky-50 via-white to-indigo-50 px-5 py-5 sm:px-6 sm:py-6 shadow-sm">
        <div className="pointer-events-none absolute -right-10 -top-12 h-40 w-40 rounded-full bg-sky-200/30 blur-2xl" />
        <div className="relative flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-sky-200 bg-white/80 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-sky-700"><Send className="h-3 w-3" /> Telegram Publisher</div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950">
            Hantar ke Group
          </h1>
          <p className="text-sm text-slate-600 mt-1 max-w-xl">
            Pilih media, tentukan group sasaran dan pantau setiap batch penghantaran dalam satu tempat.
          </p>
          <div className="mt-3 flex flex-wrap gap-2 text-[11px] font-medium text-slate-600"><span className="rounded-full border border-white bg-white/80 px-2.5 py-1">{images.length} media tersedia</span><span className="rounded-full border border-white bg-white/80 px-2.5 py-1">{groups.length} group aktif</span><span className="rounded-full border border-white bg-white/80 px-2.5 py-1">Album sehingga 10 media</span></div>
          <Button type="button" variant="outline" className="mt-3 h-11 rounded-xl lg:hidden bg-white/90" onClick={() => setMobilePreviewOpen(true)}>Pratonton</Button>
        </div>
        <div className="relative grid grid-cols-2 gap-2 sm:min-w-52"><div className="rounded-xl border border-white bg-white/80 p-3 shadow-sm"><p className="text-[10px] font-medium text-slate-500">Dipilih</p><p className="mt-1 text-xl font-bold tabular-nums text-slate-900">{selectedImages.length}</p><p className="text-[10px] text-slate-500">media</p></div><div className="rounded-xl border border-white bg-white/80 p-3 shadow-sm"><p className="text-[10px] font-medium text-slate-500">Sasaran</p><p className="mt-1 text-xl font-bold tabular-nums text-slate-900">{selectedGroups.length}</p><p className="text-[10px] text-slate-500">group</p></div><div className="col-span-2 rounded-xl border border-sky-100 bg-sky-600 px-3 py-2.5 text-white shadow-sm"><div className="flex items-center justify-between"><span className="text-xs text-sky-100">Jumlah penghantaran</span><span className="text-lg font-bold tabular-nums">{totalHits}</span></div></div></div>
        </div>
      </div>

      {!hasToken && (
        <div className="surface-card p-4 border-amber-200 bg-amber-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 text-amber-900">
            <Bot className="h-5 w-5 text-amber-600 shrink-0" />
            <p className="text-sm font-medium">
              Bot token anda belum ditetapkan. Tambah token anda sendiri di Settings sebelum menghantar.
            </p>
          </div>
          <Button asChild size="sm" variant="outline" className="rounded-xl bg-white border-amber-300 text-amber-900 hover:bg-amber-100 shrink-0">
            <Link href="/settings">Buka Settings</Link>
          </Button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Images & Groups */}
        <div className="lg:col-span-8 space-y-5">
          {/* Select Images */}
          <section className="surface-card overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <ImageIcon className="h-4 w-4 text-sky-600" />
                <h2 className="text-sm font-semibold text-slate-900">
                  1. Pilih Media
                </h2>
                <Badge variant="outline" className="text-[11px] tabular-nums">
                  {selectedImages.length}/{images.length}
                </Badge>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Input ref={folderInputRef} type="file" multiple className="hidden" onChange={async (event) => {
                  const files = Array.from(event.target.files || []);
                  event.target.value = "";
                  if (!files.length) return;
                  const supported = files.filter((file) =>
                    file.type.startsWith("image/") || file.type === "video/mp4" || /\.mp4$/i.test(file.name)
                  );
                  if (!supported.length) { toast.error("Folder ini tiada gambar atau video MP4 yang disokong."); return; }
                  try {
                    await addImageFiles(supported);
                    const records = await getAllImageRecords();
                    revokeImageItems(imagesRef.current);
                    const mapped = records.map(toImageItem);
                    imagesRef.current = mapped;
                    setImages(mapped);
                    setSelectedFolder("all");
                    toast.success(supported.length + " imej daripada folder berjaya ditambah ke Gallery.");
                  } catch (error) {
                    toast.error(error instanceof Error ? error.message : "Gagal membaca folder.");
                  }
                }} />
                <Button size="sm" variant="outline" className="h-8 rounded-lg text-xs" onClick={() => folderInputRef.current?.click()} disabled={sending}>
                  <FolderOpen className="h-3.5 w-3.5 mr-1.5" /> Pilih Folder
                </Button>
                <div className="relative">
                  <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <Input
                    placeholder="Cari gambar..."
                    value={imgSearch}
                    onChange={(e) => setImgSearch(e.target.value)}
                    className="h-8 pl-8 w-36 sm:w-44 text-xs rounded-lg bg-slate-50"
                  />
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-8 text-xs rounded-lg text-sky-600"
                  onClick={() =>
                    setSelectedImages(
                      selectedImages.length === filteredImages.length
                        ? []
                        : filteredImages.map((i) => i.id)
                    )
                  }
                >
                  {selectedImages.length === filteredImages.length && filteredImages.length > 0
                    ? "Nyahpilih"
                    : "Pilih semua"}
                </Button>
              </div>
            </div>

            <div className="px-4 pt-3">
              <label className="block space-y-1">
                <span className="text-[11px] font-medium text-slate-500">Tapis mengikut folder</span>
                <Select value={selectedFolder} onValueChange={(nextFolder) => {
                  setSelectedFolder(nextFolder);
                  if (nextFolder !== "all") {
                    setSelectedImages(images.filter((image) => {
                      const folder = image.folderPath || "";
                      return folder === nextFolder || folder.startsWith(nextFolder + "/");
                    }).map((image) => image.id));
                  }
                }}>
                  <SelectTrigger className="w-full h-9 rounded-xl bg-white text-xs"><SelectValue placeholder="Pilih folder" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Semua folder</SelectItem>
                    {folderOptions.map((folder) => <SelectItem key={folder} value={folder}>{folder}</SelectItem>)}
                  </SelectContent>
                </Select>
              </label>
            </div>
            <div className="p-4">
              {loading ? (
                <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 xl:grid-cols-6 gap-2.5" aria-busy="true" aria-label="Memuatkan media">
                  {Array.from({ length: 12 }).map((_, index) => (
                    <div key={index} className="skeleton-shimmer aspect-square rounded-xl bg-muted" />
                  ))}
                </div>
              ) : filteredImages.length === 0 ? (
                <div className="py-10 text-center">
                  <p className="text-sm text-slate-500">Tiada gambar tersedia.</p>
                  <Button asChild size="sm" variant="outline" className="mt-3 rounded-xl">
                    <Link href="/upload">Muat Naik Gambar</Link>
                  </Button>
                </div>
              ) : (
                <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 xl:grid-cols-6 gap-2.5 max-h-72 overflow-y-auto scrollbar-thin pr-1">
                  {filteredImages.map((img) => {
                    const active = selectedImageSet.has(img.id);
                    const isVideo = img.mimeType.startsWith("video/") || /\.mp4$/i.test(img.fileName);
                    const showPoster = isVideo && Boolean(img.hasThumbnail);
                    return (
                      <button
                        key={img.id}
                        type="button"
                        onClick={() => toggleImage(img.id)}
                        className={cn(
                          "relative aspect-square rounded-xl overflow-hidden border-2 transition-[border-color,box-shadow,transform] text-left group animate-card-in active:scale-[0.97]",
                          active
                            ? "border-sky-500 ring-2 ring-sky-200"
                            : "border-transparent hover:border-slate-300"
                        )}
                      >
                        {showPoster ? (
                          <div className="relative h-full w-full bg-slate-950">
                            <img src={img.thumbnailUrl} alt={img.fileName} loading="lazy" decoding="async" className="h-full w-full object-cover" />
                            <span className="absolute inset-0 flex items-center justify-center pointer-events-none">
                              <span className="rounded-full bg-black/60 p-2 text-white"><Film className="h-5 w-5" /></span>
                            </span>
                          </div>
                        ) : isVideo ? (
                          <div className="relative h-full w-full bg-slate-950">
                            <video src={img.previewUrl} muted playsInline preload="metadata" className="h-full w-full object-cover" aria-label={`Pratonton ${img.fileName}`} />
                            <span className="absolute inset-0 flex items-center justify-center pointer-events-none">
                              <span className="rounded-full bg-black/60 p-2 text-white"><Film className="h-5 w-5" /></span>
                            </span>
                          </div>
                        ) : (
                          <img src={img.thumbnailUrl} alt={img.fileName} loading="lazy" decoding="async" className="w-full h-full object-cover" />
                        )}
                        <div
                          className={cn(
                            "absolute top-1.5 right-1.5 h-5 w-5 rounded-full flex items-center justify-center transition-all",
                            active
                              ? "bg-sky-600 text-white"
                              : "bg-white/85 text-transparent border border-slate-300"
                          )}
                        >
                          <Check className="h-3 w-3" />
                        </div>
                        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-1.5 py-1">
                          <p className="text-[10px] text-white truncate">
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

          {orderedImages.length > 0 && (
            <section className="surface-card p-4 space-y-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">Turutan Album</h2>
                <p className="text-xs text-slate-500">Gambar pertama menjadi kulit hadapan dan menerima kapsyen utama. Seret untuk menyusun atau gunakan anak panah.</p>
              </div>
              <div className="space-y-2">
                {orderedImages.map((image, index) => (
                  <div key={image.id} draggable onDragStart={() => setDraggedImageId(image.id)} onDragOver={(event) => event.preventDefault()} onDrop={() => {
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
                  }} className="animate-card-in flex items-center gap-2 rounded-lg border border-slate-200 bg-white p-2">
                    <Badge className="bg-sky-600 text-white">{index + 1}</Badge>
                    {image.mimeType.startsWith("video/") || /\.mp4$/i.test(image.fileName) ? (
                      image.hasThumbnail ? (
                        <div className="relative h-9 w-9 shrink-0 overflow-hidden rounded-md bg-slate-950">
                          <img src={image.thumbnailUrl} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />
                          <Film className="absolute inset-0 m-auto h-4 w-4 text-white drop-shadow" />
                        </div>
                      ) : (
                        <div className="relative h-9 w-9 shrink-0 overflow-hidden rounded-md bg-slate-950">
                          <video src={image.previewUrl} muted playsInline preload="metadata" className="h-full w-full object-cover" />
                          <Film className="absolute inset-0 m-auto h-4 w-4 text-white drop-shadow" />
                        </div>
                      )
                    ) : (
                      <img src={image.thumbnailUrl} alt="" loading="lazy" decoding="async" className="h-9 w-9 rounded-md object-cover" />
                    )}
                    <span className="min-w-0 flex-1 truncate text-xs font-medium text-slate-700">{image.fileName}</span>
                    <Button type="button" size="icon" variant="ghost" className="h-7 w-7" disabled={index === 0} onClick={() => moveSelectedImage(image.id, -1)} aria-label="Alih ke atas">↑</Button>
                    <Button type="button" size="icon" variant="ghost" className="h-7 w-7" disabled={index === orderedImages.length - 1} onClick={() => moveSelectedImage(image.id, 1)} aria-label="Alih ke bawah">↓</Button>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Select Groups */}
          <section className="surface-card overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Users className="h-4 w-4 text-emerald-600" />
                <h2 className="text-sm font-semibold text-slate-900">
                  2. Pilih Group Sasaran
                </h2>
                <Badge variant="outline" className="text-[11px] tabular-nums">
                  {selectedGroups.length}/{groups.length}
                </Badge>
              </div>
              <div className="flex items-center gap-2">
                <div className="relative">
                  <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <Input
                    placeholder="Cari group..."
                    value={grpSearch}
                    onChange={(e) => setGrpSearch(e.target.value)}
                    className="h-8 pl-8 w-36 sm:w-44 text-xs rounded-lg bg-slate-50"
                  />
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-8 text-xs rounded-lg text-sky-600"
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
                  <p className="text-sm text-slate-500">Tiada group aktif ditemui.</p>
                  <Button asChild size="sm" variant="outline" className="mt-3 rounded-xl">
                    <Link href="/groups">Urus Group</Link>
                  </Button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-64 overflow-y-auto scrollbar-thin pr-1">
                  {filteredGroups.map((g) => {
                    const active = selectedGroupSet.has(g.id);
                    return (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => toggleGroup(g.id)}
                        className={cn(
                          "animate-card-in flex items-center gap-3 p-3 rounded-xl border text-left transition-[border-color,background-color,transform] active:scale-[0.98]",
                          active
                            ? "border-sky-500 bg-sky-50/70"
                            : "border-slate-200/80 hover:bg-slate-50"
                        )}
                      >
                        <div
                          className={cn(
                            "h-5 w-5 rounded-md border flex items-center justify-center shrink-0",
                            active
                              ? "bg-sky-600 border-sky-600 text-white"
                              : "bg-white border-slate-300 text-transparent"
                          )}
                        >
                          <Check className="h-3 w-3" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-slate-900 truncate">
                            {g.title}
                          </p>
                          <p className="text-[11px] font-mono text-slate-500 truncate">
                            {g.chatId}
                          </p>
                        </div>
                        <Badge variant="outline" className="text-[10px] capitalize shrink-0">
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

        {/* Right: Send Configuration */}
        <aside className="lg:col-span-4 space-y-4 lg:sticky lg:top-20">
          <section className="surface-card p-5 space-y-5">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                3. Tetapan Penghantaran
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Sesuaikan mod album, topik dan kapsyen.
              </p>
            </div>

            {selectedGroups.length > 0 && (
              <div className="space-y-2">
                <div>
                  <p className="text-xs font-semibold text-slate-800">Topic Telegram</p>
                  <p className="text-[11px] text-slate-500">Pilih destinasi Topic bagi setiap group. Topic yang dicipta melalui ZIP Studio muncul di sini.</p>
                </div>
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {groups.filter((group) => selectedGroups.includes(group.id)).map((group) => (
                    <label key={group.id} className="block space-y-1 rounded-lg border border-slate-200 p-2.5">
                      <span className="text-[11px] font-medium text-slate-700 truncate block">{group.title}</span>
                      <Select value={topicSelections[group.id] || "general"} onValueChange={(value) => setTopicSelections((current) => ({ ...current, [group.id]: value }))}>
                        <SelectTrigger className="w-full h-9 rounded-xl bg-white text-xs"><SelectValue placeholder="Pilih Topic" /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="general">General (lalai)</SelectItem>
                          {(topicRegistry[group.id] || []).map((topic) => <SelectItem key={topic.messageThreadId} value={String(topic.messageThreadId)}>{topic.name}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </label>
                  ))}
                </div>
              </div>
            )}

            <div className="flex items-center justify-between p-3.5 rounded-xl bg-slate-50 border border-slate-200/70">
              <div className="flex items-center gap-2.5">
                <Layers className="h-4 w-4 text-sky-600" />
                <div>
                  <p className="text-sm font-medium text-slate-900">Mod Album</p>
                  <p className="text-[11px] text-slate-500">Gabung hingga 10 gambar</p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <span className={cn("text-[11px] font-semibold", sendAsAlbum ? "text-sky-700" : "text-slate-500")}>{sendAsAlbum ? "Aktif" : "Tidak aktif"}</span>
                <Switch checked={sendAsAlbum} onCheckedChange={setSendAsAlbum} aria-label="Mod Album" />
              </div>
            </div>

            {sendAsAlbum && (
              <div className="space-y-2">
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-slate-700">Saiz setiap album</span>
                  <span className="font-semibold text-sky-700 tabular-nums">{albumSize} gambar</span>
                </div>
                <Slider
                  min={2}
                  max={10}
                  step={1}
                  value={[albumSize]}
                  onValueChange={([v]) => setAlbumSize(v)}
                />
              </div>
            )}

            <div className="space-y-2">
              <label className="text-xs font-medium text-slate-700">Kapsyen (HTML Telegram)</label>
              <Textarea rows={4} placeholder="Contoh: <b>Promosi Hari Ini!</b>" value={caption} onChange={(event) => setCaption(event.target.value)} className="rounded-xl text-sm resize-none" />
              <div className="flex flex-wrap gap-1.5">
                {["{filename}", "{index}", "{date}"].map((variable) => (
                  <Button key={variable} type="button" size="sm" variant="outline" className="h-7 rounded-lg px-2 text-[11px]" onClick={() => setCaption((current) => current + variable)}>{variable}</Button>
                ))}
              </div>
              <div className="flex gap-2">
                <Input value={presetName} onChange={(event) => setPresetName(event.target.value)} placeholder="Nama templat" className="h-9 min-w-0 rounded-lg text-xs" />
                <Button type="button" size="sm" variant="outline" className="rounded-lg" onClick={saveCaptionPreset}>Simpan</Button>
              </div>
              {captionPresets.length > 0 && <div className="flex flex-wrap gap-1.5">{captionPresets.map((preset) => <span key={preset.id} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-[11px]"><button type="button" onClick={() => setCaption(preset.caption)}>{preset.name}</button><button type="button" aria-label={`Padam ${preset.name}`} onClick={() => persistPresets(captionPresets.filter((item) => item.id !== preset.id))} className="text-rose-600">×</button></span>)}</div>}
            </div>
            <section className="rounded-xl border border-slate-200 p-3 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div><p className="text-xs font-semibold text-slate-800">Tera Air (Watermark)</p><p className="text-[11px] text-slate-500">Diterapkan pada salinan semasa penghantaran sahaja.</p></div>
                <div className="flex shrink-0 items-center gap-2">
                  <span className={cn("text-[11px] font-semibold", watermarkEnabled ? "text-sky-700" : "text-slate-500")}>{watermarkEnabled ? "Aktif" : "Tidak aktif"}</span>
                  <Switch checked={watermarkEnabled} onCheckedChange={setWatermarkEnabled} aria-label="Tera Air (Watermark)" />
                </div>
              </div>
              {watermarkEnabled && <>
                <Select value={watermarkMode} onValueChange={(value) => setWatermarkMode(value as "text" | "logo")}>
                  <SelectTrigger className="h-9 rounded-lg text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="text">Teks</SelectItem><SelectItem value="logo">Logo Lut Sinar (/brand/tsend-logo-watermark.svg)</SelectItem></SelectContent>
                </Select>
                {watermarkMode === "text" && <Input value={watermarkText} onChange={(event) => setWatermarkText(event.target.value)} maxLength={80} placeholder="@username" className="h-9 rounded-lg text-xs" />}
                <Select value={watermarkPosition} onValueChange={(value) => setWatermarkPosition(value as WatermarkSettings["position"])}>
                  <SelectTrigger className="h-9 rounded-lg text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="bottom-right">Bawah Kanan</SelectItem><SelectItem value="bottom-left">Bawah Kiri</SelectItem><SelectItem value="center">Tengah</SelectItem></SelectContent>
                </Select>
                <div><div className="mb-1 flex justify-between text-[11px] text-slate-500"><span>Kelegapan</span><span>{Math.round(watermarkOpacity * 100)}%</span></div><Slider min={10} max={100} step={5} value={[Math.round(watermarkOpacity * 100)]} onValueChange={([value]) => setWatermarkOpacity(value / 100)} /></div>
              </>}
            </section>
            <section className="hidden lg:block rounded-xl border border-slate-200 bg-[#F4F6F9] p-3 space-y-2">
              <p className="text-[11px] font-semibold text-slate-600">Pratonton Telegram</p>
              <div className="ml-auto max-w-[92%] rounded-2xl rounded-br-md bg-[#D9FDD3] p-2.5 text-xs text-slate-800 shadow-sm">
                {orderedImages.length > 0 && <div className="grid grid-cols-2 gap-1 mb-2">{orderedImages.slice(0, albumSize).map((image) => {
                  const isVideo = image.mimeType.startsWith("video/") || /\.mp4$/i.test(image.fileName);
                  return isVideo ? (
                    <div key={image.id} className="relative aspect-square overflow-hidden rounded-lg bg-slate-950">
                      <video src={image.previewUrl} muted playsInline preload="metadata" className="h-full w-full object-cover" />
                      <Film className="absolute inset-0 m-auto h-6 w-6 text-white drop-shadow" />
                    </div>
                  ) : (
                    <img key={image.id} src={image.thumbnailUrl} alt="" loading="lazy" decoding="async" className="aspect-square w-full rounded-lg object-cover" />
                  );
                })}</div>}
                <div className="whitespace-pre-wrap break-words" dangerouslySetInnerHTML={{ __html: sanitizeCaptionHtml(caption || "Pratonton kapsyen akan muncul di sini.") }} />
                <p className="mt-1 text-right text-[9px] text-slate-500">✓✓</p>
              </div>
            </section>

            {/* Summary */}
            <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-3.5 space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">Gambar dipilih</span>
                <span className="font-semibold text-slate-900 tabular-nums">{selectedImages.length}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Group dipilih</span>
                <span className="font-semibold text-slate-900 tabular-nums">{selectedGroups.length}</span>
              </div>
              <div className="flex justify-between pt-1.5 border-t border-slate-200/70">
                <span className="font-medium text-slate-700">Jumlah hantaran</span>
                <span className="font-bold text-sky-700 tabular-nums">{totalHits}</span>
              </div>
            </div>

            <Button
              onClick={handleStart}
              disabled={sending || totalHits === 0}
              className="w-full h-11 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-semibold shadow-sm"
            >
              {sending ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Menghantar...
                </>
              ) : (
                <>
                  <Send className="h-4 w-4 mr-2" />
                  Hantar Sekarang
                </>
              )}
            </Button>
          </section>
        </aside>
      </div>

      <div className="lg:hidden fixed bottom-16 inset-x-0 z-20 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
          <div className="min-w-0 text-xs"><p className="font-semibold text-slate-900">{selectedImages.length} gambar × {selectedGroups.length} group</p><p className="text-slate-500">{totalHits} penghantaran</p></div>
          <Button onClick={handleStart} disabled={sending || totalHits === 0} className="h-10 shrink-0 rounded-xl bg-sky-600 text-white hover:bg-sky-700"><Send className="mr-2 h-4 w-4" />Hantar Sekarang</Button>
        </div>
      </div>

      <Dialog open={mobilePreviewOpen} onOpenChange={setMobilePreviewOpen}>
        <DialogContent className="max-h-[85dvh] overflow-y-auto rounded-2xl lg:hidden">
          <DialogHeader><DialogTitle>Pratonton Telegram</DialogTitle></DialogHeader>
          <div className="rounded-xl border border-slate-200 bg-[#F4F6F9] p-3">
            <div className="ml-auto max-w-[94%] rounded-2xl rounded-br-md bg-[#D9FDD3] p-2.5 text-xs text-slate-800">
              {orderedImages.length > 0 && <div className="mb-2 grid grid-cols-2 gap-1">{orderedImages.slice(0, albumSize).map((image) => {
                  const isVideo = image.mimeType.startsWith("video/") || /\.mp4$/i.test(image.fileName);
                  return isVideo ? (
                    <div key={image.id} className="relative aspect-square overflow-hidden rounded-lg bg-slate-950">
                      <video src={image.previewUrl} muted playsInline preload="metadata" className="h-full w-full object-cover" />
                      <Film className="absolute inset-0 m-auto h-6 w-6 text-white drop-shadow" />
                    </div>
                  ) : (
                    <img key={image.id} src={image.thumbnailUrl} alt="" loading="lazy" decoding="async" className="aspect-square w-full rounded-lg object-cover" />
                  );
                })}</div>}
              <div className="whitespace-pre-wrap break-words" dangerouslySetInnerHTML={{ __html: sanitizeCaptionHtml(caption || "Pratonton kapsyen akan muncul di sini.") }} />
              <p className="mt-1 text-right text-[9px] text-slate-500">✓✓</p>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Live Progress Modal */}
      <Dialog open={progressOpen} onOpenChange={(o) => !sending && setProgressOpen(o)}>
        <DialogContent className="max-w-lg rounded-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {sending ? (
                <Loader2 className="h-4 w-4 animate-spin text-sky-600" />
              ) : activeJob?.status === "completed" ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              ) : (
                <AlertCircle className="h-4 w-4 text-rose-600" />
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
                <div className="flex justify-between text-xs font-medium text-slate-600 mb-1.5 tabular-nums">
                  <span>
                    {activeJob.completedSends} berjaya · {activeJob.failedSends} gagal · {Math.max(0, activeJob.totalSends - activeJob.completedSends - activeJob.failedSends)} belum diproses
                  </span>
                  <span>{progressPct}%</span>
                </div>
                <Progress value={progressPct} className="h-2.5" />
              </div>

              {(activeJob.media?.length ?? 0) > 0 && (
                <div className="max-h-40 space-y-2 overflow-y-auto scrollbar-thin rounded-xl border border-slate-200 bg-slate-50/60 p-2.5">
                  <p className="text-[11px] font-semibold text-slate-600">
                    Media dalam batch ({activeJob.media.filter((item) => item.status === "success").length}/{activeJob.media.length} selesai)
                  </p>
                  {activeJob.media.map((item) => (
                    <div key={item.id} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="min-w-0 truncate font-medium text-slate-700">{item.originalName}</span>
                        <span className={cn(
                          "shrink-0 tabular-nums font-semibold",
                          item.status === "success" ? "text-emerald-600" : item.status === "failed" ? "text-rose-600" : "text-sky-600"
                        )}>
                          {item.status === "queued" ? "menunggu" : item.status} · {item.progress}%
                        </span>
                      </div>
                      <Progress value={item.progress} className="h-1.5" />
                    </div>
                  ))}
                </div>
              )}

              {sending && <div className={cn("rounded-xl border px-3 py-2 text-xs", cancelRequested ? "border-amber-200 bg-amber-50 text-amber-800" : "border-sky-100 bg-sky-50 text-sky-800")}>{cancelRequested ? "Pembatalan diminta. Sistem sedang menamatkan permintaan Telegram yang sudah bermula dan tidak akan memulakan batch baharu." : "Anda boleh membatalkan pada bila-bila masa. Permintaan yang sudah dihantar kepada Telegram mungkin masih selesai."}</div>}
              <div className="rounded-xl bg-slate-950 text-slate-200 p-3.5 h-56 overflow-y-auto scrollbar-thin font-mono text-[11px] space-y-1.5">
                <div className="mb-2 flex items-center justify-between border-b border-slate-800 pb-2">{logLogoFailed ? <Send className="h-5 w-5 text-sky-400" /> : <img src="/brand/tsend-logo-dark.svg" alt="Tsend" loading="lazy" decoding="async" className="h-6 w-auto object-contain" onError={() => setLogLogoFailed(true)} />}<span className="text-[10px] text-slate-500">LOG PENGHANTARAN</span></div>
                {logs.length === 0 ? (
                  <p className="text-slate-500">Menunggu respons daripada Telegram...</p>
                ) : (
                  logs.map((line, i) => (
                    <div key={i} className="flex items-start gap-2">
                      <span className="text-slate-500 shrink-0">{line.time}</span>
                      {line.status === "sent" ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0 mt-0.5" />
                      ) : line.status === "failed" ? (
                        <XCircle className="h-3.5 w-3.5 text-rose-400 shrink-0 mt-0.5" />
                      ) : (
                        <Clock className="h-3.5 w-3.5 text-sky-400 shrink-0 mt-0.5" />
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
                    className="rounded-xl text-rose-600 border-rose-200 hover:bg-rose-50 disabled:opacity-60"
                  >
                    {cancelRequested ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <Ban className="h-4 w-4 mr-1.5" />}
                    {cancelRequested ? "Sedang membatalkan..." : "Batal Penghantaran"}
                  </Button>
                ) : (
                  <>
                    <Button asChild variant="outline" className="rounded-xl">
                      <Link href="/history">Lihat Sejarah</Link>
                    </Button>
                    <Button
                      onClick={() => setProgressOpen(false)}
                      className="rounded-xl bg-sky-600 hover:bg-sky-700 text-white"
                    >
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

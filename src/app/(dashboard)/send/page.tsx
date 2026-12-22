"use client";

import { useEffect, useMemo, useRef, useState } from "react";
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
} from "@/lib/local-store";
import { executeSendJob } from "@/lib/telegram-client";

interface LogEntry {
  msg: string;
  status: "sent" | "failed" | "info";
  time: string;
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
  const [delayMs, setDelayMs] = useState(1200);
  const [caption, setCaption] = useState("");

  // Execution state
  const [sending, setSending] = useState(false);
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
    setDelayMs(prefs.delayMs);
    setHasToken(Boolean(getStoredBotToken()));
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

  const filteredImages = useMemo(() => {
    const q = imgSearch.trim().toLowerCase();
    return images.filter((i) => {
      const matchesSearch = !q || i.fileName.toLowerCase().includes(q);
      const folder = i.folderPath || "";
      const matchesFolder = selectedFolder === "all" || folder === selectedFolder || folder.startsWith(selectedFolder + "/");
      return matchesSearch && matchesFolder;
    });
  }, [images, imgSearch, selectedFolder]);

  const folderOptions = useMemo(() => Array.from(new Set(images.map((image) => image.folderPath).filter((path): path is string => Boolean(path)))).sort(), [images]);

  const filteredGroups = useMemo(() => {
    const q = grpSearch.trim().toLowerCase();
    return groups.filter(
      (g) => !q || g.title.toLowerCase().includes(q) || g.chatId.includes(q)
    );
  }, [groups, grpSearch]);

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

  const totalHits = selectedImages.length * selectedGroups.length;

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
      toast.error("Pilih sekurang-kurangnya 1 gambar dan 1 group.");
      return;
    }

    const pickedImages = images
      .filter((i) => selectedImages.includes(i.id))
      .map((i) => ({ id: i.id, fileName: i.fileName }));
    const pickedGroups = groups.filter((g) => selectedGroups.includes(g.id));

    const job = createJob({
      images: pickedImages,
      groups: pickedGroups,
      sendAsAlbum,
      albumSize,
      delayMs,
      caption: caption.trim() || null,
      topicByGroup: Object.fromEntries(pickedGroups.map((group) => [group.id, topicSelections[group.id] && topicSelections[group.id] !== "general" ? Number(topicSelections[group.id]) : null])),
    });

    cancelRef.current = false;
    setActiveJob(job);
    setLogs([]);
    setSending(true);
    setProgressOpen(true);

    try {
      const done = await executeSendJob(job, token, {
        shouldCancel: () => cancelRef.current,
        onUpdate: (updated, logLine) => {
          setActiveJob(updated);
          if (logLine) setLogs((prev) => [...prev, logLine]);
        },
      });
      if (done.status === "completed") {
        toast.success(`Selesai: ${done.completedSends} berjaya dihantar.`);
      } else if (done.status === "cancelled") {
        toast.info("Penghantaran dibatalkan.");
      } else {
        toast.error("Semua penghantaran gagal. Semak log untuk butiran.");
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Hantar ke Group
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Pilih gambar dan group sasaran, kemudian hantar terus menggunakan bot token anda sendiri.
          </p>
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
                  1. Pilih Gambar
                </h2>
                <Badge variant="outline" className="text-[11px] tabular-nums">
                  {selectedImages.length}/{images.length}
                </Badge>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input ref={folderInputRef} type="file" multiple className="hidden" onChange={async (event) => {
                  const files = Array.from(event.target.files || []);
                  event.target.value = "";
                  if (!files.length) return;
                  const supported = files.filter((file) => file.type.startsWith("image/"));
                  if (!supported.length) { toast.error("Folder ini tiada imej yang disokong."); return; }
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
                <div className="py-10 flex items-center justify-center text-slate-400 text-sm">
                  <Loader2 className="h-4 w-4 animate-spin mr-2" /> Memuatkan...
                </div>
              ) : filteredImages.length === 0 ? (
                <div className="py-10 text-center">
                  <p className="text-sm text-slate-500">Tiada gambar tersedia.</p>
                  <Button asChild size="sm" variant="outline" className="mt-3 rounded-xl">
                    <Link href="/upload">Muat Naik Gambar</Link>
                  </Button>
                </div>
              ) : (
                <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2.5 max-h-72 overflow-y-auto scrollbar-thin pr-1">
                  {filteredImages.map((img) => {
                    const active = selectedImages.includes(img.id);
                    return (
                      <button
                        key={img.id}
                        type="button"
                        onClick={() => toggleImage(img.id)}
                        className={cn(
                          "relative aspect-square rounded-xl overflow-hidden border-2 transition-all text-left group",
                          active
                            ? "border-sky-500 ring-2 ring-sky-200"
                            : "border-transparent hover:border-slate-300"
                        )}
                      >
                        <img
                          src={img.thumbnailUrl}
                          alt={img.fileName}
                          className="w-full h-full object-cover"
                        />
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
                    const active = selectedGroups.includes(g.id);
                    return (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => toggleGroup(g.id)}
                        className={cn(
                          "flex items-center gap-3 p-3 rounded-xl border text-left transition-all",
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
        <aside className="lg:col-span-4 space-y-4 lg:sticky lg:top-24">
          <section className="surface-card p-5 space-y-5">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                3. Tetapan Penghantaran
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Sesuaikan mod album, jeda masa dan kapsyen.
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
              <Switch checked={sendAsAlbum} onCheckedChange={setSendAsAlbum} />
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
              <div className="flex justify-between text-xs">
                <span className="font-medium text-slate-700 flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5 text-slate-400" /> Jeda antara hantaran
                </span>
                <span className="font-semibold text-sky-700 tabular-nums">{delayMs}ms</span>
              </div>
              <Slider
                min={500}
                max={5000}
                step={100}
                value={[delayMs]}
                onValueChange={([v]) => setDelayMs(v)}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700">
                Kapsyen (pilihan · menyokong HTML)
              </label>
              <Textarea
                rows={4}
                placeholder="Contoh: <b>Promosi Hari Ini!</b>"
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                className="rounded-xl text-sm resize-none"
              />
            </div>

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
                    {activeJob.completedSends} berjaya · {activeJob.failedSends} gagal
                  </span>
                  <span>{progressPct}%</span>
                </div>
                <Progress value={progressPct} className="h-2.5" />
              </div>

              <div className="rounded-xl bg-slate-950 text-slate-200 p-3.5 h-56 overflow-y-auto scrollbar-thin font-mono text-[11px] space-y-1.5">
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
                      toast.info("Membatalkan selepas hantaran semasa...");
                    }}
                    className="rounded-xl text-rose-600 border-rose-200 hover:bg-rose-50"
                  >
                    <Ban className="h-4 w-4 mr-1.5" />
                    Batal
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

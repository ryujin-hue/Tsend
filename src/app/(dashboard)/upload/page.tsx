"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import {
  Upload,
  X,
  CheckCircle2,
  Loader2,
  AlertCircle,
  ArrowRight,
  ImagePlus,
  FolderOpen,
  Trash2,
  RefreshCw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Switch } from "@/components/ui/switch";
import { cn, formatFileSize } from "@/lib/utils";
import { toast } from "sonner";
import { ALLOWED_ACCEPT, ALLOWED_TYPES, MAX_BATCH_FILES, MAX_FILE_SIZE, MAX_SESSION_BYTES, MAX_VIDEO_SIZE } from "@/lib/config";
import { addImageFiles, type MediaQueueUpdate } from "@/lib/local-store";
import { detectFileMedia } from "@/lib/media-client";
import { createRafBatcher } from "@/lib/perf";

interface QueuedFile {
  id: string;
  file: File;
  preview: string;
  status: "checking" | "pending" | "saving" | "completed" | "error";
  progress: number;
  error?: string;
}

export default function UploadPage() {
  const [files, setFiles] = useState<QueuedFile[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [optimizeLarge, setOptimizeLarge] = useState(true);
  const inputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);
  const filesRef = useRef<QueuedFile[]>([]);

  useEffect(() => {
    filesRef.current = files;
  }, [files]);

  useEffect(() => {
    return () => {
      for (const queued of filesRef.current) URL.revokeObjectURL(queued.preview);
    };
  }, []);

  const enqueueFiles = (incoming: File[]) => {
    const created: QueuedFile[] = [];
    const checks: Array<{ id: string; file: File }> = [];
    const existing = filesRef.current;
    let totalBytes = existing.reduce((sum, item) => sum + item.file.size, 0);

    for (const incomingFile of incoming) {
      const extension = incomingFile.name.split(".").pop()?.toLowerCase() ?? "";
      const inferredType =
        incomingFile.type ||
        (extension === "mp4" ? "video/mp4" :
          extension === "mov" ? "video/quicktime" :
          extension === "webm" ? "video/webm" :
          extension === "jpg" || extension === "jpeg" ? "image/jpeg" :
          extension === "png" ? "image/png" :
          extension === "gif" ? "image/gif" :
          extension === "webp" ? "image/webp" : "");
      const isVideo = inferredType.startsWith("video/");
      const file = incomingFile.type === inferredType
        ? incomingFile
        : new File([incomingFile], incomingFile.name, { type: inferredType, lastModified: incomingFile.lastModified });
      const id = `${file.name}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const preview = URL.createObjectURL(file);

      if (!ALLOWED_TYPES.includes(inferredType)) {
        URL.revokeObjectURL(preview);
        toast.error(`Format tidak disokong: ${incomingFile.name}`);
        continue;
      }
      if (isVideo && file.size > MAX_VIDEO_SIZE) {
        URL.revokeObjectURL(preview);
        toast.error(`Video melebihi had 50MB: ${file.name}`);
        continue;
      }
      if (!isVideo && file.size > MAX_FILE_SIZE && !optimizeLarge) {
        URL.revokeObjectURL(preview);
        toast.error(`Saiz gambar melebihi 10MB: ${file.name}`);
        continue;
      }
      if (existing.length + created.length >= MAX_BATCH_FILES) {
        URL.revokeObjectURL(preview);
        toast.error(`Had ${MAX_BATCH_FILES} fail setiap sesi dicapai.`);
        break;
      }
      if (totalBytes + file.size > MAX_SESSION_BYTES) {
        URL.revokeObjectURL(preview);
        toast.error(`Jumlah saiz sesi melebihi had. Fail ditolak: ${file.name}`);
        continue;
      }

      // Show the local preview immediately (0 ms) and verify magic bytes async.
      totalBytes += file.size;
      created.push({ id, file, preview, status: "checking", progress: 0 });
      checks.push({ id, file });
    }
    if (!created.length) return;
    filesRef.current = [...existing, ...created];
    setFiles((prev) => [...prev, ...created]);

    // First defense layer: verify magic bytes after the preview is on screen.
    void Promise.all(
      checks.map(async (entry) => ({ ...entry, ok: Boolean(await detectFileMedia(entry.file)) }))
    ).then((results) => {
      const invalid = results.filter((entry) => !entry.ok);
      const invalidIds = new Set(invalid.map((entry) => entry.id));
      setFiles((prev) =>
        prev.map((item) => {
          if (invalidIds.has(item.id)) {
            return {
              ...item,
              status: "error",
              progress: 0,
              error: "Kandungan fail tidak sepadan dengan jenis media (magic bytes tidak sah).",
            };
          }
          if (item.status === "checking") return { ...item, status: "pending" };
          return item;
        })
      );
      for (const entry of invalid) {
        toast.error(`Fail tidak sah disekat: ${entry.file.name}`);
      }
    });
  };

  const removeFile = (id: string) => {
    setFiles((prev) => {
      const target = prev.find((f) => f.id === id);
      if (target) URL.revokeObjectURL(target.preview);
      return prev.filter((f) => f.id !== id);
    });
  };

  const clearQueue = () => {
    for (const f of files) URL.revokeObjectURL(f.preview);
    setFiles([]);
    setProgress(0);
  };

  const handleSaveAll = async () => {
    const pending = files.filter((f) => f.status === "pending");
    if (!pending.length) return;
    const pendingIds = new Set(pending.map((p) => p.id));
    const outcomes = new Map<string, { status: "success" | "failed"; error?: string }>();

    setUploading(true);
    setProgress(0);
    setFiles((prev) =>
      prev.map((f) => (pendingIds.has(f.id) ? { ...f, status: "saving", progress: 0, error: undefined } : f))
    );

    // Coalesce fast progress ticks into one render per animation frame.
    let pendingItemUpdates = new Map<string, MediaQueueUpdate>();
    const itemFlusher = createRafBatcher<void>(() => {
      if (!pendingItemUpdates.size) return;
      const batch = pendingItemUpdates;
      pendingItemUpdates = new Map();
      setFiles((prev) =>
        prev.map((f) => {
          const update = batch.get(f.id);
          if (!update) return f;
          if (update.status === "uploading") return { ...f, status: "saving", progress: update.progress };
          if (update.status === "success") return { ...f, status: "completed", progress: 100, error: undefined };
          if (update.status === "failed") return { ...f, status: "error", progress: 100, error: update.error };
          return f;
        })
      );
    });
    const progressFlusher = createRafBatcher<number>((value) => setProgress(value));

    try {
      await addImageFiles(
        pending.map((p) => p.file),
        (done, total) => {
          progressFlusher.push(Math.round((done / total) * 100));
        },
        optimizeLarge,
        (index, update) => {
          const queueId = pending[index]?.id;
          if (!queueId) return;
          if (update.status === "success") outcomes.set(queueId, { status: "success" });
          if (update.status === "failed") outcomes.set(queueId, { status: "failed", error: update.error });
          pendingItemUpdates.set(queueId, update);
          itemFlusher.push();
        }
      );
      itemFlusher.flush();
      progressFlusher.flush();

      const savedCount = Array.from(outcomes.values()).filter((o) => o.status === "success").length;
      const failedCount = Array.from(outcomes.values()).filter((o) => o.status === "failed").length;
      if (failedCount === 0 && savedCount > 0) {
        toast.success(`${savedCount} fail media berjaya disimpan dalam pelayar anda!`);
      } else if (savedCount > 0) {
        toast.warning(`${savedCount} fail berjaya disimpan, ${failedCount} gagal. Semak senarai di bawah.`);
      } else {
        toast.error("Tiada fail disimpan. Semak ralat pada senarai.");
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Gagal menyimpan gambar";
      setFiles((prev) =>
        prev.map((f) =>
          pendingIds.has(f.id) ? { ...f, status: "error", error: msg } : f
        )
      );
      toast.error(msg);
    } finally {
      itemFlusher.flush();
      progressFlusher.flush();
      setUploading(false);
    }
  };

  const pendingCount = files.filter((f) => f.status === "pending").length;
  const checkingCount = files.filter((f) => f.status === "checking").length;
  const completedCount = files.filter((f) => f.status === "completed").length;
  const errorCount = files.filter((f) => f.status === "error").length;

  const retryFailed = () => {
    setFiles((prev) => prev.map((file) =>
      file.status === "error" ? { ...file, status: "pending", progress: 0, error: undefined } : file
    ));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Muat Naik Media
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Gambar disimpan terus dalam IndexedDB pelayar anda — pantas, percuma dan peribadi.
          </p>
        </div>
        {completedCount > 0 && (
          <div className="flex items-center gap-2">
            <Button asChild variant="outline" className="rounded-xl bg-white">
              <Link href="/gallery">Lihat Gallery</Link>
            </Button>
            <Button asChild className="rounded-xl bg-sky-600 hover:bg-sky-700 text-white">
              <Link href="/send">
                Hantar Sekarang
                <ArrowRight className="h-4 w-4 ml-1.5" />
              </Link>
            </Button>
          </div>
        )}
      </div>

      {/* Dropzone */}
      <div
        role="button"
        tabIndex={0}
        aria-label="Seret dan lepas fail di sini, atau tekan Enter untuk memilih fail media"
        onKeyDown={(e) => {
          if (e.target !== e.currentTarget) return;
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          enqueueFiles(Array.from(e.dataTransfer.files));
        }}
        onClick={(e) => {
          if (e.target !== e.currentTarget && (e.target as HTMLElement).closest("button, input")) return;
          inputRef.current?.click();
        }}
        className={cn(
          "surface-card border-2 border-dashed p-10 sm:p-14 text-center cursor-pointer transition-all outline-none focus-visible:ring-2 focus-visible:ring-sky-500/50",
          isDragging
            ? "border-sky-500 bg-sky-50/70"
            : "border-slate-300 hover:border-sky-400 hover:bg-white"
        )}
      >
        <input
          ref={folderInputRef}
          type="file"
          multiple
          accept={ALLOWED_ACCEPT}
          className="hidden"
          {...({ webkitdirectory: "", directory: "" } as React.InputHTMLAttributes<HTMLInputElement>)}
          onChange={(e) => {
            if (e.target.files) enqueueFiles(Array.from(e.target.files));
            e.target.value = "";
          }}
        />
        <input
          ref={inputRef}
          type="file"
          multiple
          accept={ALLOWED_ACCEPT}
          className="hidden"
          onChange={(e) => {
            if (e.target.files) enqueueFiles(Array.from(e.target.files));
            e.target.value = "";
          }}
        />
        <div className="h-14 w-14 rounded-2xl bg-sky-50 text-sky-600 flex items-center justify-center mx-auto mb-4">
          <ImagePlus className="h-7 w-7" />
        </div>
        <h2 className="text-base font-semibold text-slate-900">
          Seret & lepas gambar atau video di sini, atau klik untuk memilih
        </h2>
        <p className="text-xs text-slate-500 mt-1.5">
          Menyokong JPEG, PNG, GIF, WEBP, MP4, MOV & WEBM (gambar sehingga 10MB, video sehingga 50MB). Pilih banyak fail atau satu folder; struktur subfolder dikekalkan.
        </p>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2" onClick={(event) => event.stopPropagation()}>
          <Button type="button" variant="outline" size="sm" className="rounded-xl bg-white" onClick={() => folderInputRef.current?.click()}>
            <FolderOpen className="mr-1.5 h-4 w-4" /> Pilih Folder
          </Button>
          <span className="text-xs text-slate-500">Fail akan diasingkan automatik mengikut jenis media.</span>
        </div>
      </div>

      <section className="surface-card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-slate-900">Optimumkan gambar besar (&gt; 10MB)</p>
          <p className="mt-1 text-xs text-slate-500">Pemampatan automatik untuk JPEG, PNG dan WebP. GIF dan video dikekalkan tanpa perubahan.</p>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          <span className={cn("text-xs font-semibold", optimizeLarge ? "text-sky-700" : "text-slate-500")}>{optimizeLarge ? "Aktif" : "Tidak aktif"}</span>
          <Switch checked={optimizeLarge} onCheckedChange={setOptimizeLarge} aria-label="Optimumkan gambar besar secara automatik" />
        </div>
      </section>

      {/* Queue */}
      {files.length > 0 && (
        <section className="surface-card overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Baris Gilir ({files.length} fail)
              </h2>
              <p className="text-xs text-slate-500">
                {pendingCount} menunggu{checkingCount > 0 ? ` · ${checkingCount} menyemak` : ""} · {completedCount} disimpan
              </p>
            </div>
            <div className="flex items-center gap-2">
              {errorCount > 0 && (
                <Button type="button" variant="outline" size="sm" onClick={retryFailed} disabled={uploading} className="rounded-xl border-amber-200 text-amber-700 hover:bg-amber-50">
                  <RefreshCw className="mr-1.5 h-3.5 w-3.5" /> Cuba semula ({errorCount})
                </Button>
              )}
              <Button
                variant="outline"
                size="sm"
                onClick={clearQueue}
                disabled={uploading}
                className="rounded-xl"
              >
                <Trash2 className="h-3.5 w-3.5 mr-1.5" />
                Kosongkan
              </Button>
              <Button
                size="sm"
                onClick={handleSaveAll}
                disabled={uploading || pendingCount === 0}
                className="rounded-xl bg-sky-600 hover:bg-sky-700 text-white"
              >
                {uploading ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                    Menyimpan...
                  </>
                ) : (
                  <>
                    <Upload className="h-3.5 w-3.5 mr-1.5" />
                    Simpan ({pendingCount})
                  </>
                )}
              </Button>
            </div>
          </div>

          {uploading && (
            <div className="px-5 py-3 bg-sky-50/50 border-b border-sky-100">
              <div className="flex justify-between text-xs text-sky-800 mb-1.5 font-medium">
                <span>Memproses thumbnail & menyimpan...</span>
                <span className="tabular-nums">{progress}%</span>
              </div>
              <Progress value={progress} className="h-2" />
            </div>
          )}

          <div className="p-5 space-y-5">
            {([
              { key: "images", title: "Pictures / Images", icon: "image", items: files.filter((item) => !item.file.type.startsWith("video/") && !/\\.mp4$/i.test(item.file.name)) },
              { key: "videos", title: "Videos", icon: "video", items: files.filter((item) => item.file.type.startsWith("video/") || /\\.mp4$/i.test(item.file.name)) },
            ]).map((group) => group.items.length > 0 && (
              <section key={group.key} className="space-y-2">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-600">{group.title}</h3>
                  <span className="text-[11px] rounded-full bg-slate-100 px-2 py-0.5 text-slate-500">{group.items.length} fail</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {group.items.map((item) => (
                    <div key={item.id} className="animate-card-in flex items-center gap-3 p-3 rounded-xl border border-slate-200/80 bg-slate-50/40">
                      {group.key === "videos" ? (
                        <video src={item.preview} muted playsInline preload="metadata" className="h-14 w-14 rounded-lg object-cover bg-slate-200 shrink-0" />
                      ) : (
                        <img src={item.preview} alt={item.file.name} loading="lazy" decoding="async" className="h-14 w-14 rounded-lg object-cover bg-slate-200 shrink-0" />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-slate-900 truncate">{item.file.name}</p>
                        <p className="text-[11px] text-slate-500 tabular-nums mt-0.5">{formatFileSize(item.file.size)}</p>
                        <div className="mt-1">
                          {item.status === "completed" && <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600"><CheckCircle2 className="h-3 w-3" /> Disimpan</span>}
                          {item.status === "saving" && <span className="inline-flex items-center gap-1 text-[11px] font-medium text-sky-600"><Loader2 className="h-3 w-3 animate-spin" /> Menyimpan... {item.progress}%</span>}
                          {item.status === "error" && <span className="inline-flex items-center gap-1 text-[11px] font-medium text-rose-600"><AlertCircle className="h-3 w-3" /> Gagal</span>}
                          {item.status === "pending" && <span className="text-[11px] text-slate-400">Menunggu</span>}
                          {item.status === "checking" && <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500"><Loader2 className="h-3 w-3 animate-spin" /> Menyemak...</span>}
                        </div>
                        {item.status === "saving" && <Progress value={item.progress} className="mt-1.5 h-1.5" />}
                        {item.status === "error" && item.error && <p className="mt-1 break-words text-[10px] leading-snug text-rose-600">{item.error}</p>}
                      </div>
                      {item.status !== "saving" && (
                        <button onClick={() => removeFile(item.id)} className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-[color,background-color,transform] active:scale-90" aria-label={`Remove ${item.file.name}`}>
                          <X className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

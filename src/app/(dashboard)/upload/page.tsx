"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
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
import { STUDIO_EASE } from "@/components/motion-primitives";
import { cn, formatFileSize, isVideoMedia } from "@/lib/utils";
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
    let skippedLimitCount = 0;
    let skippedSizeCount = 0;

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
        skippedLimitCount += 1;
        continue;
      }
      if (totalBytes + file.size > MAX_SESSION_BYTES) {
        URL.revokeObjectURL(preview);
        skippedSizeCount += 1;
        continue;
      }

      totalBytes += file.size;
      created.push({ id, file, preview, status: "checking", progress: 0 });
      checks.push({ id, file });
    }
    if (skippedLimitCount > 0) {
      toast.error(`Had ${MAX_BATCH_FILES} fail setiap sesi dicapai (${skippedLimitCount} fail dilangkau).`);
    }
    if (skippedSizeCount > 0) {
      toast.error(`Had jumlah saiz sesi 200MB dicapai (${skippedSizeCount} fail dilangkau).`);
    }
    if (!created.length) return;
    filesRef.current = [...existing, ...created];
    setFiles((prev) => [...prev, ...created]);

    void Promise.all(
      checks.map(async (entry) => ({ ...entry, ok: Boolean(await detectFileMedia(entry.file)) }))
    ).then((results) => {
      const invalid = results.filter((entry) => !entry.ok);
      const checkedIds = new Set(checks.map((entry) => entry.id));
      const invalidIds = new Set(invalid.map((entry) => entry.id));
      setFiles((prev) =>
        prev.map((item) => {
          if (!checkedIds.has(item.id)) return item;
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
    const next = filesRef.current.filter((f) => f.id !== id);
    const target = filesRef.current.find((f) => f.id === id);
    if (target) URL.revokeObjectURL(target.preview);
    filesRef.current = next;
    setFiles(next);
  };

  const clearQueue = () => {
    for (const f of filesRef.current) URL.revokeObjectURL(f.preview);
    filesRef.current = [];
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
  const queuedBytes = files.reduce((sum, item) => sum + item.file.size, 0);
  const countPct = Math.min(100, Math.round((files.length / MAX_BATCH_FILES) * 100));
  const bytesPct = Math.min(100, Math.round((queuedBytes / MAX_SESSION_BYTES) * 100));

  const retryFailed = () => {
    setFiles((prev) => prev.map((file) =>
      file.status === "error" ? { ...file, status: "pending", progress: 0, error: undefined } : file
    ));
  };

  return (
    <div className="space-y-5">
      {/* Studio Header */}
      <header className="flex flex-col justify-between gap-4 border-b border-border pb-5 sm:flex-row sm:items-end">
        <div>
          <span className="studio-eyebrow">01 · Import Media</span>
          <h1 className="mt-1.5">Muat Naik Media</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Fail disimpan terus dalam IndexedDB pelayar anda — pantas, percuma dan peribadi.
          </p>
        </div>
        {completedCount > 0 && (
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <Button asChild variant="outline" className="min-h-[44px] sm:min-h-[40px]">
              <Link href="/gallery">Lihat Gallery</Link>
            </Button>
            <Button asChild className="min-h-[44px] sm:min-h-[40px]">
              <Link href="/send">
                Hantar Sekarang
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </div>
        )}
      </header>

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
          "group relative cursor-pointer rounded-xl border-2 border-dashed px-6 py-10 text-center outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-ring sm:px-10 sm:py-14",
          isDragging
            ? "border-primary bg-primary/[0.06]"
            : "border-border bg-card hover:border-primary/60 hover:bg-muted/30"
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
        <div
          className={cn(
            "mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl border transition-colors",
            isDragging
              ? "border-primary/40 bg-primary/15 text-primary"
              : "border-border bg-muted/60 text-muted-foreground group-hover:border-primary/30 group-hover:text-primary"
          )}
        >
          <ImagePlus className="h-6 w-6" />
        </div>
        <h2 className="text-[15px] font-semibold text-foreground">
          Seret &amp; lepas gambar atau video di sini, atau klik untuk memilih
        </h2>
        <p className="mx-auto mt-1.5 max-w-lg text-xs text-muted-foreground">
          Menyokong JPEG, PNG, GIF, WEBP, MP4, MOV &amp; WEBM. Struktur subfolder dikekalkan secara automatik.
        </p>

        <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5 font-mono text-[10.5px] text-muted-foreground">
          <span className="rounded border border-border bg-muted/50 px-2 py-0.5">Maks {MAX_BATCH_FILES} fail / sesi</span>
          <span className="rounded border border-border bg-muted/50 px-2 py-0.5">Jumlah ≤ 200MB</span>
          <span className="rounded border border-border bg-muted/50 px-2 py-0.5">Gambar ≤ 10MB</span>
          <span className="rounded border border-border bg-muted/50 px-2 py-0.5">Video ≤ 50MB</span>
          <span className="rounded border border-border bg-muted/50 px-2 py-0.5">Magic-byte check</span>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-2" onClick={(event) => event.stopPropagation()}>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="min-h-[44px] sm:min-h-[38px]"
            onClick={() => folderInputRef.current?.click()}
          >
            <FolderOpen className="h-4 w-4" /> Pilih Folder
          </Button>
        </div>
      </div>

      {/* Optimization Setting Bar */}
      <section className="surface-card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="text-sm font-medium text-foreground">Optimumkan gambar besar (&gt; 10MB)</p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Pemampatan automatik untuk JPEG, PNG dan WebP. GIF dan video dikekalkan tanpa perubahan.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          <span className={cn("font-mono text-xs font-medium", optimizeLarge ? "text-primary" : "text-muted-foreground")}>
            {optimizeLarge ? "Aktif" : "Tidak aktif"}
          </span>
          <Switch
            checked={optimizeLarge}
            onCheckedChange={setOptimizeLarge}
            aria-label="Optimumkan gambar besar secara automatik"
          />
        </div>
      </section>

      {/* Queue */}
      {files.length > 0 && (
        <section className="surface-card overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3.5 sm:px-5">
            <div>
              <h2 className="text-sm font-semibold text-foreground">
                Baris Gilir ({files.length} fail)
              </h2>
              <p className="font-mono text-[11px] text-muted-foreground tabular-nums">
                {pendingCount} menunggu{checkingCount > 0 ? ` · ${checkingCount} menyemak` : ""} · {completedCount} disimpan
                {errorCount > 0 ? ` · ${errorCount} ralat` : ""}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {errorCount > 0 && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={retryFailed}
                  disabled={uploading}
                  className="min-h-[40px] border-amber-500/35 text-amber-700 hover:bg-amber-500/10 dark:text-amber-300"
                >
                  <RefreshCw className="h-3.5 w-3.5" /> Cuba semula ({errorCount})
                </Button>
              )}
              <Button
                variant="outline"
                size="sm"
                onClick={clearQueue}
                disabled={uploading}
                className="min-h-[40px]"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Kosongkan
              </Button>
              <Button
                size="sm"
                onClick={handleSaveAll}
                disabled={uploading || pendingCount === 0}
                className="min-h-[40px]"
              >
                {uploading ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Menyimpan...
                  </>
                ) : (
                  <>
                    <Upload className="h-3.5 w-3.5" />
                    Simpan ({pendingCount})
                  </>
                )}
              </Button>
            </div>
          </div>

          {uploading ? (
            <div className="border-b border-border bg-accent/40 px-4 py-3 sm:px-5">
              <div className="mb-1.5 flex justify-between text-xs font-medium text-foreground">
                <span>Memproses thumbnail &amp; menyimpan...</span>
                <span className="font-mono tabular-nums text-primary">{progress}%</span>
              </div>
              <Progress value={progress} className="h-1.5" />
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 border-b border-border bg-muted/25 px-4 py-2.5 text-[11px] sm:grid-cols-2 sm:px-5">
              <div className="space-y-1">
                <div className="flex justify-between font-mono tabular-nums text-muted-foreground">
                  <span>Had fail sesi</span>
                  <span className="text-foreground">{files.length}/{MAX_BATCH_FILES}</span>
                </div>
                <Progress value={countPct} className="h-1" />
              </div>
              <div className="space-y-1">
                <div className="flex justify-between font-mono tabular-nums text-muted-foreground">
                  <span>Had saiz sesi</span>
                  <span className="text-foreground">{formatFileSize(queuedBytes)} / 200 MB</span>
                </div>
                <Progress value={bytesPct} className="h-1" />
              </div>
            </div>
          )}

          <div className="space-y-5 p-4 sm:p-5">
            {([
              {
                key: "images",
                title: "Pictures / Images",
                items: files.filter((item) => !isVideoMedia(item.file.type, item.file.name)),
              },
              {
                key: "videos",
                title: "Videos",
                items: files.filter((item) => isVideoMedia(item.file.type, item.file.name)),
              },
            ]).map((group) => group.items.length > 0 && (
              <section key={group.key} className="space-y-2.5">
                <div className="flex items-center justify-between border-b border-border pb-2">
                  <h3 className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                    {group.title}
                  </h3>
                  <span className="rounded bg-muted px-2 py-0.5 font-mono text-[10.5px] text-muted-foreground tabular-nums">
                    {group.items.length} fail
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  <AnimatePresence initial={false}>
                    {group.items.map((item) => (
                      <motion.div
                        key={item.id}
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.98 }}
                        transition={{ duration: 0.16, ease: STUDIO_EASE }}
                        className={cn(
                          "flex items-center gap-3 rounded-lg border p-2.5 transition-colors",
                          item.status === "error"
                            ? "border-destructive/40 bg-destructive/[0.04]"
                            : item.status === "completed"
                            ? "border-emerald-500/30 bg-emerald-500/[0.04]"
                            : "border-border bg-muted/30"
                        )}
                      >
                        <div className="relative aspect-square h-14 w-14 shrink-0 overflow-hidden rounded-md bg-muted">
                          {group.key === "videos" ? (
                            <video src={item.preview} muted playsInline preload="metadata" className="h-full w-full object-cover" />
                          ) : (
                            <img src={item.preview} alt={item.file.name} loading="lazy" decoding="async" className="h-full w-full object-cover" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-medium text-foreground">{item.file.name}</p>
                          <p className="mt-0.5 font-mono text-[10.5px] text-muted-foreground tabular-nums">
                            {formatFileSize(item.file.size)}
                          </p>
                          <div className="mt-1">
                            {item.status === "completed" && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                                <CheckCircle2 className="h-3 w-3" /> Disimpan
                              </span>
                            )}
                            {item.status === "saving" && (
                              <span className="inline-flex items-center gap-1 font-mono text-[11px] font-medium text-primary tabular-nums">
                                <Loader2 className="h-3 w-3 animate-spin" /> Menyimpan... {item.progress}%
                              </span>
                            )}
                            {item.status === "error" && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-destructive">
                                <AlertCircle className="h-3 w-3" /> Gagal
                              </span>
                            )}
                            {item.status === "pending" && (
                              <span className="text-[11px] text-muted-foreground">Menunggu</span>
                            )}
                            {item.status === "checking" && (
                              <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                                <Loader2 className="h-3 w-3 animate-spin" /> Menyemak...
                              </span>
                            )}
                          </div>
                          {item.status === "saving" && <Progress value={item.progress} className="mt-1.5 h-1" />}
                          {item.status === "error" && item.error && (
                            <p className="mt-1 break-words text-[10.5px] leading-snug text-destructive">{item.error}</p>
                          )}
                        </div>
                        {item.status !== "saving" && (
                          <button
                            type="button"
                            onClick={() => removeFile(item.id)}
                            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive sm:h-8 sm:w-8"
                            aria-label={`Remove ${item.file.name}`}
                          >
                            <X className="h-4 w-4" />
                          </button>
                        )}
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>
              </section>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

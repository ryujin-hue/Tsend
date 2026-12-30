"use client";

import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  Search,
  Trash2,
  Check,
  Upload,
  Image as ImageIcon,
  Film,
  Send,
  Folder,
  FolderOpen,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { STUDIO_EASE } from "@/components/motion-primitives";
import { cn, formatFileSize } from "@/lib/utils";
import { toast } from "sonner";
import {
  deleteImages,
  getAllImageRecords,
  revokeImageItems,
  toImageItem,
  updateImageCaption,
  type ImageItem,
} from "@/lib/local-store";

const MediaPreviewDialog = dynamic(() => import("@/components/media-preview-dialog"), {
  ssr: false,
  loading: () => null,
});

const SKELETON_CARDS = Array.from({ length: 8 });

export default function GalleryPage() {
  const [items, setItems] = useState<ImageItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [mediaType, setMediaType] = useState<"all" | "images" | "videos">("all");
  const [folderFilter, setFolderFilter] = useState<string>("all");
  const [sort, setSort] = useState("newest");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [previewIdx, setPreviewIdx] = useState<number | null>(null);
  const [captionDraft, setCaptionDraft] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<string[] | null>(null);
  const itemsRef = useRef<ImageItem[]>([]);
  const deferredSearch = useDeferredValue(search);

  const loadImages = async () => {
    setLoading(true);
    try {
      const recs = await getAllImageRecords();
      revokeImageItems(itemsRef.current);
      const mapped = recs.map(toImageItem);
      itemsRef.current = mapped;
      setItems(mapped);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadImages();
    return () => revokeImageItems(itemsRef.current);
  }, []);

  const folderTree = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of items) {
      if (!item.folderPath) continue;
      map.set(item.folderPath, (map.get(item.folderPath) ?? 0) + 1);
    }
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [items]);

  const filtered = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    const list = items.filter((img) => {
      const matchSearch =
        !q ||
        img.fileName.toLowerCase().includes(q) ||
        (img.caption ?? "").toLowerCase().includes(q);
      const matchStatus = status === "all" || img.status === status;
      const isVideo = img.mimeType.startsWith("video/") || /\.mp4$/i.test(img.fileName);
      const matchType = mediaType === "all" || (mediaType === "videos" ? isVideo : !isVideo);
      const matchFolder =
        folderFilter === "all" ||
        img.folderPath === folderFilter ||
        Boolean(img.folderPath?.startsWith(folderFilter + "/"));
      return matchSearch && matchStatus && matchType && matchFolder;
    });

    if (sort === "newest") list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    else if (sort === "oldest") list.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    else if (sort === "largest") list.sort((a, b) => b.fileSize - a.fileSize);
    else if (sort === "name") list.sort((a, b) => a.fileName.localeCompare(b.fileName));
    return list;
  }, [items, deferredSearch, status, sort, mediaType, folderFilter]);

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  const counts = useMemo(() => {
    let videos = 0;
    for (const item of items) {
      if (item.mimeType.startsWith("video/") || /\.mp4$/i.test(item.fileName)) videos += 1;
    }
    return { all: items.length, videos, images: items.length - videos };
  }, [items]);

  const activePreview =
    previewIdx !== null && filtered[previewIdx] ? filtered[previewIdx] : null;

  useEffect(() => {
    if (activePreview) setCaptionDraft(activePreview.caption ?? "");
  }, [activePreview?.id]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const requestDelete = (ids: string[]) => {
    if (!ids.length || deleting) return;
    setDeleteTarget(ids);
  };

  const handleDelete = async () => {
    const ids = deleteTarget;
    if (!ids?.length || deleting) return;
    const idSet = new Set(ids);
    const previous = itemsRef.current;
    const remaining = previous.filter((item) => !idSet.has(item.id));
    const removed = previous.filter((item) => idSet.has(item.id));

    setDeleting(true);
    itemsRef.current = remaining;
    setItems(remaining);
    setSelectedIds((prev) => prev.filter((id) => !idSet.has(id)));
    if (activePreview && idSet.has(activePreview.id)) setPreviewIdx(null);
    setDeleteTarget(null);

    try {
      await deleteImages(ids);
      revokeImageItems(removed);
      toast.success(`${ids.length} gambar dipadam daripada gallery.`);
    } catch (error) {
      itemsRef.current = previous;
      setItems(previous);
      toast.error(error instanceof Error ? error.message : "Gagal memadam gambar.");
    } finally {
      setDeleting(false);
    }
  };

  const handleSaveCaption = async () => {
    if (!activePreview) return;
    const id = activePreview.id;
    const nextCaption = captionDraft.trim() || null;
    setItems((prev) =>
      prev.map((img) => (img.id === id ? { ...img, caption: nextCaption } : img))
    );
    try {
      await updateImageCaption(id, captionDraft);
      toast.success("Kapsyen dikemas kini");
    } catch {
      toast.error("Gagal mengemas kini kapsyen.");
      await loadImages();
    }
  };

  return (
    <div className="space-y-5">
      <AlertDialog open={Boolean(deleteTarget)} onOpenChange={(open) => !open && !deleting && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Sahkan pemadaman gambar</AlertDialogTitle>
            <AlertDialogDescription>
              Padam {deleteTarget?.length ?? 0} gambar daripada galeri tempatan? Tindakan ini tidak boleh dibuat asal dan tidak memadam mesej Telegram.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Batal</AlertDialogCancel>
            <AlertDialogAction
              onClick={(event) => { event.preventDefault(); void handleDelete(); }}
              disabled={deleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleting ? "Memadam..." : "Padam gambar"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Studio Header */}
      <header className="flex flex-col justify-between gap-4 border-b border-border pb-5 sm:flex-row sm:items-end">
        <div>
          <span className="studio-eyebrow">02 · Pustaka Media</span>
          <h1 className="mt-1.5">Gallery</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            <span className="font-mono tabular-nums">{items.length}</span> media disimpan secara lokal dalam pelayar anda.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {items.length > 0 && (
            <Button
              variant="outline"
              onClick={() => requestDelete(items.map((item) => item.id))}
              disabled={deleting}
              className="min-h-[44px] border-destructive/30 text-destructive hover:bg-destructive/10 hover:text-destructive sm:min-h-[40px]"
            >
              <Trash2 className="h-4 w-4" />
              {deleting ? "Memadam..." : "Padam Semua"}
            </Button>
          )}
          <Button asChild variant="outline" className="min-h-[44px] sm:min-h-[40px]">
            <Link href="/upload">
              <Upload className="h-4 w-4" />
              Tambah Gambar
            </Link>
          </Button>
          <Button asChild className="min-h-[44px] sm:min-h-[40px]">
            <Link href="/send">
              <Send className="h-4 w-4" />
              Hantar
            </Link>
          </Button>
        </div>
      </header>

      {/* Toolbar */}
      <div className="surface-card space-y-3 p-3">
        <div className="flex flex-col items-stretch gap-2.5 md:flex-row md:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Cari nama fail atau kapsyen..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 bg-muted/40"
            />
          </div>
          <div className="flex items-center gap-2">
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger className="h-10 w-[138px] rounded-lg bg-muted/40 text-xs">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua status</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="sent">Sent</SelectItem>
                <SelectItem value="failed">Failed</SelectItem>
              </SelectContent>
            </Select>
            <Select value={sort} onValueChange={setSort}>
              <SelectTrigger className="h-10 w-[140px] rounded-lg bg-muted/40 text-xs">
                <SelectValue placeholder="Susun" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="newest">Terbaru</SelectItem>
                <SelectItem value="oldest">Terlama</SelectItem>
                <SelectItem value="largest">Saiz terbesar</SelectItem>
                <SelectItem value="name">Nama (A-Z)</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {([
              { value: "all", label: `Semua (${counts.all})` },
              { value: "images", label: `Images (${counts.images})` },
              { value: "videos", label: `Videos (${counts.videos})` },
            ] as const).map((tab) => (
              <Button
                key={tab.value}
                type="button"
                size="sm"
                variant={mediaType === tab.value ? "default" : "outline"}
                onClick={() => setMediaType(tab.value)}
                className="min-h-[38px] font-mono text-xs tabular-nums sm:min-h-[34px]"
              >
                {tab.label}
              </Button>
            ))}
          </div>

          {filtered.length > 0 && (
            <button
              type="button"
              onClick={() =>
                setSelectedIds(
                  selectedIds.length === filtered.length ? [] : filtered.map((i) => i.id)
                )
              }
              className="min-h-[36px] rounded-md px-2.5 text-xs font-medium text-primary hover:bg-accent"
            >
              {selectedIds.length === filtered.length ? "Nyahpilih semua" : "Pilih semua"}
            </button>
          )}
        </div>
      </div>

      {/* Folder Tree Filter Chips */}
      {folderTree.length > 0 && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-thin" aria-label="Tapis folder">
          <button
            type="button"
            onClick={() => setFolderFilter("all")}
            className={cn(
              "inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors",
              folderFilter === "all"
                ? "border-primary/40 bg-accent text-accent-foreground"
                : "border-border bg-card text-muted-foreground hover:text-foreground"
            )}
          >
            <FolderOpen className="h-3.5 w-3.5" />
            Semua folder
          </button>
          {folderTree.map(([folder, count]) => (
            <button
              key={folder}
              type="button"
              onClick={() => setFolderFilter(folder)}
              className={cn(
                "inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-lg border px-3 font-mono text-[11px] font-medium transition-colors",
                folderFilter === folder
                  ? "border-primary/40 bg-accent text-accent-foreground"
                  : "border-border bg-card text-muted-foreground hover:text-foreground"
              )}
            >
              <Folder className="h-3.5 w-3.5 shrink-0" />
              <span className="max-w-[180px] truncate">{folder}</span>
              <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] tabular-nums">{count}</span>
            </button>
          ))}
        </div>
      )}

      {/* Bulk Selection Bar */}
      <AnimatePresence>
        {selectedIds.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16, ease: STUDIO_EASE }}
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/30 bg-card px-4 py-3 shadow-sm"
          >
            <span className="font-mono text-xs font-semibold text-foreground tabular-nums">
              {selectedIds.length} gambar dipilih
            </span>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() => setSelectedIds([])}
                className="min-h-[40px]"
              >
                Batal
              </Button>
              <Button
                size="sm"
                variant="destructive"
                onClick={() => requestDelete(selectedIds)}
                disabled={deleting}
                className="min-h-[40px]"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Padam
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Grid (strict aspect-square for zero layout shift) */}
      {loading ? (
        <div
          className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5"
          aria-busy="true"
          aria-label="Memuatkan gallery"
        >
          {SKELETON_CARDS.map((_, index) => (
            <div key={index} className="surface-card overflow-hidden">
              <div className="skeleton-shimmer aspect-square w-full bg-muted" />
              <div className="space-y-1.5 p-2.5">
                <div className="skeleton-shimmer h-3 w-3/4 rounded bg-muted" />
                <div className="skeleton-shimmer h-3 w-1/2 rounded bg-muted" />
              </div>
            </div>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="surface-card px-6 py-16 text-center">
          <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-muted/50 text-muted-foreground">
            <ImageIcon className="h-5 w-5" />
          </div>
          <p className="text-sm font-semibold text-foreground">Tiada gambar ditemui</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Muat naik gambar atau video untuk mula membina koleksi anda.
          </p>
          <Button asChild size="sm" className="mt-4 min-h-[40px]">
            <Link href="/upload">Muat Naik Gambar</Link>
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {filtered.map((img, idx) => {
            const isSelected = selectedSet.has(img.id);
            const isVideo = img.mimeType.startsWith("video/") || /\.mp4$/i.test(img.fileName);
            const showPoster = isVideo && Boolean(img.hasThumbnail);
            return (
              <motion.div
                key={img.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.16,
                  delay: Math.min(idx * 0.02, 0.18),
                  ease: STUDIO_EASE,
                }}
                className={cn(
                  "surface-card surface-card-interactive group overflow-hidden",
                  isSelected && "border-primary ring-2 ring-primary/30"
                )}
              >
                <div
                  className="relative aspect-square w-full cursor-pointer overflow-hidden bg-muted"
                  onClick={() => setPreviewIdx(idx)}
                >
                  {showPoster ? (
                    <div className="relative h-full w-full bg-[#0b0f15]">
                      <img
                        src={img.thumbnailUrl}
                        alt={img.fileName}
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                      />
                      <span className="pointer-events-none absolute inset-0 flex items-center justify-center">
                        <span className="rounded-full bg-black/60 p-2.5 text-white backdrop-blur-[2px]">
                          <Film className="h-5 w-5" />
                        </span>
                      </span>
                    </div>
                  ) : isVideo ? (
                    <div className="relative h-full w-full bg-[#0b0f15]">
                      <video
                        src={img.previewUrl}
                        muted
                        playsInline
                        preload="metadata"
                        className="h-full w-full object-cover"
                        aria-label={`Pratonton ${img.fileName}`}
                      />
                      <span className="pointer-events-none absolute inset-0 flex items-center justify-center">
                        <span className="rounded-full bg-black/60 p-2.5 text-white backdrop-blur-[2px]">
                          <Film className="h-5 w-5" />
                        </span>
                      </span>
                    </div>
                  ) : (
                    <img
                      src={img.thumbnailUrl}
                      alt={img.fileName}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                    />
                  )}

                  {/* 44x44 touch wrapper for checkbox */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleSelect(img.id);
                    }}
                    aria-label={`Select ${img.fileName}`}
                    className="absolute left-0 top-0 flex h-11 w-11 items-start justify-start p-2"
                  >
                    <span
                      className={cn(
                        "flex h-6 w-6 items-center justify-center rounded-md border transition-colors",
                        isSelected
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-white/70 bg-black/35 text-transparent backdrop-blur-sm hover:border-white"
                      )}
                    >
                      <Check className="h-3.5 w-3.5" />
                    </span>
                  </button>

                  <Badge
                    variant="outline"
                    className={cn(
                      "absolute right-2 top-2 border text-[10px] capitalize backdrop-blur-md",
                      img.status === "sent"
                        ? "border-emerald-400/40 bg-emerald-950/70 text-emerald-200"
                        : img.status === "failed"
                        ? "border-rose-400/40 bg-rose-950/70 text-rose-200"
                        : "border-white/25 bg-black/55 text-white/90"
                    )}
                  >
                    {img.status}
                  </Badge>
                </div>

                <div className="p-2.5">
                  <p className="truncate text-xs font-medium text-foreground">{img.fileName}</p>
                  {img.folderPath && (
                    <p className="mt-0.5 truncate font-mono text-[10px] text-muted-foreground" title={img.folderPath}>
                      {img.folderPath}
                    </p>
                  )}
                  <div className="mt-1 flex items-center justify-between font-mono text-[10.5px] text-muted-foreground tabular-nums">
                    <span>{formatFileSize(img.fileSize)}</span>
                    <span>{img.width && img.height ? `${img.width}×${img.height}` : ""}</span>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* Preview Modal */}
      <MediaPreviewDialog
        item={activePreview}
        index={previewIdx}
        total={filtered.length}
        captionDraft={captionDraft}
        deleting={deleting}
        onCaptionChange={setCaptionDraft}
        onClose={() => setPreviewIdx(null)}
        onPrev={() => setPreviewIdx((idx) => (idx !== null && idx > 0 ? idx - 1 : idx))}
        onNext={() =>
          setPreviewIdx((idx) =>
            idx !== null && idx < filtered.length - 1 ? idx + 1 : idx
          )
        }
        onSaveCaption={() => void handleSaveCaption()}
        onDelete={() => {
          if (activePreview) requestDelete([activePreview.id]);
        }}
      />
    </div>
  );
}

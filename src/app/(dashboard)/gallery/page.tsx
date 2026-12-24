"use client";

import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  Search,
  Trash2,
  CheckCircle2,
  Upload,
  Image as ImageIcon,
  Film,
  Send,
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

// Lightbox and video player are heavy; load them only when a preview opens.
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
      return matchSearch && matchStatus && matchType;
    });

    if (sort === "newest") list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    else if (sort === "oldest") list.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    else if (sort === "largest") list.sort((a, b) => b.fileSize - a.fileSize);
    else if (sort === "name") list.sort((a, b) => a.fileName.localeCompare(b.fileName));
    return list;
  }, [items, deferredSearch, status, sort, mediaType]);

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
    // Optimistic UI: cards disappear immediately while IndexedDB deletes.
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
    <div className="space-y-6">
      <AlertDialog open={Boolean(deleteTarget)} onOpenChange={(open) => !open && !deleting && setDeleteTarget(null)}>
        <AlertDialogContent><AlertDialogHeader>
          <AlertDialogTitle>Sahkan pemadaman gambar</AlertDialogTitle>
          <AlertDialogDescription>Padam {deleteTarget?.length ?? 0} gambar daripada galeri tempatan? Tindakan ini tidak boleh dibuat asal dan tidak memadam mesej Telegram.</AlertDialogDescription>
        </AlertDialogHeader><AlertDialogFooter>
          <AlertDialogCancel disabled={deleting}>Batal</AlertDialogCancel>
          <AlertDialogAction onClick={(event) => { event.preventDefault(); void handleDelete(); }} disabled={deleting} className="bg-rose-600 hover:bg-rose-700 text-white">{deleting ? "Memadam..." : "Padam gambar"}</AlertDialogAction>
        </AlertDialogFooter></AlertDialogContent>
      </AlertDialog>
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Gallery
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {items.length} media disimpan secara lokal dalam pelayar anda.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {items.length > 0 && (
            <Button
              variant="outline"
              onClick={() => requestDelete(items.map((item) => item.id))}
              disabled={deleting}
              className="rounded-xl border-rose-200 text-rose-600 hover:bg-rose-50"
            >
              <Trash2 className="h-4 w-4 mr-1.5" />
              {deleting ? "Memadam..." : "Padam Semua"}
            </Button>
          )}
          <Button asChild variant="outline" className="rounded-xl bg-white">
            <Link href="/upload">
              <Upload className="h-4 w-4 mr-1.5" />
              Tambah Gambar
            </Link>
          </Button>
          <Button asChild className="rounded-xl bg-sky-600 hover:bg-sky-700 text-white">
            <Link href="/send">
              <Send className="h-4 w-4 mr-1.5" />
              Hantar
            </Link>
          </Button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="surface-card p-3 flex flex-col md:flex-row gap-2.5 items-stretch md:items-center">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            placeholder="Cari nama fail atau kapsyen..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 rounded-xl bg-slate-50 border-slate-200/80"
          />
        </div>
        <div className="flex items-center gap-2">
          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger className="w-[140px] rounded-xl bg-slate-50 border-slate-200/80">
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
            <SelectTrigger className="w-[140px] rounded-xl bg-slate-50 border-slate-200/80">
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

      <div className="flex flex-wrap items-center gap-2">
        {([
          { value: "all", label: `Semua (${counts.all})` },
          { value: "images", label: `Images (${counts.images})` },
          { value: "videos", label: `Videos (${counts.videos})` },
        ] as const).map((tab) => (
          <Button key={tab.value} type="button" size="sm" variant={mediaType === tab.value ? "default" : "outline"} onClick={() => setMediaType(tab.value)} className={cn("rounded-xl", mediaType === tab.value && "bg-sky-600 text-white hover:bg-sky-700")}>
            {tab.label}
          </Button>
        ))}
      </div>

      {/* Bulk Selection Bar */}
      {selectedIds.length > 0 && (
        <div className="animate-panel-in flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-slate-900 text-white shadow-lg">
          <span className="text-sm font-medium tabular-nums">
            {selectedIds.length} gambar dipilih
          </span>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setSelectedIds([])}
              className="text-slate-300 hover:text-white hover:bg-white/10 rounded-lg"
            >
              Batal
            </Button>
            <Button
              size="sm"
              onClick={() => requestDelete(selectedIds)}
              disabled={deleting}
              className="bg-rose-600 hover:bg-rose-700 text-white rounded-lg"
            >
              <Trash2 className="h-3.5 w-3.5 mr-1.5" />
              Padam
            </Button>
          </div>
        </div>
      )}

      {/* Grid */}
      {loading ? (
        <div
          className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4"
          aria-busy="true"
          aria-label="Memuatkan gallery"
        >
          {SKELETON_CARDS.map((_, index) => (
            <div key={index} className="surface-card overflow-hidden">
              <div className="skeleton-shimmer aspect-square w-full bg-muted" />
              <div className="p-3 space-y-2">
                <div className="skeleton-shimmer h-3 w-3/4 rounded bg-muted" />
                <div className="skeleton-shimmer h-3 w-1/2 rounded bg-muted" />
              </div>
            </div>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="surface-card py-16 px-6 text-center">
          <div className="h-12 w-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
            <ImageIcon className="h-5 w-5" />
          </div>
          <p className="text-sm font-semibold text-slate-900">Tiada gambar ditemui</p>
          <p className="text-xs text-slate-500 mt-1">
            Muat naik gambar atau video untuk mula membina koleksi anda.
          </p>
          <Button asChild size="sm" className="mt-4 rounded-xl bg-sky-600 hover:bg-sky-700 text-white">
            <Link href="/upload">Muat Naik Gambar</Link>
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {filtered.map((img, idx) => {
            const isSelected = selectedSet.has(img.id);
            const isVideo = img.mimeType.startsWith("video/") || /\.mp4$/i.test(img.fileName);
            const showPoster = isVideo && Boolean(img.hasThumbnail);
            return (
              <div
                key={img.id}
                className={cn(
                  "surface-card surface-card-interactive overflow-hidden group animate-card-in",
                  isSelected && "ring-2 ring-sky-500 border-sky-500"
                )}
              >
                <div
                  className="relative aspect-square bg-slate-100 cursor-pointer overflow-hidden"
                  onClick={() => setPreviewIdx(idx)}
                >
                  {showPoster ? (
                    <div className="relative w-full h-full bg-slate-950">
                      <img
                        src={img.thumbnailUrl}
                        alt={img.fileName}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover transition-transform duration-300 will-change-transform group-hover:scale-105"
                      />
                      <span className="absolute inset-0 flex items-center justify-center pointer-events-none">
                        <span className="rounded-full bg-black/60 p-3 text-white"><Film className="h-6 w-6" /></span>
                      </span>
                    </div>
                  ) : isVideo ? (
                    <div className="relative w-full h-full bg-slate-950">
                      <video
                        src={img.previewUrl}
                        muted
                        playsInline
                        preload="metadata"
                        className="w-full h-full object-cover"
                        aria-label={`Pratonton ${img.fileName}`}
                      />
                      <span className="absolute inset-0 flex items-center justify-center pointer-events-none">
                        <span className="rounded-full bg-black/60 p-3 text-white"><Film className="h-6 w-6" /></span>
                      </span>
                    </div>
                  ) : (
                    <img
                      src={img.thumbnailUrl}
                      alt={img.fileName}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover transition-transform duration-300 will-change-transform group-hover:scale-105"
                    />
                  )}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleSelect(img.id);
                    }}
                    className={cn(
                      "absolute top-2.5 left-2.5 h-6 w-6 rounded-lg border flex items-center justify-center transition-[background-color,border-color,color,transform] active:scale-90",
                      isSelected
                        ? "bg-sky-600 border-sky-600 text-white"
                        : "bg-white/90 border-slate-300 text-transparent hover:border-sky-500"
                    )}
                    aria-label={`Select ${img.fileName}`}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  </button>
                  <Badge
                    variant="outline"
                    className={cn(
                      "absolute top-2.5 right-2.5 text-[10px] font-medium capitalize bg-white/95 backdrop-blur-sm",
                      img.status === "sent"
                        ? "text-emerald-700 border-emerald-200"
                        : img.status === "failed"
                        ? "text-rose-700 border-rose-200"
                        : "text-slate-600 border-slate-200"
                    )}
                  >
                    {img.status}
                  </Badge>
                </div>
                <div className="p-3">
                  <p className="text-xs font-semibold text-slate-900 truncate">
                    {img.fileName}
                  </p>
                  {img.folderPath && <p className="mt-0.5 truncate text-[10px] text-slate-400" title={img.folderPath}>{img.folderPath}</p>}
                  <div className="flex items-center justify-between mt-1 text-[11px] text-slate-500 tabular-nums">
                    <span>{formatFileSize(img.fileSize)}</span>
                    <span>
                      {img.width && img.height ? `${img.width}×${img.height}` : ""}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Preview Modal (lazy loaded) */}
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

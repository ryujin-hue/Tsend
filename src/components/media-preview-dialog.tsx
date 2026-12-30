"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight, Stamp, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { cn, formatDate, formatFileSize } from "@/lib/utils";
import type { ImageItem } from "@/lib/local-store";

export interface MediaPreviewDialogProps {
  item: ImageItem | null;
  index: number | null;
  total: number;
  captionDraft: string;
  deleting: boolean;
  onCaptionChange: (value: string) => void;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSaveCaption: () => void;
  onDelete: () => void;
}

/** Lightbox + metadata inspector + optional watermark preview overlay. */
export default function MediaPreviewDialog({
  item,
  index,
  total,
  captionDraft,
  deleting,
  onCaptionChange,
  onClose,
  onPrev,
  onNext,
  onSaveCaption,
  onDelete,
}: MediaPreviewDialogProps) {
  const [showWatermarkPreview, setShowWatermarkPreview] = useState(false);
  const [wmPosition, setWmPosition] = useState<"bottom-right" | "bottom-left" | "center">("bottom-right");

  const isVideo = Boolean(
    item && (item.mimeType.startsWith("video/") || /\.mp4$/i.test(item.fileName))
  );

  return (
    <Dialog
      open={Boolean(item)}
      onOpenChange={(open) => {
        if (!open) {
          setShowWatermarkPreview(false);
          onClose();
        }
      }}
    >
      <DialogContent className="max-w-4xl max-h-[90dvh] overflow-y-auto p-0 gap-0 rounded-xl border-border bg-card">
        {item && (
          <div className="grid grid-cols-1 md:grid-cols-12">
            {/* Dark Cinema Media Stage */}
            <div className="md:col-span-7 bg-[#090d12] flex flex-col items-center justify-center relative min-h-[220px] max-h-[60dvh] md:max-h-[78dvh] p-4 sm:p-6 overflow-hidden">
              <div className="relative flex max-h-full max-w-full items-center justify-center overflow-hidden rounded-lg">
                {isVideo ? (
                  <video
                    key={item.id}
                    src={item.previewUrl}
                    controls
                    playsInline
                    preload="metadata"
                    className="max-h-[48dvh] md:max-h-[66dvh] max-w-full w-auto object-contain rounded-lg"
                    aria-label={item.fileName}
                  >
                    Pelayar anda tidak menyokong main balik video ini.
                  </video>
                ) : (
                  <img
                    src={item.previewUrl}
                    alt={item.fileName}
                    decoding="async"
                    className="max-h-[48dvh] md:max-h-[66dvh] max-w-full w-auto object-contain rounded-lg"
                  />
                )}

                {showWatermarkPreview && !isVideo && (
                  <div
                    className={cn(
                      "pointer-events-none absolute inset-0 flex p-3 sm:p-4",
                      wmPosition === "center"
                        ? "items-center justify-center"
                        : wmPosition === "bottom-left"
                        ? "items-end justify-start"
                        : "items-end justify-end"
                    )}
                  >
                    <span className="rounded bg-black/45 px-2.5 py-1 font-mono text-xs font-semibold text-white/80 backdrop-blur-[2px] border border-white/15">
                      @tsend_watermark
                    </span>
                  </div>
                )}
              </div>

              {index !== null && index > 0 && (
                <button
                  type="button"
                  onClick={onPrev}
                  className="absolute left-3 top-1/2 -translate-y-1/2 flex h-11 w-11 items-center justify-center rounded-full bg-black/55 border border-white/15 text-white transition-colors hover:bg-black/80 focus-visible:ring-2 focus-visible:ring-primary"
                  aria-label="Previous image"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
              )}
              {index !== null && index < total - 1 && (
                <button
                  type="button"
                  onClick={onNext}
                  className="absolute right-3 top-1/2 -translate-y-1/2 flex h-11 w-11 items-center justify-center rounded-full bg-black/55 border border-white/15 text-white transition-colors hover:bg-black/80 focus-visible:ring-2 focus-visible:ring-primary"
                  aria-label="Next image"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              )}

              {index !== null && (
                <span className="mt-3 rounded-md bg-white/10 px-2.5 py-0.5 font-mono text-[11px] text-white/75 tabular-nums">
                  {index + 1} / {total}
                </span>
              )}
            </div>

            {/* Metadata & Caption Inspector */}
            <div className="md:col-span-5 p-5 flex flex-col justify-between gap-5 bg-card md:border-l border-t md:border-t-0 border-border">
              <div className="space-y-4">
                <DialogHeader>
                  <DialogTitle className="text-sm font-semibold text-foreground truncate pr-8">
                    {item.fileName}
                  </DialogTitle>
                  {item.folderPath && (
                    <p className="font-mono text-[11px] text-muted-foreground truncate">
                      {item.folderPath}
                    </p>
                  )}
                </DialogHeader>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-lg border border-border bg-muted/40 p-2.5">
                    <span className="block text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                      Saiz
                    </span>
                    <span className="mt-0.5 block font-mono font-semibold text-foreground tabular-nums">
                      {formatFileSize(item.fileSize)}
                    </span>
                  </div>
                  <div className="rounded-lg border border-border bg-muted/40 p-2.5">
                    <span className="block text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                      Dimensi
                    </span>
                    <span className="mt-0.5 block font-mono font-semibold text-foreground tabular-nums">
                      {item.width && item.height ? `${item.width}×${item.height}` : "—"}
                    </span>
                  </div>
                  <div className="col-span-2 rounded-lg border border-border bg-muted/40 p-2.5">
                    <span className="block text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                      Dimuat naik
                    </span>
                    <span className="mt-0.5 block font-medium text-foreground">
                      {formatDate(new Date(item.createdAt))}
                    </span>
                  </div>
                </div>

                {!isVideo && (
                  <div className="rounded-lg border border-border bg-muted/30 p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-foreground">
                        <Stamp className="h-3.5 w-3.5 text-primary" />
                        Pratonton Watermark
                      </span>
                      <Button
                        type="button"
                        size="sm"
                        variant={showWatermarkPreview ? "default" : "outline"}
                        className="h-8 text-xs"
                        onClick={() => setShowWatermarkPreview((v) => !v)}
                      >
                        {showWatermarkPreview ? "Aktif" : "Tunjuk"}
                      </Button>
                    </div>
                    {showWatermarkPreview && (
                      <div className="grid grid-cols-3 gap-1.5">
                        {(
                          [
                            ["bottom-left", "Kiri"],
                            ["center", "Tengah"],
                            ["bottom-right", "Kanan"],
                          ] as const
                        ).map(([pos, label]) => (
                          <button
                            key={pos}
                            type="button"
                            onClick={() => setWmPosition(pos)}
                            className={cn(
                              "min-h-[34px] rounded-md border text-[11px] font-medium transition-colors",
                              wmPosition === pos
                                ? "border-primary/50 bg-accent text-accent-foreground"
                                : "border-border bg-card text-muted-foreground hover:text-foreground"
                            )}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-foreground">
                    Kapsyen lalai (HTML disokong)
                  </label>
                  <Textarea
                    rows={4}
                    value={captionDraft}
                    onChange={(e) => onCaptionChange(e.target.value)}
                    placeholder="Tulis kapsyen gambar ini..."
                    className="text-sm resize-none"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-3 border-t border-border">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={onDelete}
                  disabled={deleting}
                  className="min-h-[40px] border-destructive/30 text-destructive hover:bg-destructive/10 hover:text-destructive"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Padam
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={onSaveCaption}
                  className="min-h-[40px]"
                >
                  Simpan Kapsyen
                </Button>
              </div>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

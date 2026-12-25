"use client";

import { ChevronLeft, ChevronRight, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { formatDate, formatFileSize } from "@/lib/utils";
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

/** Heavy lightbox (dialog + video player) loaded on demand only when opened. */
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
  const isVideo = Boolean(
    item && (item.mimeType.startsWith("video/") || /\.mp4$/i.test(item.fileName))
  );

  return (
    <Dialog open={Boolean(item)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-3xl max-h-[88dvh] overflow-y-auto p-0 rounded-2xl">
        {item && (
          <div className="grid grid-cols-1 md:grid-cols-5">
            <div className="md:col-span-3 bg-slate-950 flex items-center justify-center relative min-h-[180px] max-h-[58dvh] p-8 sm:p-4">
              {isVideo ? (
                <video
                  key={item.id}
                  src={item.previewUrl}
                  controls
                  playsInline
                  preload="metadata"
                  className="max-h-[50dvh] sm:max-h-[54dvh] max-w-full w-auto object-contain"
                  aria-label={item.fileName}
                >
                  Pelayar anda tidak menyokong main balik video ini.
                </video>
              ) : (
                <img
                  src={item.previewUrl}
                  alt={item.fileName}
                  decoding="async"
                  className="max-h-[50dvh] sm:max-h-[54dvh] max-w-full w-auto object-contain"
                />
              )}
              {index !== null && index > 0 && (
                <button
                  onClick={onPrev}
                  className="absolute left-3 p-2 rounded-full bg-white/15 hover:bg-white/25 text-white transition-colors active:scale-90 focus-visible:ring-2 focus-visible:ring-white/70"
                  aria-label="Previous image"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
              )}
              {index !== null && index < total - 1 && (
                <button
                  onClick={onNext}
                  className="absolute right-3 p-2 rounded-full bg-white/15 hover:bg-white/25 text-white transition-colors active:scale-90 focus-visible:ring-2 focus-visible:ring-white/70"
                  aria-label="Next image"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              )}
            </div>

            <div className="md:col-span-2 p-5 flex flex-col justify-between gap-5 bg-white">
              <div className="space-y-4">
                <DialogHeader>
                  <DialogTitle className="text-base font-semibold truncate pr-6">
                    {item.fileName}
                  </DialogTitle>
                </DialogHeader>

                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                    <span className="text-slate-400 block">Saiz</span>
                    <span className="font-semibold text-slate-800 tabular-nums">
                      {formatFileSize(item.fileSize)}
                    </span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                    <span className="text-slate-400 block">Dimensi</span>
                    <span className="font-semibold text-slate-800 tabular-nums">
                      {item.width && item.height ? `${item.width}×${item.height}` : "—"}
                    </span>
                  </div>
                  <div className="col-span-2 p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                    <span className="text-slate-400 block">Dimuat naik</span>
                    <span className="font-semibold text-slate-800">
                      {formatDate(new Date(item.createdAt))}
                    </span>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-slate-700">
                    Kapsyen lalai (HTML disokong)
                  </label>
                  <Textarea
                    rows={4}
                    value={captionDraft}
                    onChange={(e) => onCaptionChange(e.target.value)}
                    placeholder="Tulis kapsyen gambar ini..."
                    className="rounded-xl text-sm resize-none"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={onDelete}
                  disabled={deleting}
                  className="text-rose-600 hover:bg-rose-50 border-rose-200 rounded-xl"
                >
                  <Trash2 className="h-3.5 w-3.5 mr-1.5" />
                  Padam
                </Button>
                <Button
                  size="sm"
                  onClick={onSaveCaption}
                  className="bg-sky-600 hover:bg-sky-700 text-white rounded-xl"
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

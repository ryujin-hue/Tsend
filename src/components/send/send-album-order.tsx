"use client";

import { ArrowDown, ArrowUp } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { isVideoMedia } from "@/lib/utils";
import type { ImageItem } from "@/lib/local-store";

interface SendAlbumOrderProps {
  orderedImages: ImageItem[];
  draggedImageId: string | null;
  onDragStart: (id: string) => void;
  onDropOn: (targetId: string) => void;
  onMove: (id: string, offset: number) => void;
}

export function SendAlbumOrder({
  orderedImages,
  draggedImageId,
  onDragStart,
  onDropOn,
  onMove,
}: SendAlbumOrderProps) {
  if (!orderedImages.length) return null;

  return (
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
            onDragStart={() => onDragStart(image.id)}
            onDragOver={(event) => event.preventDefault()}
            onDrop={() => {
              if (!draggedImageId || draggedImageId === image.id) return;
              onDropOn(image.id);
            }}
            className="flex items-center gap-2.5 rounded-lg border border-border bg-muted/30 p-2"
          >
            <Badge className="font-mono tabular-nums">{index + 1}</Badge>
            <div className="relative h-9 w-9 shrink-0 overflow-hidden rounded bg-muted">
              {isVideoMedia(image.mimeType, image.fileName) ? (
                image.hasThumbnail ? (
                  <img
                    src={image.thumbnailUrl}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <video
                    src={image.previewUrl}
                    muted
                    playsInline
                    preload="metadata"
                    className="h-full w-full object-cover"
                  />
                )
              ) : (
                <img
                  src={image.thumbnailUrl}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover"
                />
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
                onClick={() => onMove(image.id, -1)}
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
                onClick={() => onMove(image.id, 1)}
                aria-label="Alih ke bawah"
              >
                <ArrowDown className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

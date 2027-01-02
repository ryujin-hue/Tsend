"use client";

import Link from "next/link";
import { Check, Film, FolderOpen, Image as ImageIcon, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn, formatFileSize, isVideoMedia } from "@/lib/utils";
import type { ImageItem } from "@/lib/local-store";

interface SendMediaPickerProps {
  loading: boolean;
  sending: boolean;
  totalCount: number;
  filteredImages: ImageItem[];
  selectedImages: string[];
  selectedImageSet: Set<string>;
  folderOptions: string[];
  selectedFolder: string;
  imgSearch: string;
  folderInputRef: React.RefObject<HTMLInputElement | null>;
  onImgSearchChange: (value: string) => void;
  onFolderFilesSelected: (files: File[]) => void;
  onFolderFilterChange: (folder: string) => void;
  onToggleSelectAll: () => void;
  onToggleImage: (id: string) => void;
}

export function SendMediaPicker({
  loading,
  sending,
  totalCount,
  filteredImages,
  selectedImages,
  selectedImageSet,
  folderOptions,
  selectedFolder,
  imgSearch,
  folderInputRef,
  onImgSearchChange,
  onFolderFilesSelected,
  onFolderFilterChange,
  onToggleSelectAll,
  onToggleImage,
}: SendMediaPickerProps) {
  return (
    <section className="surface-card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3.5 sm:px-5">
        <div className="flex items-center gap-2">
          <ImageIcon className="h-4 w-4 text-primary" />
          <h2 className="text-sm font-semibold text-foreground">1. Pilih Media</h2>
          <Badge variant="outline" className="font-mono text-[10.5px] tabular-nums">
            {selectedImages.length}/{totalCount}
          </Badge>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Input
            ref={folderInputRef}
            type="file"
            multiple
            className="hidden"
            onChange={(event) => {
              const files = Array.from(event.target.files || []);
              event.target.value = "";
              onFolderFilesSelected(files);
            }}
          />
          <Button
            size="sm"
            variant="outline"
            className="min-h-[38px] text-xs"
            onClick={() => folderInputRef.current?.click()}
            disabled={sending}
          >
            <FolderOpen className="h-3.5 w-3.5" /> Pilih Folder
          </Button>
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Cari gambar..."
              value={imgSearch}
              onChange={(e) => onImgSearchChange(e.target.value)}
              className="h-9 w-36 bg-muted/40 pl-8 text-xs sm:w-44"
            />
          </div>
          <Button
            size="sm"
            variant="ghost"
            className="min-h-[38px] text-xs text-primary"
            onClick={onToggleSelectAll}
          >
            {selectedImages.length === filteredImages.length && filteredImages.length > 0
              ? "Nyahpilih"
              : "Pilih semua"}
          </Button>
        </div>
      </div>

      {folderOptions.length > 0 && (
        <div className="border-b border-border/60 px-4 py-2.5">
          <label className="block space-y-1">
            <span className="text-[11px] font-medium text-muted-foreground">
              Tapis mengikut folder
            </span>
            <Select value={selectedFolder} onValueChange={onFolderFilterChange}>
              <SelectTrigger className="h-10 w-full rounded-lg bg-card text-xs">
                <SelectValue placeholder="Pilih folder" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua folder</SelectItem>
                {folderOptions.map((folder) => (
                  <SelectItem key={folder} value={folder}>
                    {folder}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </label>
        </div>
      )}

      <div className="p-4">
        {loading ? (
          <div
            className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 md:grid-cols-5 xl:grid-cols-6"
            aria-busy="true"
            aria-label="Memuatkan media"
          >
            {Array.from({ length: 12 }).map((_, index) => (
              <div key={index} className="skeleton-shimmer aspect-square rounded-lg bg-muted" />
            ))}
          </div>
        ) : filteredImages.length === 0 ? (
          <div className="py-10 text-center">
            <p className="text-sm text-muted-foreground">Tiada gambar tersedia.</p>
            <Button asChild size="sm" variant="outline" className="mt-3 min-h-[40px]">
              <Link href="/upload">Muat Naik Gambar</Link>
            </Button>
          </div>
        ) : (
          <div className="grid max-h-80 grid-cols-3 gap-2.5 overflow-y-auto pr-1 scrollbar-thin sm:grid-cols-4 md:grid-cols-5 xl:grid-cols-6">
            {filteredImages.map((img) => {
              const active = selectedImageSet.has(img.id);
              const isVideo = isVideoMedia(img.mimeType, img.fileName);
              const showPoster = isVideo && Boolean(img.hasThumbnail);
              return (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => onToggleImage(img.id)}
                  className={cn(
                    "group relative aspect-square overflow-hidden rounded-lg border-2 bg-muted text-left transition-[border-color,transform] active:scale-[0.97]",
                    active
                      ? "border-primary ring-2 ring-primary/25"
                      : "border-transparent hover:border-border"
                  )}
                >
                  {showPoster ? (
                    <div className="relative h-full w-full bg-[#0b0f15]">
                      <img
                        src={img.thumbnailUrl}
                        alt={img.fileName}
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover"
                      />
                      <span className="pointer-events-none absolute inset-0 flex items-center justify-center">
                        <span className="rounded-full bg-black/60 p-1.5 text-white">
                          <Film className="h-4 w-4" />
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
                        <span className="rounded-full bg-black/60 p-1.5 text-white">
                          <Film className="h-4 w-4" />
                        </span>
                      </span>
                    </div>
                  ) : (
                    <img
                      src={img.thumbnailUrl}
                      alt={img.fileName}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover"
                    />
                  )}
                  <div
                    className={cn(
                      "absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-md border transition-colors",
                      active
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-white/75 bg-black/35 text-transparent"
                    )}
                  >
                    <Check className="h-3 w-3" />
                  </div>
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent px-1.5 py-1">
                    <p className="truncate font-mono text-[9.5px] text-white tabular-nums">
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
  );
}

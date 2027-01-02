"use client";

import { Layers, Loader2, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { MAX_BATCH_FILES } from "@/lib/config";
import { cn, formatFileSize } from "@/lib/utils";
import type { ImageItem, StoredGroup, WatermarkSettings } from "@/lib/local-store";
import { SendPreviewBubble } from "./send-preview-bubble";
import type { CaptionPreset, ChunkPreviewItem, SavedTopic } from "./types";

interface SendOptionsPanelProps {
  groups: StoredGroup[];
  selectedGroups: string[];
  selectedImagesCount: number;
  selectedTotalBytes: number;
  totalHits: number;
  orderedImages: ImageItem[];
  topicRegistry: Record<string, SavedTopic[]>;
  topicSelections: Record<string, string>;
  sendAsAlbum: boolean;
  albumSize: number;
  chunkPreview: ChunkPreviewItem[];
  caption: string;
  presetName: string;
  captionPresets: CaptionPreset[];
  watermarkEnabled: boolean;
  watermarkMode: "text" | "logo";
  watermarkText: string;
  watermarkPosition: WatermarkSettings["position"];
  watermarkOpacity: number;
  sending: boolean;
  onTopicChange: (groupId: string, value: string) => void;
  onSendAsAlbumChange: (value: boolean) => void;
  onAlbumSizeChange: (value: number) => void;
  onCaptionChange: (value: string) => void;
  onAppendCaptionVar: (variable: string) => void;
  onPresetNameChange: (value: string) => void;
  onSavePreset: () => void;
  onDeletePreset: (id: string) => void;
  onWatermarkEnabledChange: (value: boolean) => void;
  onWatermarkModeChange: (value: "text" | "logo") => void;
  onWatermarkTextChange: (value: string) => void;
  onWatermarkPositionChange: (value: WatermarkSettings["position"]) => void;
  onWatermarkOpacityChange: (value: number) => void;
  onStart: () => void;
}

export function SendOptionsPanel({
  groups,
  selectedGroups,
  selectedImagesCount,
  selectedTotalBytes,
  totalHits,
  orderedImages,
  topicRegistry,
  topicSelections,
  sendAsAlbum,
  albumSize,
  chunkPreview,
  caption,
  presetName,
  captionPresets,
  watermarkEnabled,
  watermarkMode,
  watermarkText,
  watermarkPosition,
  watermarkOpacity,
  sending,
  onTopicChange,
  onSendAsAlbumChange,
  onAlbumSizeChange,
  onCaptionChange,
  onAppendCaptionVar,
  onPresetNameChange,
  onSavePreset,
  onDeletePreset,
  onWatermarkEnabledChange,
  onWatermarkModeChange,
  onWatermarkTextChange,
  onWatermarkPositionChange,
  onWatermarkOpacityChange,
  onStart,
}: SendOptionsPanelProps) {
  return (
    <aside className="space-y-4 lg:sticky lg:top-[76px] lg:col-span-4">
      <section className="surface-card space-y-4 p-4 sm:p-5">
        <div>
          <h2 className="text-sm font-semibold text-foreground">3. Tetapan Penghantaran</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Sesuaikan mod album, topik dan kapsyen.
          </p>
        </div>

        {selectedGroups.length > 0 && (
          <div className="space-y-2">
            <div>
              <p className="text-xs font-semibold text-foreground">Topic Telegram</p>
              <p className="text-[11px] text-muted-foreground">
                Pilih destinasi Topic bagi setiap group.
              </p>
            </div>
            <div className="max-h-48 space-y-2 overflow-y-auto scrollbar-thin">
              {groups
                .filter((group) => selectedGroups.includes(group.id))
                .map((group) => (
                  <label
                    key={group.id}
                    className="block space-y-1 rounded-lg border border-border bg-muted/30 p-2.5"
                  >
                    <span className="block truncate text-[11px] font-medium text-foreground">
                      {group.title}
                    </span>
                    <Select
                      value={topicSelections[group.id] || "general"}
                      onValueChange={(value) => onTopicChange(group.id, value)}
                    >
                      <SelectTrigger className="h-10 w-full rounded-lg bg-card text-xs">
                        <SelectValue placeholder="Pilih Topic" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="general">General (lalai)</SelectItem>
                        {(topicRegistry[group.id] || []).map((topic) => (
                          <SelectItem
                            key={topic.messageThreadId}
                            value={String(topic.messageThreadId)}
                          >
                            {topic.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </label>
                ))}
            </div>
          </div>
        )}

        <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-muted/35 p-3">
          <div className="flex items-center gap-2.5">
            <Layers className="h-4 w-4 shrink-0 text-primary" />
            <div>
              <p className="text-sm font-medium text-foreground">Mod Album</p>
              <p className="text-[11px] text-muted-foreground">Gabung hingga 10 gambar</p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <span
              className={cn(
                "font-mono text-[11px] font-medium",
                sendAsAlbum ? "text-primary" : "text-muted-foreground"
              )}
            >
              {sendAsAlbum ? "Aktif" : "Mati"}
            </span>
            <Switch
              checked={sendAsAlbum}
              onCheckedChange={onSendAsAlbumChange}
              aria-label="Mod Album"
            />
          </div>
        </div>

        {sendAsAlbum && (
          <div className="space-y-2">
            <div className="flex justify-between text-xs">
              <span className="font-medium text-foreground">Saiz setiap album</span>
              <span className="font-mono font-semibold text-primary tabular-nums">
                {albumSize} gambar
              </span>
            </div>
            <Slider
              min={2}
              max={10}
              step={1}
              value={[albumSize]}
              onValueChange={([v]) => onAlbumSizeChange(v)}
            />
          </div>
        )}

        {chunkPreview.length > 0 && (
          <div className="space-y-1.5 rounded-lg border border-border bg-muted/30 p-3">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
              Pratonton Pembahagian Batch
            </p>
            <div className="flex flex-wrap gap-1.5">
              {chunkPreview.map((chunk, i) => (
                <span
                  key={i}
                  className={cn(
                    "inline-flex items-center gap-1 rounded border px-2 py-0.5 font-mono text-[10.5px] tabular-nums",
                    chunk.kind === "album"
                      ? "border-primary/30 bg-accent text-accent-foreground"
                      : "border-border bg-card text-muted-foreground"
                  )}
                >
                  {chunk.label} ({chunk.count})
                </span>
              ))}
            </div>
          </div>
        )}

        <div className="space-y-2">
          <label className="text-xs font-medium text-foreground">Kapsyen (HTML Telegram)</label>
          <Textarea
            rows={3}
            placeholder="Contoh: <b>Promosi Hari Ini!</b>"
            value={caption}
            onChange={(event) => onCaptionChange(event.target.value)}
            className="resize-none text-sm"
          />
          <div className="flex flex-wrap gap-1.5">
            {["{filename}", "{index}", "{date}"].map((variable) => (
              <Button
                key={variable}
                type="button"
                size="sm"
                variant="outline"
                className="h-8 px-2 font-mono text-[11px]"
                onClick={() => onAppendCaptionVar(variable)}
              >
                {variable}
              </Button>
            ))}
          </div>
          <div className="flex gap-2">
            <Input
              value={presetName}
              onChange={(event) => onPresetNameChange(event.target.value)}
              placeholder="Nama templat"
              className="h-9 min-w-0 text-xs"
            />
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-9 shrink-0"
              onClick={onSavePreset}
            >
              Simpan
            </Button>
          </div>
          {captionPresets.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {captionPresets.map((preset) => (
                <span
                  key={preset.id}
                  className="inline-flex items-center gap-1 rounded-md border border-border bg-muted/40 px-2 py-1 text-[11px]"
                >
                  <button
                    type="button"
                    className="hover:text-primary"
                    onClick={() => onCaptionChange(preset.caption)}
                  >
                    {preset.name}
                  </button>
                  <button
                    type="button"
                    aria-label={`Padam ${preset.name}`}
                    onClick={() => onDeletePreset(preset.id)}
                    className="ml-0.5 text-destructive hover:opacity-80"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        <section className="space-y-3 rounded-lg border border-border bg-muted/25 p-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-foreground">Tera Air (Watermark)</p>
              <p className="text-[11px] text-muted-foreground">
                Diterapkan pada salinan semasa penghantaran sahaja.
              </p>
            </div>
            <Switch
              checked={watermarkEnabled}
              onCheckedChange={onWatermarkEnabledChange}
              aria-label="Tera Air (Watermark)"
            />
          </div>
          {watermarkEnabled && (
            <>
              <Select
                value={watermarkMode}
                onValueChange={(value) => onWatermarkModeChange(value as "text" | "logo")}
              >
                <SelectTrigger className="h-9 rounded-lg bg-card text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="text">Teks</SelectItem>
                  <SelectItem value="logo">
                    Logo Lut Sinar (/brand/tsend-logo-watermark.svg)
                  </SelectItem>
                </SelectContent>
              </Select>
              {watermarkMode === "text" && (
                <Input
                  value={watermarkText}
                  onChange={(event) => onWatermarkTextChange(event.target.value)}
                  maxLength={80}
                  placeholder="@username"
                  className="h-9 text-xs"
                />
              )}
              <Select
                value={watermarkPosition}
                onValueChange={(value) =>
                  onWatermarkPositionChange(value as WatermarkSettings["position"])
                }
              >
                <SelectTrigger className="h-9 rounded-lg bg-card text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="bottom-right">Bawah Kanan</SelectItem>
                  <SelectItem value="bottom-left">Bawah Kiri</SelectItem>
                  <SelectItem value="center">Tengah</SelectItem>
                </SelectContent>
              </Select>
              <div>
                <div className="mb-1 flex justify-between font-mono text-[11px] text-muted-foreground tabular-nums">
                  <span>Kelegapan</span>
                  <span>{Math.round(watermarkOpacity * 100)}%</span>
                </div>
                <Slider
                  min={10}
                  max={100}
                  step={5}
                  value={[Math.round(watermarkOpacity * 100)]}
                  onValueChange={([value]) => onWatermarkOpacityChange(value / 100)}
                />
              </div>
            </>
          )}
        </section>

        <section className="hidden space-y-1.5 lg:block">
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
            Pratonton Telegram
          </p>
          <SendPreviewBubble
            orderedImages={orderedImages}
            albumSize={albumSize}
            caption={caption}
            watermarkEnabled={watermarkEnabled}
            watermarkMode={watermarkMode}
            watermarkText={watermarkText}
            watermarkPosition={watermarkPosition}
            watermarkOpacity={watermarkOpacity}
          />
        </section>

        <div className="space-y-1.5 rounded-lg border border-border bg-muted/40 p-3 text-xs">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Gambar dipilih</span>
            <span className="font-mono font-semibold text-foreground tabular-nums">
              {selectedImagesCount}/{MAX_BATCH_FILES}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Saiz sesi dipilih</span>
            <span className="font-mono font-semibold text-foreground tabular-nums">
              {formatFileSize(selectedTotalBytes)} / 200 MB
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Group dipilih</span>
            <span className="font-mono font-semibold text-foreground tabular-nums">
              {selectedGroups.length}
            </span>
          </div>
          <div className="flex justify-between border-t border-border pt-1.5">
            <span className="font-medium text-foreground">Jumlah hantaran</span>
            <span className="font-mono font-bold text-primary tabular-nums">{totalHits}</span>
          </div>
        </div>

        <Button
          onClick={onStart}
          disabled={sending || totalHits === 0}
          className="h-11 w-full font-semibold"
        >
          {sending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Menghantar...
            </>
          ) : (
            <>
              <Send className="h-4 w-4" />
              Hantar Sekarang
            </>
          )}
        </Button>
      </section>
    </aside>
  );
}

"use client";

import { HardDrive, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatFileSize } from "@/lib/utils";

interface StorageDangerCardProps {
  summary: {
    imageCount: number;
    totalBytes: number;
    groupCount: number;
    jobCount: number;
  };
  onRequestAction: (action: "images" | "history" | "reset") => void;
}

export function StorageDangerCard({ summary, onRequestAction }: StorageDangerCardProps) {
  return (
    <section className="surface-card space-y-4 p-5 sm:p-6">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border bg-muted/60 text-muted-foreground">
          <HardDrive className="h-5 w-5" />
        </div>
        <div>
          <h2 className="text-base font-semibold text-foreground">Storan Pelayar Anda</h2>
          <p className="text-xs text-muted-foreground">
            Data peribadi diasingkan pada peranti ini.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5 text-xs">
        <div className="rounded-lg border border-border bg-muted/35 p-3">
          <span className="block text-muted-foreground">Gambar</span>
          <span className="mt-0.5 block font-mono text-lg font-semibold text-foreground tabular-nums">
            {summary.imageCount}
          </span>
        </div>
        <div className="rounded-lg border border-border bg-muted/35 p-3">
          <span className="block text-muted-foreground">Saiz Media</span>
          <span className="mt-0.5 block font-mono text-lg font-semibold text-foreground tabular-nums">
            {formatFileSize(summary.totalBytes)}
          </span>
        </div>
        <div className="rounded-lg border border-border bg-muted/35 p-3">
          <span className="block text-muted-foreground">Group</span>
          <span className="mt-0.5 block font-mono text-lg font-semibold text-foreground tabular-nums">
            {summary.groupCount}
          </span>
        </div>
        <div className="rounded-lg border border-border bg-muted/35 p-3">
          <span className="block text-muted-foreground">Rekod Sejarah</span>
          <span className="mt-0.5 block font-mono text-lg font-semibold text-foreground tabular-nums">
            {summary.jobCount}
          </span>
        </div>
      </div>

      <div className="space-y-2 border-t border-border pt-3">
        <Button
          variant="outline"
          onClick={() => onRequestAction("images")}
          className="min-h-[44px] w-full justify-start border-destructive/30 text-destructive hover:bg-destructive/10 hover:text-destructive"
        >
          <Trash2 className="h-4 w-4" />
          Padam Semua Gambar
        </Button>
        <Button
          variant="outline"
          onClick={() => onRequestAction("history")}
          className="min-h-[44px] w-full justify-start border-destructive/30 text-destructive hover:bg-destructive/10 hover:text-destructive"
        >
          <Trash2 className="h-4 w-4" />
          Padam Semua Sejarah
        </Button>
        <Button
          variant="ghost"
          onClick={() => onRequestAction("reset")}
          className="min-h-[44px] w-full justify-start text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
        >
          Set Semula Semua Data Pelayar
        </Button>
      </div>
    </section>
  );
}

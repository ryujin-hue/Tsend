"use client";

import { Download, ShieldCheck, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";

interface WorkspaceBackupCardProps {
  onExport: () => void;
  onImport: (file: File | undefined) => void;
}

export function WorkspaceBackupCard({ onExport, onImport }: WorkspaceBackupCardProps) {
  return (
    <section className="surface-card space-y-4 p-5 sm:p-6">
      <div>
        <h2 className="text-base font-semibold text-foreground">
          Sandaran &amp; Pemulihan Tetapan
        </h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Eksport group, Forum Topic, templat kapsyen dan tetapan lalai dalam format JSON.
        </p>
      </div>
      <div className="surface-card-inset flex items-start gap-2 p-2.5 text-[11px] text-muted-foreground">
        <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
        <span>Bot Token tidak disertakan dalam fail sandaran atas sebab keselamatan.</span>
      </div>
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        <Button type="button" onClick={onExport} className="min-h-[44px] flex-1">
          <Download className="h-4 w-4" />
          Eksport Sandaran (.json)
        </Button>
        <label className="inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg border border-border bg-card px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted">
          <Upload className="h-4 w-4" />
          Import Sandaran (.json)
          <input
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(event) => {
              onImport(event.target.files?.[0]);
              event.currentTarget.value = "";
            }}
          />
        </label>
      </div>
    </section>
  );
}

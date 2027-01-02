"use client";

import {
  ChevronDown,
  ChevronRight,
  File,
  FileImage,
  Folder,
  FolderOpen,
  Loader2,
  Send,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { ExtractedZipFile } from "@/lib/zip-reader";
import { formatFileSize } from "@/lib/utils";

interface ZipEntryTreeProps {
  entries: ExtractedZipFile[];
  groupedEntries: Array<[string, ExtractedZipFile[]]>;
  totalBytes: number;
  expandedFolders: Record<string, boolean>;
  busy: boolean;
  stage: "idle" | "extracting" | "sending";
  canSend: boolean;
  onToggleFolder: (folder: string) => void;
  onSend: () => void;
}

export function ZipEntryTree({
  entries,
  groupedEntries,
  totalBytes,
  expandedFolders,
  busy,
  stage,
  canSend,
  onToggleFolder,
  onSend,
}: ZipEntryTreeProps) {
  if (!entries.length) return null;

  return (
    <section className="surface-card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3.5 sm:px-5">
        <div>
          <h2 className="text-sm font-semibold text-foreground">
            3. Kandungan ZIP ({entries.length} fail)
          </h2>
          <p className="font-mono text-[11px] text-muted-foreground tabular-nums">
            {formatFileSize(totalBytes)} · {groupedEntries.length} folder ·{" "}
            {entries.filter((entry) => entry.file.type.startsWith("image/")).length} imej
          </p>
        </div>
        <Button
          onClick={onSend}
          disabled={busy || !canSend}
          className="min-h-[44px] sm:min-h-[40px]"
        >
          {busy && stage === "sending" ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Send className="h-4 w-4" />
          )}
          Hantar {entries.length} fail
        </Button>
      </div>

      <div className="max-h-96 divide-y divide-border overflow-y-auto scrollbar-thin">
        {groupedEntries.map(([folder, files]) => {
          const isExpanded = expandedFolders[folder] ?? true;
          return (
            <div key={folder}>
              <button
                type="button"
                onClick={() => onToggleFolder(folder)}
                className="flex min-h-[44px] w-full items-center gap-2 bg-muted/35 px-4 py-2 text-left text-xs font-medium text-foreground transition-colors hover:bg-muted/65 sm:px-5"
              >
                {isExpanded ? (
                  <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                )}
                {isExpanded ? (
                  <FolderOpen className="h-4 w-4 shrink-0 text-primary" />
                ) : (
                  <Folder className="h-4 w-4 shrink-0 text-muted-foreground" />
                )}
                <span className="min-w-0 flex-1 truncate font-mono">{folder}</span>
                <span className="shrink-0 rounded border border-border bg-background px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground tabular-nums">
                  {files.length}
                </span>
              </button>

              {isExpanded && (
                <div className="divide-y divide-border/60">
                  {files.map((entry, idx) => {
                    const fileName = entry.path.split("/").pop() || entry.path;
                    return (
                      <div
                        key={entry.path + idx}
                        className="flex items-center gap-2.5 py-2.5 pl-10 pr-4 text-xs sm:pl-12 sm:pr-5"
                      >
                        {entry.file.type.startsWith("image/") ? (
                          <FileImage className="h-4 w-4 shrink-0 text-primary" />
                        ) : (
                          <File className="h-4 w-4 shrink-0 text-muted-foreground" />
                        )}
                        <p className="min-w-0 flex-1 truncate text-foreground">{fileName}</p>
                        <span className="shrink-0 font-mono text-[10.5px] text-muted-foreground tabular-nums">
                          {formatFileSize(entry.file.size)}
                        </span>
                        {entry.file.size > 10 * 1024 * 1024 && (
                          <Badge variant="outline" className="shrink-0">
                            Dokumen
                          </Badge>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

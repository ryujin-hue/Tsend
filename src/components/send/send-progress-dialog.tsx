"use client";

import Link from "next/link";
import {
  AlertCircle,
  Ban,
  CheckCircle2,
  Clock,
  Loader2,
  Timer,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import type { SendJobItem } from "@/lib/local-store";
import type { LogEntry, RateLimitInfo } from "./types";

interface SendProgressDialogProps {
  open: boolean;
  sending: boolean;
  cancelRequested: boolean;
  activeJob: SendJobItem | null;
  progressPct: number;
  rateLimit: RateLimitInfo | null;
  logs: LogEntry[];
  logEndRef: React.RefObject<HTMLDivElement | null>;
  onOpenChange: (open: boolean) => void;
  onCancel: () => void;
  onClose: () => void;
}

export function SendProgressDialog({
  open,
  sending,
  cancelRequested,
  activeJob,
  progressPct,
  rateLimit,
  logs,
  logEndRef,
  onOpenChange,
  onCancel,
  onClose,
}: SendProgressDialogProps) {
  return (
    <Dialog open={open} onOpenChange={(o) => !sending && onOpenChange(o)}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {sending ? (
              <Loader2 className="h-4 w-4 animate-spin text-primary" />
            ) : activeJob?.status === "completed" ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
            ) : (
              <AlertCircle className="h-4 w-4 text-destructive" />
            )}
            {sending
              ? "Sedang menghantar..."
              : activeJob?.status === "cancelled"
              ? "Penghantaran dibatalkan"
              : "Penghantaran selesai"}
          </DialogTitle>
        </DialogHeader>

        {activeJob && (
          <div className="space-y-4">
            <div>
              <div className="mb-1.5 flex justify-between font-mono text-xs font-medium text-muted-foreground tabular-nums">
                <span>
                  {activeJob.completedSends} berjaya · {activeJob.failedSends} gagal ·{" "}
                  {Math.max(
                    0,
                    activeJob.totalSends - activeJob.completedSends - activeJob.failedSends
                  )}{" "}
                  baki
                </span>
                <span className="text-foreground">{progressPct}%</span>
              </div>
              <Progress value={progressPct} className="h-2" />
            </div>

            {rateLimit && (
              <div
                role="status"
                aria-live="polite"
                className="space-y-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-amber-800 dark:text-amber-200"
              >
                <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                  <span className="inline-flex items-center gap-1.5">
                    <Timer className="h-4 w-4 shrink-0" />
                    Had kadar Telegram (HTTP 429) — {rateLimit.target}
                  </span>
                  <span className="font-mono tabular-nums">
                    retry_after: {rateLimit.remainingSeconds}s
                  </span>
                </div>
                <Progress
                  value={
                    rateLimit.totalSeconds > 0
                      ? Math.round(
                          ((rateLimit.totalSeconds - rateLimit.remainingSeconds) /
                            rateLimit.totalSeconds) *
                            100
                        )
                      : 100
                  }
                  className="h-1.5 bg-amber-500/20"
                />
              </div>
            )}

            {(activeJob.media?.length ?? 0) > 0 && (
              <div className="max-h-40 space-y-2 overflow-y-auto rounded-lg border border-border bg-muted/35 p-2.5 scrollbar-thin">
                <p className="text-[11px] font-semibold text-foreground">
                  Media dalam batch (
                  {activeJob.media.filter((item) => item.status === "success").length}/
                  {activeJob.media.length} selesai)
                </p>
                {activeJob.media.map((item) => (
                  <div key={item.id} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="min-w-0 truncate font-medium text-foreground">
                        {item.originalName}
                      </span>
                      <span
                        className={cn(
                          "shrink-0 font-mono font-semibold tabular-nums",
                          item.status === "success"
                            ? "text-emerald-600 dark:text-emerald-400"
                            : item.status === "failed"
                            ? "text-destructive"
                            : "text-primary"
                        )}
                      >
                        {item.status === "queued" ? "menunggu" : item.status} · {item.progress}%
                      </span>
                    </div>
                    <Progress value={item.progress} className="h-1" />
                  </div>
                ))}
              </div>
            )}

            {sending && (
              <div
                className={cn(
                  "rounded-lg border px-3 py-2 text-xs",
                  cancelRequested
                    ? "border-amber-500/35 bg-amber-500/10 text-amber-800 dark:text-amber-200"
                    : "border-primary/25 bg-accent/60 text-accent-foreground"
                )}
              >
                {cancelRequested
                  ? "Pembatalan diminta. Sistem sedang menamatkan permintaan Telegram yang sudah bermula dan tidak akan memulakan batch baharu."
                  : "Anda boleh membatalkan pada bila-bila masa. Permintaan yang sudah dihantar kepada Telegram mungkin masih selesai."}
              </div>
            )}

            <div className="h-52 space-y-1.5 overflow-y-auto rounded-lg border border-border bg-[#0b1016] p-3 font-mono text-[11px] text-slate-200 scrollbar-thin">
              <div className="mb-2 flex items-center justify-between border-b border-white/10 pb-2">
                <span
                  aria-label="Tsend"
                  className="font-sans text-sm font-extrabold tracking-tight text-white"
                >
                  T<span className="text-sky-400">send</span>
                </span>
                <span className="text-[10px] tracking-wider text-slate-400">
                  LOG PENGHANTARAN
                </span>
              </div>
              {logs.length === 0 ? (
                <p className="text-slate-400">Menunggu respons daripada Telegram...</p>
              ) : (
                logs.map((line, i) => (
                  <div key={i} className="flex items-start gap-2">
                    <span className="shrink-0 text-slate-500 tabular-nums">{line.time}</span>
                    {line.status === "sent" ? (
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                    ) : line.status === "failed" ? (
                      <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" />
                    ) : (
                      <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-400" />
                    )}
                    <span className="break-all">{line.msg}</span>
                  </div>
                ))
              )}
              <div ref={logEndRef} />
            </div>

            <div className="flex justify-end gap-2">
              {sending ? (
                <Button
                  variant="outline"
                  onClick={onCancel}
                  disabled={cancelRequested}
                  className="min-h-[40px] border-destructive/35 text-destructive hover:bg-destructive/10 disabled:opacity-60"
                >
                  {cancelRequested ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Ban className="h-4 w-4" />
                  )}
                  {cancelRequested ? "Sedang membatalkan..." : "Batal Penghantaran"}
                </Button>
              ) : (
                <>
                  <Button asChild variant="outline" className="min-h-[40px]">
                    <Link href="/history">Lihat Sejarah</Link>
                  </Button>
                  <Button onClick={onClose} className="min-h-[40px]">
                    Tutup
                  </Button>
                </>
              )}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

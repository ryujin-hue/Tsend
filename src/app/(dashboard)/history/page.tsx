"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  History,
  Search,
  Download,
  CheckCircle2,
  XCircle,
  Clock,
  Eye,
  RotateCcw,
  TrendingUp,
  Send,
  Loader2,
  Ban,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn, formatDate } from "@/lib/utils";
import { toast } from "sonner";
import { getStoredBotToken } from "@/lib/client-token";
import {
  exportJobsCsv,
  getJobs,
  type SendJobItem,
} from "@/lib/local-store";
import { executeSendJob, requestCancelSendJob } from "@/lib/telegram-client";

export default function HistoryPage() {
  const [jobs, setJobs] = useState<SendJobItem[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selectedJob, setSelectedJob] = useState<SendJobItem | null>(null);
  const [retryingId, setRetryingId] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const retryingRef = useRef<string | null>(null);

  const signatureRef = useRef("");
  const load = () => {
    const next = getJobs();
    const signature = next
      .map((j) => `${j.id}:${j.updatedAt}:${j.status}:${j.completedSends}:${j.failedSends}`)
      .join("|");
    if (signature === signatureRef.current) return;
    signatureRef.current = signature;
    setJobs(next);
  };

  useEffect(() => {
    load();
    const refresh = window.setInterval(() => {
      if (!document.hidden) load();
    }, 1200);
    const onStorage = (event: StorageEvent) => { if (event.key?.startsWith("tsend_jobs")) load(); };
    const onVisible = () => { if (!document.hidden) load(); };
    window.addEventListener("storage", onStorage);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(refresh);
      window.removeEventListener("storage", onStorage);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  const handleCancel = (job: SendJobItem) => {
    if (job.status !== "processing") return;
    setCancellingId(job.id);
    requestCancelSendJob(job.id);
    toast.info("Permintaan batal dihantar. Batch yang sedang berjalan mungkin selesai dahulu.");
    window.setTimeout(() => { load(); setCancellingId(null); }, 900);
  };

  const stats = useMemo(() => {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    let sent = 0;
    let failed = 0;
    let sentToday = 0;
    for (const job of jobs) {
      for (const r of job.records) {
        if (r.status === "sent") {
          sent++;
          if (r.sentAt && new Date(r.sentAt) >= startOfToday) sentToday++;
        } else if (r.status === "failed") {
          failed++;
        }
      }
    }
    const attempts = sent + failed;
    return {
      totalSent: sent,
      sentToday,
      successRate: attempts > 0 ? Math.round((sent / attempts) * 100) : 100,
    };
  }, [jobs]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return jobs.filter((j) => {
      const matchSearch =
        !q ||
        j.id.toLowerCase().includes(q) ||
        j.records.some(
          (r) =>
            r.groupTitle.toLowerCase().includes(q) ||
            r.imageName.toLowerCase().includes(q)
        );
      const matchStatus = statusFilter === "all" || j.status === statusFilter;
      return matchSearch && matchStatus;
    });
  }, [jobs, search, statusFilter]);

  const handleExport = () => {
    if (!jobs.length) {
      toast.info("Tiada rekod untuk dieksport");
      return;
    }
    const csv = exportJobsCsv();
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "tsend-history.csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    toast.success("Sejarah berjaya dieksport (CSV)");
  };

  const handleRetry = async (job: SendJobItem) => {
    if (retryingRef.current) return;
    const token = getStoredBotToken();
    if (!token) {
      toast.error("Masukkan Telegram Bot Token anda di halaman Settings dahulu.");
      return;
    }
    retryingRef.current = job.id;
    setRetryingId(job.id);
    try {
      await executeSendJob(job, token, {
        shouldCancel: () => false,
        onlyFailed: true,
        onUpdate: (updated) => {
          load();
          if (selectedJob?.id === updated.id) setSelectedJob(updated);
        },
      });
      toast.success("Cuba semula selesai");
    } finally {
      retryingRef.current = null;
      setRetryingId(null);
      load();
    }
  };

  const badgeTone = (status: string) =>
    status === "completed" || status === "sent"
      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
      : status === "failed"
      ? "border-destructive/30 bg-destructive/10 text-destructive"
      : status === "processing"
      ? "border-primary/35 bg-accent text-accent-foreground"
      : "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300";

  return (
    <div className="space-y-5">
      {/* Studio Header */}
      <header className="flex flex-col justify-between gap-4 border-b border-border pb-5 sm:flex-row sm:items-end">
        <div>
          <span className="studio-eyebrow">Activity Center</span>
          <h1 className="mt-1.5">Sejarah Penghantaran</h1>
          <p className="mt-1 max-w-xl text-sm text-muted-foreground">
            Pantau status batch, semak log setiap media dan ulang hantar item yang gagal.
          </p>
        </div>
        <Button onClick={handleExport} variant="outline" className="min-h-[44px] shrink-0 sm:min-h-[40px]">
          <Download className="h-4 w-4" />
          Eksport CSV
        </Button>
      </header>

      {/* Summary Metrics */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {[
          {
            label: "Jumlah Berjaya",
            value: stats.totalSent,
            icon: CheckCircle2,
            tint: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
          },
          {
            label: "Dihantar Hari Ini",
            value: stats.sentToday,
            icon: Send,
            tint: "bg-primary/10 text-primary",
          },
          {
            label: "Kadar Berjaya",
            value: `${stats.successRate}%`,
            icon: TrendingUp,
            tint: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
          },
        ].map((card) => (
          <div key={card.label} className="surface-card flex items-center justify-between gap-3 p-4 sm:p-5">
            <div>
              <p className="text-xs font-medium text-muted-foreground">{card.label}</p>
              <p className="studio-kpi-value mt-1">{card.value}</p>
            </div>
            <div className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-lg", card.tint)}>
              <card.icon className="h-4 w-4" />
            </div>
          </div>
        ))}
      </div>

      {/* Filter Bar */}
      <div className="surface-card flex flex-col gap-2.5 p-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Cari group, gambar atau ID..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="bg-muted/40 pl-9"
          />
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {["all", "completed", "failed", "cancelled"].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={cn(
                "min-h-[38px] rounded-lg border px-3 text-xs font-medium capitalize transition-colors sm:min-h-[34px]",
                statusFilter === st
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground"
              )}
            >
              {st === "all" ? "Semua" : st}
            </button>
          ))}
        </div>
      </div>

      {/* Jobs List */}
      <section className="surface-card overflow-hidden">
        {filtered.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-muted/50 text-muted-foreground">
              <History className="h-5 w-5" />
            </div>
            <p className="text-sm font-semibold text-foreground">Tiada rekod sejarah</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Penghantaran yang anda buat akan dipaparkan di sini.
            </p>
          </div>
        ) : (
          <>
            {/* Mobile Cards */}
            <div className="space-y-3 p-3 md:hidden">
              {filtered.map((job) => {
                const pct = job.totalSends ? Math.round((job.completedSends / job.totalSends) * 100) : 0;
                return (
                  <article key={job.id} className="rounded-lg border border-border bg-muted/25 p-3.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-foreground">{formatDate(new Date(job.createdAt))}</p>
                        <p className="mt-0.5 truncate font-mono text-[10.5px] text-muted-foreground">{job.id}</p>
                      </div>
                      <Badge variant="outline" className={cn("shrink-0 capitalize", badgeTone(job.status))}>
                        {job.status}
                      </Badge>
                    </div>
                    <div className="mt-3 flex items-center justify-between gap-2 text-xs text-muted-foreground">
                      <span>{job.sendAsAlbum ? `Album (${job.albumSize})` : "Individu"}</span>
                      <span className="font-mono font-medium tabular-nums text-foreground">
                        {job.completedSends}/{job.totalSends} berjaya
                      </span>
                    </div>
                    <Progress value={pct} className="mt-2 h-1.5" />
                    {job.failedSends > 0 && (
                      <p className="mt-2 font-mono text-xs font-medium text-destructive">{job.failedSends} gagal</p>
                    )}
                    <div className="mt-3 flex flex-wrap justify-end gap-2">
                      {job.status === "processing" && (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={cancellingId === job.id}
                          onClick={() => handleCancel(job)}
                          className="min-h-[40px] border-destructive/35 text-xs text-destructive hover:bg-destructive/10"
                        >
                          {cancellingId === job.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Ban className="h-3.5 w-3.5" />}
                          {cancellingId === job.id ? "Membatalkan..." : "Batal / Cancel"}
                        </Button>
                      )}
                      {job.failedSends > 0 && (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={retryingId === job.id}
                          onClick={() => handleRetry(job)}
                          className="min-h-[40px] text-xs"
                        >
                          {retryingId === job.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RotateCcw className="h-3.5 w-3.5" />}
                          Cuba Semula
                        </Button>
                      )}
                      <Button size="sm" variant="ghost" onClick={() => setSelectedJob(job)} className="min-h-[40px] text-xs">
                        <Eye className="h-3.5 w-3.5" />
                        Butiran
                      </Button>
                    </div>
                  </article>
                );
              })}
            </div>

            {/* Desktop Table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-sm">
                <thead className="border-b border-border">
                  <tr>
                    <th className="px-5 py-3 text-left">Tarikh</th>
                    <th className="px-5 py-3 text-left">Mod</th>
                    <th className="px-5 py-3 text-left">Kemajuan</th>
                    <th className="px-5 py-3 text-left">Status</th>
                    <th className="px-5 py-3 text-right">Tindakan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filtered.map((job) => {
                    const pct = job.totalSends ? Math.round((job.completedSends / job.totalSends) * 100) : 0;
                    return (
                      <tr key={job.id} className="transition-colors hover:bg-muted/35">
                        <td className="whitespace-nowrap px-5 py-3.5">
                          <p className="font-medium text-foreground">{formatDate(new Date(job.createdAt))}</p>
                          <p className="max-w-[180px] truncate font-mono text-[10.5px] text-muted-foreground">
                            {job.id}
                          </p>
                        </td>
                        <td className="whitespace-nowrap px-5 py-3.5 text-xs text-muted-foreground">
                          {job.sendAsAlbum ? `Album (${job.albumSize})` : "Individu"}
                        </td>
                        <td className="min-w-[180px] px-5 py-3.5">
                          <div className="mb-1 flex justify-between font-mono text-[11px] text-muted-foreground tabular-nums">
                            <span>{job.completedSends}/{job.totalSends} berjaya</span>
                            {job.failedSends > 0 && (
                              <span className="font-medium text-destructive">{job.failedSends} gagal</span>
                            )}
                          </div>
                          <Progress value={pct} className="h-1.5" />
                        </td>
                        <td className="whitespace-nowrap px-5 py-3.5">
                          <Badge variant="outline" className={cn("capitalize", badgeTone(job.status))}>
                            {job.status}
                          </Badge>
                        </td>
                        <td className="whitespace-nowrap px-5 py-3.5 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            {job.status === "processing" && (
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={cancellingId === job.id}
                                onClick={() => handleCancel(job)}
                                className="h-8 border-destructive/35 text-xs text-destructive hover:bg-destructive/10"
                              >
                                {cancellingId === job.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Ban className="h-3.5 w-3.5" />}
                                Batal
                              </Button>
                            )}
                            {job.failedSends > 0 && (
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={retryingId === job.id}
                                onClick={() => handleRetry(job)}
                                className="h-8 text-xs"
                              >
                                {retryingId === job.id ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <RotateCcw className="h-3.5 w-3.5" />
                                )}
                                Cuba Semula
                              </Button>
                            )}
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => setSelectedJob(job)}
                              className="h-8 text-xs"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              Butiran
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      {/* Details Modal */}
      <Dialog open={Boolean(selectedJob)} onOpenChange={(o) => !o && setSelectedJob(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Butiran Penghantaran</DialogTitle>
          </DialogHeader>
          {selectedJob && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <span className="rounded border border-border bg-muted/60 px-2 py-0.5 font-mono text-foreground">
                  {selectedJob.id}
                </span>
                <span>{formatDate(new Date(selectedJob.createdAt))}</span>
                <Badge variant="outline" className={cn("capitalize", badgeTone(selectedJob.status))}>
                  {selectedJob.status}
                </Badge>
              </div>
              {selectedJob.status === "processing" && (
                <Button
                  type="button"
                  variant="destructive"
                  onClick={() => handleCancel(selectedJob)}
                  disabled={cancellingId === selectedJob.id}
                  className="min-h-[44px] w-full"
                >
                  {cancellingId === selectedJob.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Ban className="h-4 w-4" />}
                  Batal / Cancel Penghantaran
                </Button>
              )}
              <div className="max-h-80 divide-y divide-border overflow-y-auto rounded-lg border border-border scrollbar-thin">
                {selectedJob.records.map((r) => (
                  <div key={r.id} className="flex items-start justify-between gap-3 px-4 py-3 text-xs">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-foreground">{r.imageName}</p>
                      <p className="mt-0.5 truncate text-muted-foreground">
                        Ke {r.groupTitle} ({r.groupChatId})
                      </p>
                      {r.errorMessage && (
                        <p className="mt-1 text-destructive">{r.errorMessage}</p>
                      )}
                    </div>
                    <Badge variant="outline" className={cn("shrink-0 capitalize", badgeTone(r.status))}>
                      {r.status === "sent" ? (
                        <CheckCircle2 className="h-3 w-3" />
                      ) : r.status === "failed" ? (
                        <XCircle className="h-3 w-3" />
                      ) : (
                        <Clock className="h-3 w-3" />
                      )}
                      {r.status}
                    </Badge>
                  </div>
                ))}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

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
  Activity,
  Image as ImageIcon,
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

  const signatureRef = useRef("");
  const load = () => {
    const next = getJobs();
    // Skip re-render when the poll returns identical data.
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
    const token = getStoredBotToken();
    if (!token) {
      toast.error("Masukkan Telegram Bot Token anda di halaman Settings dahulu.");
      return;
    }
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
      setRetryingId(null);
      load();
    }
  };

  const badgeTone = (status: string) =>
    status === "completed" || status === "sent"
      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
      : status === "failed"
      ? "bg-rose-50 text-rose-700 border-rose-200"
      : status === "processing"
      ? "bg-sky-50 text-sky-700 border-sky-200"
      : "bg-amber-50 text-amber-700 border-amber-200";

  return (
    <div className="space-y-6">
      <div className="relative overflow-hidden rounded-2xl border border-sky-100 bg-gradient-to-br from-sky-50 via-white to-indigo-50 p-5 sm:p-6 shadow-sm">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-200 bg-white/80 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-sky-700"><Activity className="h-3 w-3" /> Activity Center</span>
          <h1 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-slate-950">
            Sejarah Penghantaran
          </h1>
          <p className="text-sm text-slate-600 mt-1 max-w-xl">
            Pantau status, semak setiap media dan batalkan tugasan yang masih berjalan.
          </p>
        </div>
        <Button onClick={handleExport} variant="outline" className="h-11 rounded-xl bg-white/90 shadow-sm">
          <Download className="h-4 w-4 mr-1.5" />
          Eksport CSV
        </Button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          { label: "Jumlah Berjaya", value: stats.totalSent, icon: CheckCircle2, tint: "bg-emerald-50 text-emerald-600" },
          { label: "Dihantar Hari Ini", value: stats.sentToday, icon: Send, tint: "bg-sky-50 text-sky-600" },
          { label: "Kadar Berjaya", value: `${stats.successRate}%`, icon: TrendingUp, tint: "bg-indigo-50 text-indigo-600" },
        ].map((card) => (
          <div key={card.label} className="surface-card p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">{card.label}</p>
              <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">{card.value}</p>
            </div>
            <div className={cn("h-10 w-10 rounded-xl flex items-center justify-center", card.tint)}>
              <card.icon className="h-5 w-5" />
            </div>
          </div>
        ))}
      </div>

      {/* Filter */}
      <div className="surface-card p-3 flex flex-col sm:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            placeholder="Cari group, gambar atau ID..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 rounded-xl bg-slate-50 border-slate-200/80"
          />
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          {["all", "completed", "failed", "cancelled"].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={cn(
                "px-3 py-1.5 rounded-lg text-xs font-medium capitalize transition-colors",
                statusFilter === st
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              )}
            >
              {st === "all" ? "Semua" : st}
            </button>
          ))}
        </div>
      </div>

      {/* Jobs Table */}
      <section className="surface-card overflow-hidden">
        {filtered.length === 0 ? (
          <div className="py-16 px-6 text-center">
            <div className="h-12 w-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
              <History className="h-5 w-5" />
            </div>
            <p className="text-sm font-semibold text-slate-900">Tiada rekod sejarah</p>
            <p className="text-xs text-slate-500 mt-1">
              Penghantaran yang anda buat akan dipaparkan di sini.
            </p>
          </div>
        ) : (
          <>
          <div className="md:hidden space-y-3 p-3">
            {filtered.map((job) => {
              const pct = job.totalSends ? Math.round((job.completedSends / job.totalSends) * 100) : 0;
              return (
                <article key={job.id} className="rounded-xl border border-slate-200/80 bg-white p-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900">{formatDate(new Date(job.createdAt))}</p>
                      <p className="mt-1 truncate font-mono text-[10px] text-slate-400">{job.id}</p>
                    </div>
                    <Badge variant="outline" className={cn("shrink-0 text-[10px] capitalize", badgeTone(job.status))}>{job.status}</Badge>
                  </div>
                  <div className="mt-3 flex items-center justify-between gap-2 text-xs text-slate-500">
                    <span>{job.sendAsAlbum ? "Album (" + job.albumSize + ")" : "Individu"}</span>
                    <span className="font-medium tabular-nums">{job.completedSends}/{job.totalSends} berjaya</span>
                  </div>
                  <Progress value={pct} className="mt-2 h-1.5" />
                  {job.failedSends > 0 && <p className="mt-2 text-xs font-medium text-rose-600">{job.failedSends} gagal</p>}
                  <div className="mt-3 flex flex-wrap justify-end gap-2">
                    {job.status === "processing" && <Button size="sm" variant="outline" disabled={cancellingId === job.id} onClick={() => handleCancel(job)} className="h-10 rounded-lg border-rose-200 text-xs text-rose-600 hover:bg-rose-50">{cancellingId === job.id ? <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" /> : <Ban className="mr-1 h-3.5 w-3.5" />}{cancellingId === job.id ? "Membatalkan..." : "Batal / Cancel"}</Button>}
                    {job.failedSends > 0 && <Button size="sm" variant="outline" disabled={retryingId === job.id} onClick={() => handleRetry(job)} className="h-10 rounded-lg text-xs">{retryingId === job.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RotateCcw className="mr-1 h-3.5 w-3.5" />}Cuba Semula</Button>}
                    <Button size="sm" variant="ghost" onClick={() => setSelectedJob(job)} className="h-10 rounded-lg text-xs"><Eye className="mr-1 h-3.5 w-3.5" />Butiran</Button>
                  </div>
                </article>
              );
            })}
          </div>
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-100 text-xs text-slate-500 font-medium">
                <tr>
                  <th className="text-left px-5 py-3">Tarikh</th>
                  <th className="text-left px-5 py-3">Mod</th>
                  <th className="text-left px-5 py-3">Kemajuan</th>
                  <th className="text-left px-5 py-3">Status</th>
                  <th className="text-right px-5 py-3">Tindakan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((job) => {
                  const pct = job.totalSends
                    ? Math.round((job.completedSends / job.totalSends) * 100)
                    : 0;
                  return (
                    <tr key={job.id} className="hover:bg-slate-50/60">
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <p className="font-medium text-slate-900">
                          {formatDate(new Date(job.createdAt))}
                        </p>
                        <p className="text-[11px] text-slate-400 font-mono truncate max-w-[160px]">
                          {job.id}
                        </p>
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap text-xs text-slate-600">
                        {job.sendAsAlbum ? `Album (${job.albumSize})` : "Individu"}
                      </td>
                      <td className="px-5 py-3.5 min-w-[180px]">
                        <div className="flex justify-between text-[11px] text-slate-500 mb-1 tabular-nums">
                          <span>
                            {job.completedSends}/{job.totalSends} berjaya
                          </span>
                          {job.failedSends > 0 && (
                            <span className="text-rose-600 font-medium">
                              {job.failedSends} gagal
                            </span>
                          )}
                        </div>
                        <Progress value={pct} className="h-1.5" />
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <Badge variant="outline" className={cn("text-[11px] capitalize", badgeTone(job.status))}>
                          {job.status}
                        </Badge>
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {job.status === "processing" && <Button size="sm" variant="outline" disabled={cancellingId === job.id} onClick={() => handleCancel(job)} className="h-8 rounded-lg border-rose-200 text-xs text-rose-600 hover:bg-rose-50">{cancellingId === job.id ? <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" /> : <Ban className="mr-1 h-3.5 w-3.5" />}Batal</Button>}
                          {job.failedSends > 0 && (
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={retryingId === job.id}
                              onClick={() => handleRetry(job)}
                              className="h-8 rounded-lg text-xs"
                            >
                              {retryingId === job.id ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <RotateCcw className="h-3.5 w-3.5 mr-1" />
                              )}
                              Cuba Semula
                            </Button>
                          )}
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setSelectedJob(job)}
                            className="h-8 rounded-lg text-xs"
                          >
                            <Eye className="h-3.5 w-3.5 mr-1" />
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
        <DialogContent className="max-w-2xl rounded-2xl">
          <DialogHeader>
            <DialogTitle>Butiran Penghantaran</DialogTitle>
          </DialogHeader>
          {selectedJob && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                <span className="font-mono bg-slate-100 px-2 py-1 rounded-md text-slate-700">
                  {selectedJob.id}
                </span>
                <span>{formatDate(new Date(selectedJob.createdAt))}</span>
                <Badge variant="outline" className={cn("capitalize", badgeTone(selectedJob.status))}>
                  {selectedJob.status}
                </Badge>
              </div>
              {selectedJob.status === "processing" && <Button type="button" onClick={() => handleCancel(selectedJob)} disabled={cancellingId === selectedJob.id} className="w-full rounded-xl bg-rose-600 text-white hover:bg-rose-700">{cancellingId === selectedJob.id ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Ban className="mr-2 h-4 w-4" />}Batal / Cancel Penghantaran</Button>}
              <div className="max-h-80 overflow-y-auto scrollbar-thin divide-y divide-slate-100 border border-slate-200/80 rounded-xl">
                {selectedJob.records.map((r) => (
                  <div key={r.id} className="px-4 py-3 flex items-start justify-between gap-3 text-xs">
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900 truncate">{r.imageName}</p>
                      <p className="text-slate-500 truncate mt-0.5">
                        Ke {r.groupTitle} ({r.groupChatId})
                      </p>
                      {r.errorMessage && (
                        <p className="text-rose-600 mt-1">{r.errorMessage}</p>
                      )}
                    </div>
                    <Badge variant="outline" className={cn("capitalize shrink-0", badgeTone(r.status))}>
                      {r.status === "sent" ? (
                        <CheckCircle2 className="h-3 w-3 mr-1" />
                      ) : r.status === "failed" ? (
                        <XCircle className="h-3 w-3 mr-1" />
                      ) : (
                        <Clock className="h-3 w-3 mr-1" />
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

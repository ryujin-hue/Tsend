"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Image as ImageIcon,
  Users,
  Send,
  TrendingUp,
  Upload,
  CheckCircle2,
  XCircle,
  Clock,
  ArrowRight,
  Bot,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn, timeAgo } from "@/lib/utils";
import { getStoredBotToken } from "@/lib/client-token";
import { getDashboardStats, type SendRecordItem } from "@/lib/local-store";

export default function DashboardPage() {
  const [stats, setStats] = useState({
    totalImages: 0,
    totalGroups: 0,
    sentToday: 0,
    successRate: 100,
    recentActivity: [] as SendRecordItem[],
  });
  const [hasToken, setHasToken] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        setHasToken(Boolean(getStoredBotToken()));
        const data = await getDashboardStats();
        setStats(data);
      } finally {
        setLoading(false);
      }
    };
    load();
    window.addEventListener("tsend:token-updated", load);
    return () => window.removeEventListener("tsend:token-updated", load);
  }, []);

  const setupSteps = [
    {
      label: "Sambung Bot Token",
      desc: "Masukkan Telegram Bot Token anda sendiri",
      done: hasToken,
      href: "/settings",
      cta: "Tetapan",
      icon: Bot,
    },
    {
      label: "Tambah Group / Channel",
      desc: "Simpan group sasaran atau kesan automatik",
      done: stats.totalGroups > 0,
      href: "/groups",
      cta: "Urus Group",
      icon: Users,
    },
    {
      label: "Muat Naik Gambar",
      desc: "Disimpan secara lokal dalam pelayar anda",
      done: stats.totalImages > 0,
      href: "/upload",
      cta: "Muat Naik",
      icon: Upload,
    },
  ];

  const completedSteps = setupSteps.filter((s) => s.done).length;

  const statCards = [
    {
      label: "Jumlah Gambar",
      value: stats.totalImages,
      icon: ImageIcon,
      tint: "bg-sky-50 text-sky-600",
    },
    {
      label: "Group Aktif",
      value: stats.totalGroups,
      icon: Users,
      tint: "bg-emerald-50 text-emerald-600",
    },
    {
      label: "Dihantar Hari Ini",
      value: stats.sentToday,
      icon: Send,
      tint: "bg-indigo-50 text-indigo-600",
    },
    {
      label: "Kadar Berjaya",
      value: `${stats.successRate}%`,
      icon: TrendingUp,
      tint: "bg-amber-50 text-amber-600",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Selamat datang ke Tsend
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Hantar gambar dan album ke group Telegram anda terus dari pelayar — tiada log masuk diperlukan.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Button asChild variant="outline" className="rounded-xl bg-white">
            <Link href="/upload">
              <Upload className="h-4 w-4 mr-2" />
              Muat Naik
            </Link>
          </Button>
          <Button
            asChild
            className="rounded-xl bg-sky-600 hover:bg-sky-700 text-white shadow-sm"
          >
            <Link href="/send">
              <Send className="h-4 w-4 mr-2" />
              Mula Hantar
            </Link>
          </Button>
        </div>
      </div>

      {/* Onboarding Checklist (shown until all 3 steps complete) */}
      {!loading && completedSteps < 3 && (
        <section className="surface-card p-5 sm:p-6">
          <div className="flex items-center justify-between gap-4 mb-4">
            <div className="flex items-center gap-2.5">
              <div className="h-8 w-8 rounded-lg bg-sky-50 text-sky-600 flex items-center justify-center">
                <Sparkles className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Persediaan pantas
                </h2>
                <p className="text-xs text-slate-500">
                  {completedSteps} daripada 3 langkah selesai
                </p>
              </div>
            </div>
            <div className="hidden sm:flex items-center gap-1.5">
              {setupSteps.map((s) => (
                <span
                  key={s.label}
                  className={cn(
                    "h-1.5 w-8 rounded-full transition-colors",
                    s.done ? "bg-sky-600" : "bg-slate-200"
                  )}
                />
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {setupSteps.map((step) => (
              <Link
                key={step.label}
                href={step.href}
                className={cn(
                  "flex items-start gap-3 p-4 rounded-xl border transition-all",
                  step.done
                    ? "bg-emerald-50/50 border-emerald-200/70"
                    : "bg-slate-50/70 border-slate-200/70 hover:bg-white hover:border-sky-300"
                )}
              >
                <div
                  className={cn(
                    "h-9 w-9 rounded-lg flex items-center justify-center shrink-0 mt-0.5",
                    step.done
                      ? "bg-emerald-600 text-white"
                      : "bg-white text-slate-600 border border-slate-200"
                  )}
                >
                  {step.done ? (
                    <CheckCircle2 className="h-4 w-4" />
                  ) : (
                    <step.icon className="h-4 w-4" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-slate-900">
                    {step.label}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">{step.desc}</p>
                  {!step.done && (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-sky-600 mt-2">
                      {step.cta}
                      <ArrowRight className="h-3 w-3" />
                    </span>
                  )}
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Stats Grid */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((card) => (
          <div
            key={card.label}
            className="surface-card p-5 flex items-start justify-between gap-3"
          >
            <div>
              <p className="text-xs font-medium text-slate-500">{card.label}</p>
              <p className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1.5 tabular-nums tracking-tight">
                {loading ? (
                  <span className="skeleton-shimmer mt-1 block h-8 w-16 rounded-lg bg-slate-200" aria-hidden="true" />
                ) : (
                  card.value
                )}
              </p>
            </div>
            <div
              className={cn(
                "h-10 w-10 rounded-xl flex items-center justify-center shrink-0",
                card.tint
              )}
            >
              <card.icon className="h-5 w-5" />
            </div>
          </div>
        ))}
      </section>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Recent Activity */}
        <section className="surface-card lg:col-span-2 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Aktiviti Terkini
              </h2>
              <p className="text-xs text-slate-500">
                Log penghantaran terakhir dalam pelayar ini
              </p>
            </div>
            <Link
              href="/history"
              className="text-xs font-medium text-sky-600 hover:text-sky-700 inline-flex items-center gap-1"
            >
              Lihat semua
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {loading ? (
            <div className="space-y-4 px-5 py-4">
              {[0, 1, 2].map((i) => (
                <div key={i} className="flex items-center gap-3">
                  <span className="skeleton-shimmer h-8 w-8 rounded-lg bg-slate-200" />
                  <span className="flex-1 space-y-2">
                    <span className="skeleton-shimmer block h-3 w-2/3 rounded bg-slate-200" />
                    <span className="skeleton-shimmer block h-3 w-1/3 rounded bg-slate-200" />
                  </span>
                </div>
              ))}
            </div>
          ) : stats.recentActivity.length === 0 ? (
            <div className="py-14 px-6 text-center">
              <div className="h-12 w-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
                <Clock className="h-5 w-5" />
              </div>
              <p className="text-sm font-medium text-slate-800">
                Belum ada rekod penghantaran
              </p>
              <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                Muat naik gambar dan pilih group sasaran di halaman Send untuk melihat rekod di sini.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {stats.recentActivity.map((item) => (
                <li
                  key={item.id}
                  className="px-5 py-3.5 flex items-center gap-3 hover:bg-slate-50/70 transition-colors"
                >
                  <div
                    className={cn(
                      "h-8 w-8 rounded-lg flex items-center justify-center shrink-0",
                      item.status === "sent"
                        ? "bg-emerald-50 text-emerald-600"
                        : item.status === "failed"
                        ? "bg-rose-50 text-rose-600"
                        : "bg-amber-50 text-amber-600"
                    )}
                  >
                    {item.status === "sent" ? (
                      <CheckCircle2 className="h-4 w-4" />
                    ) : item.status === "failed" ? (
                      <XCircle className="h-4 w-4" />
                    ) : (
                      <Clock className="h-4 w-4" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-slate-900 truncate">
                      {item.imageName}
                    </p>
                    <p className="text-xs text-slate-500 truncate">
                      Ke {item.groupTitle}
                      {item.errorMessage ? ` · ${item.errorMessage}` : ""}
                    </p>
                  </div>
                  <div className="text-right shrink-0 space-y-1">
                    <Badge
                      variant="outline"
                      className={cn(
                        "text-[11px] font-medium capitalize",
                        item.status === "sent"
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                          : item.status === "failed"
                          ? "bg-rose-50 text-rose-700 border-rose-200"
                          : "bg-amber-50 text-amber-700 border-amber-200"
                      )}
                    >
                      {item.status}
                    </Badge>
                    <p className="text-[11px] text-slate-400 tabular-nums">
                      {timeAgo(new Date(item.updatedAt))}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Quick Links & Tips */}
        <section className="surface-card p-5 flex flex-col justify-between gap-5">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 mb-3">
              Tindakan Pantas
            </h2>
            <div className="space-y-2">
              {[
                {
                  href: "/settings",
                  icon: Bot,
                  title: "Urus Bot Token",
                  desc: "Guna token bot anda sendiri",
                },
                {
                  href: "/groups",
                  icon: Users,
                  title: "Kesan Group Automatik",
                  desc: "Ambil senarai chat dari bot",
                },
                {
                  href: "/gallery",
                  icon: ImageIcon,
                  title: "Buka Gallery",
                  desc: "Edit kapsyen & pilih gambar",
                },
              ].map((action) => (
                <Link
                  key={action.href}
                  href={action.href}
                  className="flex items-center gap-3 p-3 rounded-xl hover:bg-slate-50 border border-transparent hover:border-slate-200/80 transition-colors"
                >
                  <div className="h-9 w-9 rounded-lg bg-slate-100 text-slate-600 flex items-center justify-center shrink-0">
                    <action.icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-slate-900">
                      {action.title}
                    </p>
                    <p className="text-xs text-slate-500">{action.desc}</p>
                  </div>
                  <ArrowRight className="h-4 w-4 text-slate-300 shrink-0" />
                </Link>
              ))}
            </div>
          </div>

          <div className="rounded-xl bg-sky-50/70 border border-sky-100 p-4">
            <p className="text-xs font-semibold text-sky-900">
              Privasi terjamin
            </p>
            <p className="text-xs text-sky-700/90 mt-1 leading-relaxed">
              Setiap pengguna mempunyai ruang data tersendiri (gambar, group, sejarah & token) di dalam pelayar masing-masing.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}

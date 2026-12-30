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
  Archive,
  ShieldCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { StudioItem } from "@/components/motion-primitives";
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
      index: "01",
      label: "Sambung Bot Token",
      desc: "Masukkan Telegram Bot Token anda sendiri",
      done: hasToken,
      href: "/settings",
      cta: "Tetapan",
      icon: Bot,
    },
    {
      index: "02",
      label: "Tambah Group / Channel",
      desc: "Simpan group sasaran atau kesan automatik",
      done: stats.totalGroups > 0,
      href: "/groups",
      cta: "Urus Group",
      icon: Users,
    },
    {
      index: "03",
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
      accent: "text-primary bg-primary/10",
    },
    {
      label: "Group Aktif",
      value: stats.totalGroups,
      icon: Users,
      accent: "text-emerald-600 bg-emerald-500/10 dark:text-emerald-400",
    },
    {
      label: "Dihantar Hari Ini",
      value: stats.sentToday,
      icon: Send,
      accent: "text-sky-600 bg-sky-500/10 dark:text-sky-400",
    },
    {
      label: "Kadar Berjaya",
      value: `${stats.successRate}%`,
      icon: TrendingUp,
      accent: "text-amber-600 bg-amber-500/10 dark:text-amber-400",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Studio Header */}
      <header className="flex flex-col justify-between gap-4 border-b border-border pb-5 sm:flex-row sm:items-end">
        <div className="min-w-0">
          <span className="studio-eyebrow">
            <span className={cn("h-1.5 w-1.5 rounded-full", hasToken ? "bg-emerald-500" : "bg-amber-500")} />
            {hasToken ? "Bot bersedia" : "Persediaan diperlukan"}
          </span>
          <h1 className="mt-1.5">Selamat datang ke Tsend</h1>
          <p className="mt-1 max-w-xl text-sm text-muted-foreground">
            Ruang kerja penghantaran media &amp; album ke Telegram terus dari pelayar anda — tiada log masuk diperlukan.
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <Button asChild variant="outline" className="min-h-[44px] sm:min-h-[40px]">
            <Link href="/upload">
              <Upload className="h-4 w-4" />
              Muat Naik
            </Link>
          </Button>
          <Button asChild className="min-h-[44px] sm:min-h-[40px]">
            <Link href="/send">
              <Send className="h-4 w-4" />
              Mula Hantar
            </Link>
          </Button>
        </div>
      </header>

      {/* Linear Setup Checklist */}
      {!loading && completedSteps < 3 && (
        <section className="surface-card overflow-hidden">
          <div className="flex items-center justify-between gap-4 border-b border-border px-4 py-3 sm:px-5">
            <div className="flex items-center gap-2.5">
              <span className="font-mono text-xs font-semibold text-primary tabular-nums">
                {completedSteps}/3
              </span>
              <h2 className="text-sm font-semibold text-foreground">Persediaan pantas</h2>
            </div>
            <div className="hidden items-center gap-1 sm:flex" aria-hidden="true">
              {setupSteps.map((s) => (
                <span
                  key={s.label}
                  className={cn(
                    "h-1 w-8 rounded-full transition-colors",
                    s.done ? "bg-primary" : "bg-muted"
                  )}
                />
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 divide-y divide-border md:grid-cols-3 md:divide-x md:divide-y-0">
            {setupSteps.map((step) => (
              <Link
                key={step.label}
                href={step.href}
                className={cn(
                  "group flex items-start gap-3 p-4 transition-colors sm:p-5",
                  step.done ? "bg-emerald-500/[0.04]" : "hover:bg-muted/40"
                )}
              >
                <div
                  className={cn(
                    "mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border",
                    step.done
                      ? "border-emerald-500/30 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                      : "border-border bg-muted/50 text-muted-foreground group-hover:border-primary/40 group-hover:text-primary"
                  )}
                >
                  {step.done ? <CheckCircle2 className="h-4 w-4" /> : <step.icon className="h-4 w-4" />}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[10px] text-muted-foreground">{step.index}</span>
                    <p className="truncate text-sm font-medium text-foreground">{step.label}</p>
                  </div>
                  <p className="mt-0.5 text-xs text-muted-foreground">{step.desc}</p>
                  {!step.done && (
                    <span className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-primary">
                      {step.cta}
                      <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
                    </span>
                  )}
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* KPI Strip */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {statCards.map((card, index) => (
          <StudioItem key={card.label} index={index} className="surface-card flex items-start justify-between gap-3 p-4 sm:p-5">
            <div className="min-w-0">
              <p className="truncate text-xs font-medium text-muted-foreground">{card.label}</p>
              <div className="mt-1.5">
                {loading ? (
                  <span className="skeleton-shimmer block h-7 w-14 rounded bg-muted" aria-hidden="true" />
                ) : (
                  <p className="studio-kpi-value">{card.value}</p>
                )}
              </div>
            </div>
            <div className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-lg", card.accent)}>
              <card.icon className="h-4 w-4" />
            </div>
          </StudioItem>
        ))}
      </section>

      {/* Main Studio Grid */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Recent Activity */}
        <section className="surface-card overflow-hidden lg:col-span-2">
          <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3.5 sm:px-5">
            <div>
              <h2 className="text-sm font-semibold text-foreground">Aktiviti Terkini</h2>
              <p className="text-xs text-muted-foreground">Log penghantaran terakhir dalam pelayar ini</p>
            </div>
            <Link
              href="/history"
              className="inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-md px-2 text-xs font-medium text-primary hover:bg-accent"
            >
              Lihat semua
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {loading ? (
            <div className="space-y-3 p-5">
              {[0, 1, 2].map((i) => (
                <div key={i} className="flex items-center gap-3">
                  <span className="skeleton-shimmer h-8 w-8 rounded-lg bg-muted" />
                  <span className="flex-1 space-y-1.5">
                    <span className="skeleton-shimmer block h-3 w-2/3 rounded bg-muted" />
                    <span className="skeleton-shimmer block h-3 w-1/3 rounded bg-muted" />
                  </span>
                </div>
              ))}
            </div>
          ) : stats.recentActivity.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-muted/50 text-muted-foreground">
                <Clock className="h-5 w-5" />
              </div>
              <p className="text-sm font-medium text-foreground">Belum ada rekod penghantaran</p>
              <p className="mx-auto mt-1 max-w-sm text-xs text-muted-foreground">
                Muat naik gambar dan pilih group sasaran di halaman Hantar untuk melihat log di sini.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {stats.recentActivity.map((item) => (
                <li
                  key={item.id}
                  className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/35 sm:px-5"
                >
                  <div
                    className={cn(
                      "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg",
                      item.status === "sent"
                        ? "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400"
                        : item.status === "failed"
                        ? "bg-destructive/12 text-destructive"
                        : "bg-amber-500/12 text-amber-600 dark:text-amber-400"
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
                    <p className="truncate text-sm font-medium text-foreground">{item.imageName}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      Ke {item.groupTitle}
                      {item.errorMessage ? ` · ${item.errorMessage}` : ""}
                    </p>
                  </div>
                  <div className="shrink-0 space-y-1 text-right">
                    <Badge
                      variant="outline"
                      className={cn(
                        "capitalize",
                        item.status === "sent"
                          ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                          : item.status === "failed"
                          ? "border-destructive/30 bg-destructive/10 text-destructive"
                          : "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                      )}
                    >
                      {item.status}
                    </Badge>
                    <p className="font-mono text-[10.5px] text-muted-foreground tabular-nums">
                      {timeAgo(new Date(item.updatedAt))}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Quick Actions & Privacy */}
        <section className="surface-card flex flex-col justify-between gap-4 p-4 sm:p-5">
          <div>
            <h2 className="mb-3 text-sm font-semibold text-foreground">Tindakan Pantas</h2>
            <div className="space-y-1.5">
              {[
                {
                  href: "/settings",
                  icon: Bot,
                  title: "Urus Bot Token",
                  desc: "Token disimpan lokal sahaja",
                },
                {
                  href: "/zip-studio",
                  icon: Archive,
                  title: "Buka Studio ZIP",
                  desc: "Ekstrak & hantar ke Forum Topic",
                },
                {
                  href: "/groups",
                  icon: Users,
                  title: "Kesan Group Automatik",
                  desc: "Imbas chat terkini dari bot",
                },
                {
                  href: "/gallery",
                  icon: ImageIcon,
                  title: "Buka Galeri",
                  desc: "Edit kapsyen & susun media",
                },
              ].map((action) => (
                <Link
                  key={action.href}
                  href={action.href}
                  className="group flex min-h-[48px] items-center gap-3 rounded-lg border border-transparent p-2.5 transition-colors hover:border-border hover:bg-muted/45"
                >
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-border bg-muted/60 text-muted-foreground group-hover:text-primary">
                    <action.icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-medium text-foreground">{action.title}</p>
                    <p className="truncate text-[11px] text-muted-foreground">{action.desc}</p>
                  </div>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground/50 transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
                </Link>
              ))}
            </div>
          </div>

          <div className="surface-card-inset flex items-start gap-2.5 p-3.5">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-foreground">Privasi lokal terjamin</p>
              <p className="mt-0.5 text-[11.5px] leading-relaxed text-muted-foreground">
                Media (IndexedDB), group, sejarah dan Bot Token kekal di dalam pelayar anda sahaja.
              </p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

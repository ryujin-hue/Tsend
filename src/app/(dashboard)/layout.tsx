"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MotionConfig, motion } from "framer-motion";
import {
  LayoutDashboard,
  Upload,
  Archive,
  Image as ImageIcon,
  Send,
  Users,
  History,
  Settings,
  MoreHorizontal,
  ShieldCheck,
  Bot,
  Gamepad2,
  SunMoon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { ThemeToggle } from "@/components/theme-toggle";
import { ThemeSetting } from "@/components/theme-setting";
import { STUDIO_SPRING } from "@/components/motion-primitives";
import {
  ApkHistoryIcon,
  ApkHomeIcon,
  ApkMoreIcon,
  ApkSendIcon,
  ApkUploadIcon,
} from "@/components/apk-animated-icons";
import { useIsApk } from "@/lib/apk";
import { getStoredBotToken } from "@/lib/client-token";
import { verifyBotToken } from "@/lib/telegram-client";

const navItems = [
  { name: "Papan Pemuka", href: "/", icon: LayoutDashboard, desc: "Ringkasan ruang kerja", group: "workflow" },
  { name: "Muat Naik", href: "/upload", icon: Upload, desc: "Import media ke pelayar", group: "workflow" },
  { name: "Galeri", href: "/gallery", icon: ImageIcon, desc: "Susun & pratonton media", group: "workflow" },
  { name: "Studio ZIP", href: "/zip-studio", icon: Archive, desc: "Ekstrak ZIP ke Forum Topic", group: "workflow" },
  { name: "Hantar", href: "/send", icon: Send, desc: "Hantar batch ke Telegram", group: "workflow" },
  { name: "Kumpulan", href: "/groups", icon: Users, desc: "Urus group & channel", group: "manage" },
  { name: "Sejarah", href: "/history", icon: History, desc: "Log penghantaran & retry", group: "manage" },
  { name: "Tetapan", href: "/settings", icon: Settings, desc: "Token bot & data lokal", group: "manage" },
  { name: "Arked", href: "/arcade", icon: Gamepad2, desc: "Permainan mini santai", group: "utility" },
] as const;

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const isApk = useIsApk();
  const [menuOpen, setMenuOpen] = useState(false);
  const [botIconFailed, setBotIconFailed] = useState(false);
  const [botStatus, setBotStatus] = useState<{
    checked: boolean;
    connected: boolean;
    username?: string;
  }>({ checked: false, connected: false });

  useEffect(() => {
    let cancelled = false;
    const check = async () => {
      const token = getStoredBotToken();
      if (!token) {
        if (!cancelled) setBotStatus({ checked: true, connected: false });
        return;
      }
      const res = await verifyBotToken(token);
      if (cancelled) return;
      setBotStatus({ checked: true, connected: res.connected, username: res.username });
    };
    check();
    window.addEventListener("tsend:token-updated", check);
    return () => {
      cancelled = true;
      window.removeEventListener("tsend:token-updated", check);
    };
  }, []);

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : Boolean(pathname?.startsWith(href));

  const currentNav =
    navItems.find((item) => isActive(item.href)) ?? navItems[0];

  const renderNavLink = (item: (typeof navItems)[number], onNavigate?: () => void) => {
    const active = isActive(item.href);
    return (
      <Link
        key={item.href}
        href={item.href}
        onClick={onNavigate}
        aria-current={active ? "page" : undefined}
        className={cn(
          "group relative flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium transition-colors duration-150",
          active
            ? "bg-accent text-accent-foreground"
            : "text-muted-foreground hover:bg-muted/80 hover:text-foreground"
        )}
      >
        {active && !onNavigate && (
          <motion.span
            layoutId="sidebar-active-indicator"
            transition={STUDIO_SPRING}
            className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-full bg-primary"
          />
        )}
        <item.icon
          className={cn(
            "h-4 w-4 shrink-0 transition-colors",
            active ? "text-primary" : "text-muted-foreground/75 group-hover:text-foreground"
          )}
        />
        <span className="flex-1 truncate">{item.name}</span>
      </Link>
    );
  };

  const SidebarBody = ({ onNavigate }: { onNavigate?: () => void }) => (
    <div className="tsend-sidebar flex h-full flex-col text-foreground">
      {/* Brand Lockup */}
      <div className="flex h-[60px] items-center gap-2.5 border-b border-border px-4">
        <Link
          href="/"
          onClick={onNavigate}
          className="flex items-center gap-2.5 rounded-lg focus:outline-none"
          aria-label="Tsend — Papan Pemuka"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-primary/10">
            <img
              src="/brand/tsend-app-icon.svg"
              alt=""
              decoding="async"
              className="h-8 w-8 object-contain"
            />
          </span>
          <span className="flex flex-col leading-none">
            <span className="text-sm font-bold tracking-tight text-foreground">Tsend</span>
            <span className="mt-0.5 font-mono text-[9.5px] font-medium uppercase tracking-[0.12em] text-muted-foreground">
              Media Studio
            </span>
          </span>
        </Link>
      </div>

      {/* Grouped Linear Navigation */}
      <nav aria-label="Navigasi utama" className="scrollbar-thin flex-1 space-y-5 overflow-y-auto px-2.5 py-4">
        <div className="space-y-0.5">
          <p className="px-3 pb-1.5 font-mono text-[10px] font-medium uppercase tracking-[0.1em] text-muted-foreground/70">
            Aliran Kerja
          </p>
          {navItems
            .filter((item) => item.group === "workflow")
            .map((item) => renderNavLink(item, onNavigate))}
        </div>

        <div className="space-y-0.5">
          <p className="px-3 pb-1.5 font-mono text-[10px] font-medium uppercase tracking-[0.1em] text-muted-foreground/70">
            Pengurusan
          </p>
          {navItems
            .filter((item) => item.group === "manage")
            .map((item) => renderNavLink(item, onNavigate))}
        </div>

        <div className="space-y-0.5">
          <p className="px-3 pb-1.5 font-mono text-[10px] font-medium uppercase tracking-[0.1em] text-muted-foreground/70">
            Utiliti
          </p>
          {navItems
            .filter((item) => item.group === "utility")
            .map((item) => renderNavLink(item, onNavigate))}
        </div>
      </nav>

      {/* Connection Status Footer */}
      <div className="space-y-2 border-t border-border p-3">
        <Link
          href="/settings"
          onClick={onNavigate}
          className={cn(
            "flex items-center gap-2.5 rounded-lg border p-2.5 transition-colors",
            botStatus.connected
              ? "border-emerald-500/30 bg-emerald-500/8 hover:bg-emerald-500/12"
              : "border-border bg-muted/40 hover:bg-muted/80"
          )}
        >
          <div
            className={cn(
              "relative flex h-8 w-8 shrink-0 items-center justify-center rounded-md border",
              botStatus.connected
                ? "border-emerald-500/30 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                : "border-border bg-card text-muted-foreground"
            )}
          >
            {botIconFailed ? (
              <Bot className="h-4 w-4" />
            ) : (
              <img
                src="/brand/tsend-app-icon.svg"
                alt=""
                loading="lazy"
                decoding="async"
                className="h-6 w-6 rounded object-contain"
                onError={() => setBotIconFailed(true)}
              />
            )}
            <span
              className={cn(
                "absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full ring-2 ring-card",
                botStatus.connected ? "bg-emerald-500" : "bg-amber-500"
              )}
            />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate font-mono text-xs font-medium text-foreground">
              {botStatus.connected
                ? `@${botStatus.username}`
                : botStatus.checked
                ? "Belum disambung"
                : "Menyemak..."}
            </p>
            <p className="truncate text-[10.5px] text-muted-foreground">
              {botStatus.connected ? "Token lokal aktif" : "Tetapkan Bot Token"}
            </p>
          </div>
        </Link>

        <div className="flex items-center gap-1.5 px-2 py-0.5 text-[10.5px] text-muted-foreground">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-primary" />
          <span className="truncate">Storan lokal pelayar</span>
        </div>
      </div>
    </div>
  );

  return (
    <MotionConfig reducedMotion="user">
      <div className="tsend-app flex min-h-screen overflow-x-hidden text-foreground">
        <a href="#main-content" className="tsend-skip-link">
          Langkau ke kandungan utama
        </a>

        {/* Desktop Sidebar */}
        <aside className="apk-sidebar fixed inset-y-0 left-0 z-40 hidden w-[248px] lg:block">
          <SidebarBody />
        </aside>

        {/* Main Workspace Column */}
        <div className="apk-workspace flex min-w-0 flex-1 flex-col lg:pl-[248px]">
          {/* Studio Top Bar */}
          <header className="tsend-topbar sticky top-0 z-30 flex h-[60px] items-center justify-between gap-3 px-3.5 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-2.5">
              <Link
                href="/"
                className="apk-mobile-logo flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg lg:hidden"
                aria-label="Tsend — Utama"
              >
                <img src="/brand/tsend-app-icon.svg" alt="Tsend" decoding="async" className="h-9 w-9 object-contain" />
              </Link>

              <div className="flex min-w-0 items-center gap-2">
                <p className="truncate text-sm font-semibold leading-tight text-foreground">
                  {currentNav.name}
                </p>
                <span data-apk-hide="true" className="hidden h-3.5 w-px bg-border sm:inline-block" aria-hidden="true" />
                <p data-apk-hide="true" className="hidden truncate text-xs text-muted-foreground sm:block">
                  {currentNav.desc}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <ThemeToggle />
              <Link
                href="/settings"
                data-apk-hide="true"
                className={cn(
                  "hidden h-9 items-center gap-1.5 rounded-lg border px-3 font-mono text-[11px] font-medium transition-colors sm:inline-flex",
                  botStatus.connected
                    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/15 dark:text-emerald-300"
                    : "border-amber-500/30 bg-amber-500/10 text-amber-700 hover:bg-amber-500/15 dark:text-amber-300"
                )}
              >
                <span
                  className={cn(
                    "h-1.5 w-1.5 rounded-full",
                    botStatus.connected ? "bg-emerald-500" : "bg-amber-500"
                  )}
                />
                {botStatus.connected ? `@${botStatus.username}` : "Sambung Bot"}
              </Link>

              {currentNav.href !== "/send" && (
                <Button asChild size="sm" data-apk-hide="true" className="h-9 px-3.5">
                  <Link href="/send">
                    <Send className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Hantar</span>
                  </Link>
                </Button>
              )}
            </div>
          </header>

          <main
            id="main-content"
            tabIndex={-1}
            className="tsend-main mx-auto w-full max-w-[1380px] flex-1 px-3.5 pb-[calc(5.5rem+env(safe-area-inset-bottom))] pt-5 outline-none sm:px-6 sm:pt-7 lg:px-8 lg:pb-10"
          >
            <motion.div
              key={pathname}
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
              className="min-w-0"
            >
              {children}
            </motion.div>
          </main>

          {/* Mobile / APK Fixed Bottom Navigation */}
          <nav
            aria-label="Navigasi mudah alih"
            className="apk-bottom-nav fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden"
          >
            <div className="mx-auto grid min-h-16 max-w-[820px] grid-cols-5">
              {[
                { href: "/", label: "Utama", icon: LayoutDashboard, apkIcon: ApkHomeIcon },
                { href: "/upload", label: "Muat Naik", icon: Upload, apkIcon: ApkUploadIcon },
                { href: "/send", label: "Hantar", icon: Send, apkIcon: ApkSendIcon },
                { href: "/history", label: "Sejarah", icon: History, apkIcon: ApkHistoryIcon },
              ].map((item) => {
                const active = isActive(item.href);
                const ApkIcon = item.apkIcon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "relative flex min-h-[64px] flex-col items-center justify-center gap-1 text-[10.5px] font-medium transition-colors active:scale-[0.96]",
                      active
                        ? "text-primary"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {active &&
                      (isApk ? (
                        <motion.span
                          layoutId="apk-bottom-indicator"
                          transition={STUDIO_SPRING}
                          className="absolute inset-x-3 top-0 h-[2.5px] rounded-full bg-primary"
                        />
                      ) : (
                        <span className="absolute inset-x-3 top-0 h-[2px] rounded-full bg-primary" />
                      ))}
                    {isApk ? (
                      <ApkIcon
                        active={active}
                        className={cn("h-[22px] w-[22px]", active ? "text-primary" : "text-muted-foreground")}
                      />
                    ) : (
                      <item.icon className={cn("h-5 w-5", active ? "text-primary" : "text-muted-foreground")} />
                    )}
                    <span>{item.label}</span>
                  </Link>
                );
              })}
              <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
                <SheetTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    className={cn(
                      "relative h-full min-h-[64px] flex-col items-center justify-center gap-1 rounded-none text-[10.5px] font-medium hover:bg-muted/60 hover:text-primary",
                      menuOpen ? "text-primary" : "text-muted-foreground"
                    )}
                    aria-label="Buka menu Lagi"
                  >
                    {isApk ? (
                      <ApkMoreIcon active={menuOpen} className="h-[22px] w-[22px]" />
                    ) : (
                      <MoreHorizontal className="h-5 w-5" />
                    )}
                    <span>Lagi</span>
                  </Button>
                </SheetTrigger>
                <SheetContent
                  side="bottom"
                  className="max-h-[85dvh] overflow-y-auto rounded-t-2xl border-t border-border bg-card px-4 pb-[calc(env(safe-area-inset-bottom)+1.25rem)]"
                >
                  <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-border" aria-hidden="true" />
                  <SheetTitle className="mb-0.5 text-left text-base">Menu Lagi</SheetTitle>
                  <SheetDescription className="mb-4 text-left text-xs">
                    Semua halaman Tsend dan tetapan tema.
                  </SheetDescription>
                  <nav aria-label="Menu tambahan" className="grid grid-cols-2 gap-2">
                    {navItems
                      .filter((item) =>
                        ["/gallery", "/zip-studio", "/groups", "/settings", "/arcade"].includes(item.href)
                      )
                      .map((item) => {
                        const active = isActive(item.href);
                        return (
                          <Link
                            key={item.href}
                            href={item.href}
                            onClick={() => setMenuOpen(false)}
                            aria-current={active ? "page" : undefined}
                            className={cn(
                              "flex min-h-[48px] items-center gap-2.5 rounded-lg border px-3 text-sm font-medium transition-colors",
                              active
                                ? "border-primary/40 bg-accent text-accent-foreground"
                                : "border-border bg-muted/30 text-foreground hover:bg-muted"
                            )}
                          >
                            <item.icon className="h-4 w-4 shrink-0" />
                            <span className="min-w-0 truncate">{item.name}</span>
                          </Link>
                        );
                      })}
                  </nav>
                  <div className="mt-4 space-y-2 border-t border-border pt-4">
                    <p className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                      <SunMoon className="h-3.5 w-3.5" /> Tema paparan
                    </p>
                    <ThemeSetting />
                  </div>
                </SheetContent>
              </Sheet>
            </div>
          </nav>
        </div>
      </div>
    </MotionConfig>
  );
}

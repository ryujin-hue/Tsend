"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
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
  ChevronRight,
  SunMoon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { ThemeToggle } from "@/components/theme-toggle";
import { ThemeSetting } from "@/components/theme-setting";
import { getStoredBotToken } from "@/lib/client-token";
import { verifyBotToken } from "@/lib/telegram-client";

const navItems = [
  { name: "Papan Pemuka", href: "/", icon: LayoutDashboard, desc: "Ringkasan dan persediaan" },
  { name: "Muat Naik", href: "/upload", icon: Upload, desc: "Tambah gambar ke pelayar" },
  { name: "Galeri", href: "/gallery", icon: ImageIcon, desc: "Urus koleksi media" },
  { name: "Hantar", href: "/send", icon: Send, desc: "Hantar ke kumpulan Telegram" },
  { name: "Studio ZIP", href: "/zip-studio", icon: Archive, desc: "Ekstrak ZIP dan hantar ke topik" },
  { name: "Arked", href: "/arcade", icon: Gamepad2, desc: "Permainan mini" },
  { name: "Kumpulan", href: "/groups", icon: Users, desc: "Urus kumpulan sasaran" },
  { name: "Sejarah", href: "/history", icon: History, desc: "Rekod penghantaran" },
  { name: "Tetapan", href: "/settings", icon: Settings, desc: "Token bot dan data pelayar" },
];

const primaryHrefs = ["/", "/upload", "/gallery", "/send", "/zip-studio"];

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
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
          "group flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-[background-color,color,transform,box-shadow] duration-200 active:scale-[0.98]",
          active
            ? "bg-primary/10 text-primary shadow-[inset_0_0_0_1px_hsl(var(--primary)/0.18)]"
            : "text-muted-foreground hover:bg-muted hover:text-foreground"
        )}
      >
        <item.icon
          className={cn(
            "h-[18px] w-[18px] shrink-0 transition-colors",
            active ? "text-primary" : "text-muted-foreground/70 group-hover:text-foreground"
          )}
        />
        <span className="flex-1">{item.name}</span>
        {active && <ChevronRight className="h-3.5 w-3.5 text-primary/60" />}
      </Link>
    );
  };

  const SidebarBody = ({ onNavigate }: { onNavigate?: () => void }) => (
    <div className="tsend-sidebar flex h-full flex-col text-foreground">
      {/* Brand */}
      <div className="flex h-[72px] items-center gap-3 border-b border-border px-5">
        <Link
          href="/"
          onClick={onNavigate}
          className="flex items-center gap-2.5 rounded-lg focus:outline-none"
          aria-label="Tsend — Papan Pemuka"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 to-indigo-600 text-white shadow-sm shadow-sky-500/25">
            <Send className="h-4 w-4" />
          </span>
          <span className="flex flex-col leading-none">
            <span className="text-[15px] font-bold tracking-tight text-foreground">Tsend</span>
            <span className="mt-0.5 text-[10px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
              Telegram Studio
            </span>
          </span>
        </Link>
      </div>

      {/* Navigation */}
      <nav aria-label="Navigasi utama" className="scrollbar-thin flex-1 space-y-5 overflow-y-auto px-3 py-4">
        <div className="space-y-1">
          <p className="px-3.5 pb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground/70">
            Ruang Kerja
          </p>
          {navItems.filter((item) => primaryHrefs.includes(item.href)).map((item) => renderNavLink(item, onNavigate))}
        </div>
        <div className="space-y-1">
          <p className="px-3.5 pb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground/70">
            Lain-lain
          </p>
          {navItems.filter((item) => !primaryHrefs.includes(item.href)).map((item) => renderNavLink(item, onNavigate))}
        </div>
      </nav>

      {/* Bottom status */}
      <div className="space-y-2.5 border-t border-border p-4">
        <Link
          href="/settings"
          onClick={onNavigate}
          className={cn(
            "flex items-center gap-3 rounded-xl border p-3 transition-colors",
            botStatus.connected
              ? "border-emerald-500/25 bg-emerald-500/10 hover:bg-emerald-500/15"
              : "border-border bg-muted/50 hover:bg-muted"
          )}
        >
          <div
            className={cn(
              "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg",
              botStatus.connected
                ? "bg-emerald-500 text-white"
                : "border border-border bg-card text-muted-foreground"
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
                className="h-7 w-7 rounded-md object-contain"
                onError={() => setBotIconFailed(true)}
              />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-foreground">
              {botStatus.connected
                ? `@${botStatus.username}`
                : botStatus.checked
                ? "Bot belum disambung"
                : "Menyemak bot..."}
            </p>
            <p className="truncate text-[11px] text-muted-foreground">
              {botStatus.connected ? "Token pelayar anda aktif" : "Klik untuk tambah token"}
            </p>
          </div>
        </Link>

        <div className="flex items-center gap-2 px-2.5 py-1 text-[11px] text-muted-foreground">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-primary" />
          <span>Data kekal dalam pelayar anda</span>
        </div>
      </div>
    </div>
  );

  return (
    <div className="tsend-app flex min-h-screen overflow-x-hidden text-foreground">
      <a href="#main-content" className="tsend-skip-link">
        Langkau ke kandungan utama
      </a>

      {/* Desktop Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[276px] lg:block">
        <SidebarBody />
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-[276px]">
        {/* Top Bar */}
        <header className="tsend-topbar sticky top-0 z-30 flex h-[68px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              href="/"
              className="flex shrink-0 items-center justify-center lg:hidden"
              aria-label="Tsend — Utama"
            >
              <img src="/brand/tsend-app-icon.svg" alt="Tsend" decoding="async" className="h-9 w-9 object-contain" />
            </Link>

            <div className="min-w-0">
              <p className="truncate text-[15px] font-semibold leading-tight text-foreground">
                {currentNav.name}
              </p>
              <p className="hidden truncate text-xs text-muted-foreground sm:block">
                {currentNav.desc}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
            <ThemeToggle />
            <Link
              href="/settings"
              className={cn(
                "hidden items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors sm:inline-flex",
                botStatus.connected
                  ? "border-emerald-500/25 bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/15 dark:text-emerald-300"
                  : "border-amber-500/25 bg-amber-500/10 text-amber-700 hover:bg-amber-500/15 dark:text-amber-300"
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
              <Button asChild size="sm" className="h-9 px-3.5">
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
          className="tsend-main animate-panel-in mx-auto w-full max-w-[1440px] flex-1 px-3.5 pb-[calc(5.5rem+env(safe-area-inset-bottom))] pt-5 outline-none sm:px-6 sm:pt-8 lg:px-9 lg:pb-10"
        >
          {children}
        </main>

        {/* Mobile bottom navigation */}
        <nav
          aria-label="Navigasi mudah alih"
          className="fixed inset-x-0 bottom-0 z-40 border-t border-border/80 bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden"
        >
          <div className="grid min-h-16 grid-cols-5">
            {[
              { href: "/", label: "Utama", icon: LayoutDashboard },
              { href: "/upload", label: "Muat Naik", icon: Upload },
              { href: "/send", label: "Hantar", icon: Send },
              { href: "/history", label: "Sejarah", icon: History },
            ].map((item) => {
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "mx-1 my-1 flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl text-[11px] font-medium transition-colors",
                    active
                      ? "bg-primary/10 text-primary"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  )}
                >
                  <item.icon className={cn("h-5 w-5", active ? "text-primary" : "text-muted-foreground")} />
                  {item.label}
                </Link>
              );
            })}
            <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
              <SheetTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  className="h-full min-h-16 flex-col items-center justify-center gap-1 rounded-none text-[11px] font-medium text-muted-foreground hover:bg-muted hover:text-primary"
                  aria-label="Buka menu Lagi"
                >
                  <MoreHorizontal className="h-5 w-5" />
                  Lagi
                </Button>
              </SheetTrigger>
              <SheetContent
                side="bottom"
                className="max-h-[85dvh] overflow-y-auto rounded-t-2xl px-4 pb-[calc(env(safe-area-inset-bottom)+1rem)]"
              >
                <SheetTitle className="mb-1 text-left text-base">Menu Lagi</SheetTitle>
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
                            "flex min-h-12 items-center gap-3 rounded-xl border px-3 text-sm font-medium transition-colors",
                            active
                              ? "border-primary/30 bg-primary/10 text-primary"
                              : "border-border bg-card text-foreground hover:bg-muted"
                          )}
                        >
                          <item.icon className="h-4 w-4 shrink-0" />
                          <span className="min-w-0 truncate">{item.name}</span>
                        </Link>
                      );
                    })}
                </nav>
                <div className="mt-4 space-y-2 border-t border-border pt-4">
                  <p className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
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
  );
}

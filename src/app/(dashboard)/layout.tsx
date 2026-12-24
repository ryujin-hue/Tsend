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
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger, SheetTitle } from "@/components/ui/sheet";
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

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [brandLogoFailed, setBrandLogoFailed] = useState(false);
  const [botIconFailed, setBotIconFailed] = useState(false);
  const [botStatus, setBotStatus] = useState<{
    checked: boolean;
    connected: boolean;
    username?: string;
  }>({ checked: false, connected: false });

  useEffect(() => {
    const check = async () => {
      const token = getStoredBotToken();
      if (!token) {
        setBotStatus({ checked: true, connected: false });
        return;
      }
      const res = await verifyBotToken(token);
      setBotStatus({
        checked: true,
        connected: res.connected,
        username: res.username,
      });
    };
    check();
    window.addEventListener("tsend:token-updated", check);
    return () => window.removeEventListener("tsend:token-updated", check);
  }, []);

  const currentNav =
    navItems.find((i) =>
      i.href === "/" ? pathname === "/" : pathname?.startsWith(i.href)
    ) ?? navItems[0];

  const SidebarBody = ({ onNavigate }: { onNavigate?: () => void }) => (
    <div className="flex flex-col h-full bg-[#0B1220] border-r border-slate-800/80 text-slate-100">
      {/* Brand */}
      <div className="px-5 h-[76px] flex items-center gap-3 border-b border-slate-800/80">
        <Link
          href="/"
          onClick={onNavigate}
          className="flex items-center gap-2.5 group focus:outline-none"
        >
          {brandLogoFailed ? <div className="h-9 w-9 rounded-xl bg-sky-600 text-white flex items-center justify-center shadow-sm"><Send className="h-4 w-4" /></div> : <img src="/brand/tsend-logo-light.svg" alt="Tsend" className="h-8 w-auto object-contain" onError={() => setBrandLogoFailed(true)} />}
        </Link>
      </div>

      {/* Navigation */}
      <nav aria-label="Navigasi utama" className="flex-1 px-3 py-4 space-y-1 overflow-y-auto scrollbar-thin">
        {navItems.map((item) => {
          const isActive =
            item.href === "/"
              ? pathname === "/"
              : pathname?.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              className={cn(
                "group flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-medium transition-all",
                isActive
                  ? "bg-sky-500/15 text-sky-200 ring-1 ring-inset ring-sky-400/20 shadow-[inset_3px_0_0_0_#38bdf8]"
                  : "text-slate-400 hover:bg-white/[0.06] hover:text-white"
              )}
            >
              <item.icon
                className={cn(
                  "h-[18px] w-[18px] shrink-0",
                  isActive ? "text-sky-300" : "text-slate-500 group-hover:text-slate-300"
                )}
              />
              <span className="flex-1">{item.name}</span>
              {isActive && (
                <ChevronRight className="h-3.5 w-3.5 text-sky-400" />
              )}
            </Link>
          );
        })}
      </nav>

      {/* Bottom Bot & Privacy Status */}
      <div className="p-4 border-t border-slate-800/80 space-y-2.5">
        <Link
          href="/settings"
          onClick={onNavigate}
          className={cn(
            "flex items-center gap-3 p-3 rounded-xl border transition-colors",
            botStatus.connected
              ? "bg-emerald-400/10 border-emerald-400/20 hover:bg-emerald-400/15"
              : "bg-white/[0.04] border-white/10 hover:bg-white/[0.07]"
          )}
        >
          <div
            className={cn(
              "h-9 w-9 rounded-lg flex items-center justify-center shrink-0",
              botStatus.connected
                ? "bg-emerald-500 text-white"
                : "bg-slate-800 text-slate-400 border border-slate-700"
            )}
          >
            {botIconFailed ? <Bot className="h-4 w-4" /> : <img src="/brand/tsend-app-icon.svg" alt="" className="h-7 w-7 rounded-md object-contain" onError={() => setBotIconFailed(true)} />}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-slate-100 truncate">
              {botStatus.connected
                ? `@${botStatus.username}`
                : botStatus.checked
                ? "Bot belum disambung"
                : "Menyemak bot..."}
            </p>
            <p className="text-[11px] text-slate-400 truncate">
              {botStatus.connected
                ? "Token pelayar anda aktif"
                : "Klik untuk tambah token"}
            </p>
          </div>
        </Link>

        <div className="flex items-center gap-2 px-2.5 py-1 text-[11px] text-slate-500">
          <ShieldCheck className="h-3.5 w-3.5 text-sky-600 shrink-0" />
          <span>Data kekal dalam pelayar anda</span>
        </div>
      </div>
    </div>
  );

  return (
    <div className="tsend-app min-h-screen overflow-x-hidden flex text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-[272px] fixed inset-y-0 left-0 z-40">
        <SidebarBody />
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-[272px]">
        {/* Top Bar */}
        <header className="tsend-topbar sticky top-0 z-30 h-[72px] bg-white/85 backdrop-blur-2xl border-b border-slate-200/70 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <Link href="/" className="lg:hidden flex items-center justify-center shrink-0" aria-label="Tsend — Utama">
              <img src="/brand/tsend-app-icon.svg" alt="Tsend" className="h-9 w-9 object-contain" />
            </Link>

            <div className="min-w-0">
              <p className="text-[15px] font-semibold text-slate-900 truncate leading-tight">
                {currentNav.name}
              </p>
              <p className="text-xs text-slate-500 truncate hidden sm:block">
                {currentNav.desc}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <Link
              href="/settings"
              className={cn(
                "hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-colors",
                botStatus.connected
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100/70"
                  : "bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100/70"
              )}
            >
              <span
                className={cn(
                  "h-1.5 w-1.5 rounded-full",
                  botStatus.connected ? "bg-emerald-500" : "bg-amber-500"
                )}
              />
              {botStatus.connected
                ? `@${botStatus.username}`
                : "Sambung Bot"}
            </Link>

            {currentNav.href !== "/send" && (
              <Button
                asChild
                size="sm"
                className="bg-sky-600 hover:bg-sky-700 text-white rounded-xl shadow-sm h-9 px-3.5"
              >
                <Link href="/send">
                  <Send className="h-3.5 w-3.5 mr-1.5" />
                  Hantar
                </Link>
              </Button>
            )}
          </div>
        </header>

        <main className="tsend-main flex-1 w-full max-w-[1440px] mx-auto px-3.5 sm:px-6 lg:px-9 pt-5 pb-[calc(5.5rem+env(safe-area-inset-bottom))] lg:pb-10 sm:pt-8 animate-panel-in">
          {children}
        </main>
        <nav aria-label="Navigasi mudah alih" className="lg:hidden fixed bottom-0 inset-x-0 z-40 border-t border-slate-200/80 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md">
          <div className="grid min-h-16 grid-cols-5">
            {[
              { href: "/", label: "Utama", icon: LayoutDashboard },
              { href: "/upload", label: "Muat Naik", icon: Upload },
              { href: "/send", label: "Hantar", icon: Send },
              { href: "/history", label: "Sejarah", icon: History },
            ].map((item) => {
              const active = item.href === "/" ? pathname === "/" : pathname?.startsWith(item.href);
              return (
                <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined} className={cn("mx-1 my-1 flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl text-[11px] font-medium transition-colors", active ? "bg-sky-50 text-sky-800" : "text-slate-500 hover:bg-slate-50")}>
                  <item.icon className={cn("h-5 w-5", active ? "text-sky-600" : "text-slate-400")} />
                  {item.label}
                </Link>
              );
            })}
            <Sheet>
              <SheetTrigger asChild>
                <Button type="button" variant="ghost" className="h-full min-h-16 flex flex-col items-center justify-center gap-1 rounded-none text-[11px] font-medium text-slate-500 hover:bg-slate-50 hover:text-sky-700" aria-label="Buka menu Lagi">
                  <MoreHorizontal className="h-5 w-5" />
                  Lagi
                </Button>
              </SheetTrigger>
              <SheetContent side="bottom" className="rounded-t-2xl px-4 pb-[calc(env(safe-area-inset-bottom)+1rem)]">
                <SheetTitle className="mb-3 text-left text-base">Lagi</SheetTitle>
                <nav aria-label="Menu tambahan" className="grid grid-cols-2 gap-2">
                  {navItems.filter((item) => ["/gallery", "/zip-studio", "/groups", "/settings", "/arcade"].includes(item.href)).map((item) => {
                    const active = pathname?.startsWith(item.href);
                    return (
                      <Link key={item.href} href={item.href} className={cn("flex min-h-12 items-center gap-3 rounded-xl border px-3 text-sm font-medium", active ? "border-sky-200 bg-sky-50 text-sky-700" : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50")}>
                        <item.icon className="h-4 w-4 shrink-0" />
                        <span className="min-w-0 truncate">{item.name}</span>
                      </Link>
                    );
                  })}
                </nav>
              </SheetContent>
            </Sheet>
          </div>
        </nav>
      </div>
    </div>
  );
}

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
  Menu,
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
  { name: "Dashboard", href: "/", icon: LayoutDashboard, desc: "Ringkasan dan persediaan" },
  { name: "Upload", href: "/upload", icon: Upload, desc: "Tambah gambar ke pelayar" },
  { name: "Gallery", href: "/gallery", icon: ImageIcon, desc: "Urus koleksi media" },
  { name: "Send", href: "/send", icon: Send, desc: "Hantar ke group Telegram" },
  { name: "ZIP Studio", href: "/zip-studio", icon: Archive, desc: "Ekstrak ZIP dan hantar ke Topic" },
  { name: "Arcade", href: "/arcade", icon: Gamepad2, desc: "Permainan mini" },
  { name: "Groups", href: "/groups", icon: Users, desc: "Urus group sasaran" },
  { name: "History", href: "/history", icon: History, desc: "Rekod penghantaran" },
  { name: "Settings", href: "/settings", icon: Settings, desc: "Token bot dan data pelayar" },
];

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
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
    <div className="flex flex-col h-full bg-white border-r border-slate-200/80">
      {/* Brand */}
      <div className="px-5 h-16 flex items-center gap-3 border-b border-slate-100">
        <Link
          href="/"
          onClick={onNavigate}
          className="flex items-center gap-2.5 group focus:outline-none"
        >
          <div className="h-9 w-9 rounded-xl bg-sky-600 text-white flex items-center justify-center shadow-sm transition-transform group-hover:scale-105">
            <Send className="h-4 w-4 -ml-0.5 mt-0.5" />
          </div>
          <div className="leading-tight">
            <span className="text-[17px] font-bold tracking-tight text-slate-900 block">
              Tsend
            </span>
            <span className="text-[11px] font-medium text-slate-400 block">
              Telegram Studio
            </span>
          </div>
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
                "flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors",
                isActive
                  ? "bg-sky-50 text-sky-700"
                  : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              )}
            >
              <item.icon
                className={cn(
                  "h-[18px] w-[18px] shrink-0",
                  isActive ? "text-sky-600" : "text-slate-400"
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
      <div className="p-3 border-t border-slate-100 space-y-2.5">
        <Link
          href="/settings"
          onClick={onNavigate}
          className={cn(
            "flex items-center gap-3 p-3 rounded-xl border transition-colors",
            botStatus.connected
              ? "bg-emerald-50/70 border-emerald-200/70 hover:bg-emerald-50"
              : "bg-slate-50 border-slate-200/70 hover:bg-slate-100/80"
          )}
        >
          <div
            className={cn(
              "h-9 w-9 rounded-lg flex items-center justify-center shrink-0",
              botStatus.connected
                ? "bg-emerald-600 text-white"
                : "bg-white text-slate-500 border border-slate-200"
            )}
          >
            <Bot className="h-4 w-4" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-slate-900 truncate">
              {botStatus.connected
                ? `@${botStatus.username}`
                : botStatus.checked
                ? "Bot belum disambung"
                : "Menyemak bot..."}
            </p>
            <p className="text-[11px] text-slate-500 truncate">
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
    <div className="min-h-screen flex bg-[#F6F8FB] text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 fixed inset-y-0 left-0 z-40">
        <SidebarBody />
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-64">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 h-16 bg-white/85 backdrop-blur-md border-b border-slate-200/70 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
              <SheetTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="lg:hidden shrink-0"
                  aria-label="Buka menu"
                >
                  <Menu className="h-5 w-5" />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="p-0 w-64 border-r-0">
                <SheetTitle className="sr-only">Menu navigasi</SheetTitle>
                <SidebarBody onNavigate={() => setMobileOpen(false)} />
              </SheetContent>
            </Sheet>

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

        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-24 sm:pt-8 md:pb-8 animate-panel-in">
          {children}
        </main>
        <nav aria-label="Navigasi mudah alih" className="md:hidden fixed bottom-0 inset-x-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur">
          <div className="grid grid-cols-4">
            {[
              { href: "/", label: "Dashboard", icon: LayoutDashboard },
              { href: "/upload", label: "Upload", icon: Upload },
              { href: "/send", label: "Send", icon: Send },
              { href: "/history", label: "History", icon: History },
            ].map((item) => {
              const active = item.href === "/" ? pathname === "/" : pathname?.startsWith(item.href);
              return (
                <Link key={item.href} href={item.href} className={cn("flex min-h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium", active ? "text-sky-700" : "text-slate-500")}>
                  <item.icon className={cn("h-5 w-5", active ? "text-sky-600" : "text-slate-400")} />
                  {item.label}
                </Link>
              );
            })}
          </div>
        </nav>
      </div>
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}
import {
  Bot,
  Eye,
  EyeOff,
  CheckCircle2,
  XCircle,
  Trash2,
  RefreshCw,
  HardDrive,
  ShieldCheck,
  Sliders,
  ExternalLink,
  Loader2,
  Palette,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { ThemeSetting } from "@/components/theme-setting";
import { cn, formatFileSize } from "@/lib/utils";
import { toast } from "sonner";
import {
  clearStoredBotToken,
  getStoredBotToken,
  getStoredTelegramId,
  setStoredBotToken,
  setStoredTelegramId,
} from "@/lib/client-token";
import {
  clearAllImages,
  clearJobs,
  getPreferences,
  getStorageSummary,
  saveGroups,
  savePreferences,
  exportWorkspaceBackup,
  importWorkspaceBackup,
} from "@/lib/local-store";
import { verifyBotToken, type BotInfoResponse } from "@/lib/telegram-client";

export default function SettingsPage() {
  const [tokenInput, setTokenInput] = useState("");
  const [savedToken, setSavedToken] = useState("");
  const [showToken, setShowToken] = useState(false);
  const [telegramId, setTelegramId] = useState("");
  const [botInfo, setBotInfo] = useState<BotInfoResponse>({ connected: false });
  const [checking, setChecking] = useState(false);
  const [pendingAction, setPendingAction] = useState<"images" | "history" | "reset" | null>(null);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installSupported, setInstallSupported] = useState(true);
  const [botIconFailed, setBotIconFailed] = useState(false);

  // Preferences
  const [sendAsAlbum, setSendAsAlbum] = useState(true);
  const [albumSize, setAlbumSize] = useState(10);

  // Storage summary
  const [summary, setSummary] = useState({
    imageCount: 0,
    totalBytes: 0,
    groupCount: 0,
    jobCount: 0,
  });

  const refreshSummary = async () => {
    setSummary(await getStorageSummary());
  };

  const checkToken = async (token: string) => {
    if (!token.trim()) {
      setBotInfo({ connected: false });
      return;
    }
    setChecking(true);
    try {
      const info = await verifyBotToken(token);
      setBotInfo(info);
    } finally {
      setChecking(false);
    }
  };

  useEffect(() => {
    const handleBeforeInstall = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as BeforeInstallPromptEvent);
    };
    const handleInstalled = () => {
      setInstallPrompt(null);
      setInstallSupported(false);
      toast.success("Tsend berjaya dipasang.");
    };
    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("appinstalled", handleInstalled);
    if (window.matchMedia("(display-mode: standalone)").matches) setInstallSupported(false);
    const existing = getStoredBotToken();
    setSavedToken(existing);
    setTelegramId(getStoredTelegramId());
    const prefs = getPreferences();
    setSendAsAlbum(prefs.sendAsAlbum);
    setAlbumSize(prefs.albumSize);
    refreshSummary();
    if (existing) checkToken(existing);
    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("appinstalled", handleInstalled);
    };
  }, []);

  const handleInstallPwa = async () => {
    if (!installPrompt) {
      toast.info("Jika pemasangan tidak ditawarkan, buka menu pelayar dan pilih Tambah ke Skrin Utama.");
      return;
    }
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    setInstallPrompt(null);
    if (choice.outcome === "accepted") toast.success("Permintaan pemasangan diterima.");
  };

  const handleSaveToken = async () => {
    const trimmed = tokenInput.trim();
    if (!trimmed) {
      toast.error("Sila masukkan Telegram Bot API Token anda.");
      return;
    }
    setStoredBotToken(trimmed);
    setSavedToken(trimmed);
    setTokenInput("");
    setChecking(true);
    try {
      const info = await verifyBotToken(trimmed);
      setBotInfo(info);
      if (info.connected) {
        toast.success(`Berjaya disambungkan ke @${info.username}`);
      } else {
        toast.error(info.error || "Token disimpan, tetapi pengesahan gagal.");
      }
    } finally {
      setChecking(false);
    }
  };

  const handleClearToken = () => {
    clearStoredBotToken();
    setSavedToken("");
    setTokenInput("");
    setBotInfo({ connected: false });
    toast.success("Bot token dipadam dari pelayar ini");
  };

  const handleSaveId = () => {
    setStoredTelegramId(telegramId);
    toast.success("Telegram ID disimpan secara lokal");
  };

  const handleExportBackup = () => {
    const backup = exportWorkspaceBackup();
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `tsend-workspace-backup-${new Date().toISOString().slice(0, 10)}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
    toast.success("Sandaran workspace berjaya dieksport.");
  };

  const handleImportBackup = async (file: File | undefined) => {
    if (!file) return;
    try {
      const parsed: unknown = JSON.parse(await file.text());
      importWorkspaceBackup(parsed);
      const prefs = getPreferences();
      setSendAsAlbum(prefs.sendAsAlbum);
      setAlbumSize(prefs.albumSize);
      await refreshSummary();
      toast.success("Sandaran berjaya dipulihkan. Muat semula halaman untuk menyegarkan semua paparan.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Gagal mengimport sandaran.");
    }
  };

  const handleSavePrefs = () => {
    savePreferences({ delayMs: 0, sendAsAlbum, albumSize });
    toast.success("Tetapan penghantaran disimpan");
  };

  const handleClearImages = async () => {
    await clearAllImages();
    await refreshSummary();
    toast.success("Semua gambar telah dipadam");
  };

  const handleClearHistory = async () => {
    clearJobs();
    await refreshSummary();
    toast.success("Semua sejarah telah dipadam");
  };

  const handleResetAll = async () => {
    await clearAllImages();
    clearJobs();
    saveGroups([]);
    clearStoredBotToken();
    setStoredTelegramId("");
    setSavedToken("");
    setTelegramId("");
    setBotInfo({ connected: false });
    await refreshSummary();
    toast.success("Semua data pelayar telah diset semula");
  };

  const confirmPendingAction = async () => {
    const action = pendingAction;
    setPendingAction(null);
    if (action === "images") await handleClearImages();
    else if (action === "history") await handleClearHistory();
    else if (action === "reset") await handleResetAll();
  };

  return (
    <div className="space-y-6">
      <AlertDialog open={pendingAction !== null} onOpenChange={(isOpen) => !isOpen && setPendingAction(null)}>
        <AlertDialogContent><AlertDialogHeader>
          <AlertDialogTitle>{pendingAction === "images" ? "Padam semua gambar?" : pendingAction === "history" ? "Padam semua sejarah?" : "Set semula semua data pelayar?"}</AlertDialogTitle>
          <AlertDialogDescription>{pendingAction === "images" ? "Semua gambar dalam storan tempatan pelayar ini akan dipadam. Mesej Telegram tidak terjejas." : pendingAction === "history" ? "Semua rekod sejarah penghantaran tempatan akan dipadam." : "Semua gambar, group, sejarah, token bot dan Telegram ID yang disimpan dalam pelayar ini akan dipadam. Tindakan ini tidak boleh dibuat asal."}</AlertDialogDescription>
        </AlertDialogHeader><AlertDialogFooter>
          <AlertDialogCancel>Batal</AlertDialogCancel>
          <AlertDialogAction onClick={(event) => { event.preventDefault(); void confirmPendingAction(); }} className="bg-rose-600 hover:bg-rose-700 text-white">Sahkan pemadaman</AlertDialogAction>
        </AlertDialogFooter></AlertDialogContent>
      </AlertDialog>
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Tetapan
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Urus Telegram Bot Token anda sendiri, pilihan penghantaran dan storan pelayar.
        </p>
      </div>

      <section className="surface-card flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div><h2 className="text-sm font-semibold text-slate-900">Aplikasi Tsend</h2><p className="mt-1 text-xs text-slate-500">Pasang Tsend pada peranti untuk akses seperti aplikasi.</p></div>
        <Button type="button" onClick={() => { void handleInstallPwa(); }} disabled={!installSupported} className="rounded-xl bg-sky-600 text-white hover:bg-sky-700">Pasang Aplikasi (Install PWA)</Button>
      </section>

      <section className="surface-card p-5 space-y-3">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center">
            <Palette className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Penampilan</h2>
            <p className="mt-0.5 text-xs text-slate-500">Pilih tema cerah, gelap atau ikut tetapan sistem peranti anda.</p>
          </div>
        </div>
        <ThemeSetting />
      </section>

      <section className="surface-card p-5 space-y-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">Sandaran & Pemulihan Tetapan</h2>
          <p className="text-xs text-slate-500 mt-1">Eksport group, Forum Topic, templat kapsyen dan tetapan lalai. Bot Token tidak disertakan.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" onClick={handleExportBackup} className="rounded-xl bg-sky-600 text-white hover:bg-sky-700">Eksport Sandaran (.json)</Button>
          <label className="inline-flex cursor-pointer items-center rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
            Import Sandaran (.json)
            <input type="file" accept="application/json,.json" className="hidden" onChange={(event) => { void handleImportBackup(event.target.files?.[0]); event.currentTarget.value = ""; }} />
          </label>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 space-y-5">
          {/* Telegram Bot Card */}
          <section className="surface-card p-6 space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center">
                  {botIconFailed ? <Bot className="h-5 w-5" /> : <img src="/brand/tsend-app-icon.svg" alt="" loading="lazy" decoding="async" className="h-8 w-8 rounded-lg object-contain" onError={() => setBotIconFailed(true)} />}
                </div>
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Telegram Bot Token Anda
                  </h2>
                  <p className="text-xs text-slate-500">
                    Setiap pengguna guna token bot masing-masing.
                  </p>
                </div>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => checkToken(savedToken)}
                disabled={!savedToken || checking}
                className="rounded-xl"
                aria-label="Semak sambungan bot"
              >
                <RefreshCw className={cn("h-4 w-4 text-slate-500", checking && "animate-spin")} />
              </Button>
            </div>

            {/* Live Status */}
            <div
              className={cn(
                "flex items-center justify-between gap-3 p-4 rounded-xl border",
                botInfo.connected
                  ? "bg-emerald-50/70 border-emerald-200/80"
                  : "bg-slate-50 border-slate-200/80"
              )}
            >
              <div className="flex items-center gap-3 min-w-0">
                {checking ? (
                  <Loader2 className="h-5 w-5 animate-spin text-sky-600 shrink-0" />
                ) : botInfo.connected ? (
                  <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
                ) : (
                  <XCircle className="h-5 w-5 text-slate-400 shrink-0" />
                )}
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 truncate">
                    {botInfo.connected
                      ? `@${botInfo.username}`
                      : savedToken
                      ? "Tidak dapat disambungkan"
                      : "Belum disambungkan"}
                  </p>
                  <p className="text-xs text-slate-500 truncate">
                    {botInfo.connected
                      ? botInfo.firstName || "Bot sedia digunakan"
                      : botInfo.error || "Dapatkan token daripada @BotFather di Telegram"}
                  </p>
                </div>
              </div>
              <Badge
                variant="outline"
                className={cn(
                  "text-[11px] shrink-0",
                  botInfo.connected
                    ? "bg-emerald-100 text-emerald-800 border-emerald-200"
                    : "bg-white text-slate-600 border-slate-200"
                )}
              >
                {botInfo.connected ? "Aktif" : "Offline"}
              </Badge>
            </div>

            {/* Token Input */}
            <div className="space-y-2">
              <label htmlFor="bot-token-input" className="text-xs font-medium text-slate-700">
                Bot API Token {savedToken ? "(kemas kini token baharu)" : ""}
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1">
                  <Input
                    id="bot-token-input"
                    name="bot-token"
                    autoComplete="off"
                    spellCheck={false}
                    type={showToken ? "text" : "password"}
                    placeholder="123456789:AAH..."
                    value={tokenInput}
                    onChange={(e) => setTokenInput(e.target.value)}
                    className="pr-10 rounded-xl font-mono text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowToken((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    aria-label={showToken ? "Sembunyikan token" : "Tunjukkan token"}
                  >
                    {showToken ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                <Button
                  onClick={handleSaveToken}
                  disabled={checking}
                  className="rounded-xl bg-sky-600 hover:bg-sky-700 text-white shrink-0"
                >
                  Simpan & Semak
                </Button>
                {savedToken && (
                  <Button
                    variant="outline"
                    onClick={handleClearToken}
                    className="rounded-xl text-rose-600 border-rose-200 hover:bg-rose-50 shrink-0"
                  >
                    Padam
                  </Button>
                )}
              </div>
              <p className="text-xs text-slate-500 flex items-center gap-1.5 pt-0.5">
                <ShieldCheck className="h-3.5 w-3.5 text-sky-600 shrink-0" />
                Token hanya disimpan dalam <code className="font-mono text-[11px]">localStorage</code> pelayar anda dan tidak pernah dikongsi dengan pengguna lain.
              </p>
            </div>

            {/* Telegram ID */}
            <div className="space-y-2 pt-3 border-t border-slate-100">
              <label htmlFor="telegram-id-input" className="text-xs font-medium text-slate-700">
                Telegram ID Anda (pilihan)
              </label>
              <div className="flex gap-2">
                <Input
                  id="telegram-id-input"
                  name="telegram-id"
                  inputMode="numeric"
                  placeholder="Contoh: 123456789"
                  value={telegramId}
                  onChange={(e) => setTelegramId(e.target.value)}
                  className="rounded-xl font-mono text-sm"
                />
                <Button onClick={handleSaveId} variant="outline" className="rounded-xl shrink-0">
                  Simpan
                </Button>
              </div>
            </div>
          </section>

          {/* Defaults Card */}
          <section className="surface-card p-6 space-y-5">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center">
                <Sliders className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Tetapan Lalai Penghantaran
                </h2>
                <p className="text-xs text-slate-500">
                  Telegram menentukan tempoh menunggu apabila had kadar dicapai.
                </p>
              </div>
            </div>

            <div className="space-y-4">
              <div className="flex items-center justify-between p-4 rounded-xl bg-slate-50 border border-slate-200/70">
                <div>
                  <p className="text-sm font-medium text-slate-900">Mod Album secara lalai</p>
                  <p className="text-xs text-slate-500">Hantar beberapa gambar dalam 1 mesej</p>
                </div>
                <div className="flex shrink-0 items-center gap-2.5">
                  <span className={cn("text-xs font-semibold", sendAsAlbum ? "text-sky-700" : "text-slate-500")}>{sendAsAlbum ? "Aktif" : "Tidak aktif"}</span>
                  <Switch checked={sendAsAlbum} onCheckedChange={setSendAsAlbum} aria-label="Mod Album secara lalai" />
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-slate-700">Saiz Album Lalai</span>
                  <span className="font-semibold text-sky-700 tabular-nums">{albumSize} gambar</span>
                </div>
                <Slider min={2} max={10} step={1} value={[albumSize]} onValueChange={([v]) => setAlbumSize(v)} />
              </div>

            </div>

            <Button onClick={handleSavePrefs} className="w-full rounded-xl bg-slate-900 hover:bg-slate-800 text-white">
              Simpan Tetapan Lalai
            </Button>
          </section>
        </div>

        {/* Right Column: Storage & Attribution */}
        <div className="lg:col-span-5 space-y-5">
          <section className="surface-card p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center">
                <HardDrive className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Storan Pelayar Anda
                </h2>
                <p className="text-xs text-slate-500">
                  Data peribadi diasingkan pada peranti ini.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/70">
                <span className="text-slate-500 block">Gambar</span>
                <span className="text-lg font-bold text-slate-900 tabular-nums">{summary.imageCount}</span>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/70">
                <span className="text-slate-500 block">Saiz Media</span>
                <span className="text-lg font-bold text-slate-900 tabular-nums">
                  {formatFileSize(summary.totalBytes)}
                </span>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/70">
                <span className="text-slate-500 block">Group</span>
                <span className="text-lg font-bold text-slate-900 tabular-nums">{summary.groupCount}</span>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/70">
                <span className="text-slate-500 block">Rekod Sejarah</span>
                <span className="text-lg font-bold text-slate-900 tabular-nums">{summary.jobCount}</span>
              </div>
            </div>

            <div className="space-y-2 pt-2">
              <Button
                variant="outline"
                onClick={() => setPendingAction("images")}
                className="w-full justify-start rounded-xl text-rose-600 border-rose-200 hover:bg-rose-50"
              >
                <Trash2 className="h-4 w-4 mr-2" />
                Padam Semua Gambar
              </Button>
              <Button
                variant="outline"
                onClick={() => setPendingAction("history")}
                className="w-full justify-start rounded-xl text-rose-600 border-rose-200 hover:bg-rose-50"
              >
                <Trash2 className="h-4 w-4 mr-2" />
                Padam Semua Sejarah
              </Button>
              <Button
                variant="ghost"
                onClick={() => setPendingAction("reset")}
                className="w-full justify-start rounded-xl text-slate-500 hover:text-rose-700 hover:bg-rose-50"
              >
                Set Semula Semua Data Pelayar
              </Button>
            </div>
          </section>

          <section className="surface-card p-6 space-y-2">
            <h2 className="text-sm font-semibold text-slate-900">Kredit & Sumber</h2>
            <p className="text-xs text-slate-500 leading-relaxed">
              Berdasarkan repositori asal oleh <strong className="text-slate-800">ryujin-hue</strong>. Dihoskan sedia untuk Cloudflare Pages tanpa authentication.
            </p>
            <a
              href="https://github.com/ryujin-hue/TLSEND"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-600 hover:text-sky-700 pt-1"
            >
              ryujin-hue/TLSEND
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </section>
        </div>
      </div>
    </div>
  );
}

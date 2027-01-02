"use client";

import { useEffect, useState } from "react";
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
  Download,
  Upload,
  Smartphone,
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
  getTokenStorageMode,
  isValidBotTokenFormat,
  maskBotToken,
  setStoredBotToken,
  setStoredTelegramId,
  setTokenStorageMode,
  type TokenStorageMode,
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

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

export default function SettingsPage() {
  const [tokenInput, setTokenInput] = useState("");
  const [savedToken, setSavedToken] = useState("");
  const [tokenMode, setTokenMode] = useState<TokenStorageMode>("local");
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
    setTokenMode(getTokenStorageMode());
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
    if (!isValidBotTokenFormat(trimmed)) {
      toast.error("Format Bot Token tidak sah. Contoh: 123456789:AAH...");
      return;
    }
    setStoredBotToken(trimmed, tokenMode);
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

  const handleToggleTokenMode = (sessionOnly: boolean) => {
    const nextMode: TokenStorageMode = sessionOnly ? "session" : "local";
    setTokenMode(nextMode);
    setTokenStorageMode(nextMode);
    toast.success(
      sessionOnly
        ? "Token akan dipadam automatik apabila tab/aplikasi ditutup."
        : "Token disimpan secara kekal dalam pelayar ini."
    );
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
    if (file.size > 2 * 1024 * 1024) {
      toast.error("Fail sandaran terlalu besar (maksimum 2MB).");
      return;
    }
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
    <div className="space-y-5">
      <AlertDialog open={pendingAction !== null} onOpenChange={(isOpen) => !isOpen && setPendingAction(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {pendingAction === "images"
                ? "Padam semua gambar?"
                : pendingAction === "history"
                ? "Padam semua sejarah?"
                : "Set semula semua data pelayar?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {pendingAction === "images"
                ? "Semua gambar dalam storan tempatan pelayar ini akan dipadam. Mesej Telegram tidak terjejas."
                : pendingAction === "history"
                ? "Semua rekod sejarah penghantaran tempatan akan dipadam."
                : "Semua gambar, group, sejarah, token bot dan Telegram ID yang disimpan dalam pelayar ini akan dipadam. Tindakan ini tidak boleh dibuat asal."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction
              onClick={(event) => { event.preventDefault(); void confirmPendingAction(); }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Sahkan pemadaman
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Studio Header */}
      <header className="border-b border-border pb-5">
        <span className="studio-eyebrow">Konfigurasi Lokal</span>
        <h1 className="mt-1.5">Tetapan</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Urus Telegram Bot Token anda sendiri, tema paparan, sandaran workspace dan storan pelayar.
        </p>
      </header>

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
        {/* Left Column */}
        <div className="space-y-5 lg:col-span-7">
          {/* Telegram Bot Token Card */}
          <section className="surface-card space-y-5 p-5 sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-primary/25 bg-primary/10 text-primary">
                  {botIconFailed ? (
                    <Bot className="h-5 w-5" />
                  ) : (
                    <img
                      src="/brand/tsend-app-icon.svg"
                      alt=""
                      loading="lazy"
                      decoding="async"
                      className="h-8 w-8 rounded object-contain"
                      onError={() => setBotIconFailed(true)}
                    />
                  )}
                </div>
                <div>
                  <h2 className="text-base font-semibold text-foreground">Telegram Bot Token Anda</h2>
                  <p className="text-xs text-muted-foreground">Setiap pengguna menggunakan token bot masing-masing.</p>
                </div>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => checkToken(savedToken)}
                disabled={!savedToken || checking}
                className="h-10 w-10 shrink-0"
                aria-label="Semak sambungan bot"
              >
                <RefreshCw className={cn("h-4 w-4 text-muted-foreground", checking && "animate-spin")} />
              </Button>
            </div>

            {/* Live Status Banner */}
            <div
              className={cn(
                "flex items-center justify-between gap-3 rounded-lg border p-3.5",
                botInfo.connected
                  ? "border-emerald-500/30 bg-emerald-500/[0.08]"
                  : "border-border bg-muted/40"
              )}
            >
              <div className="flex min-w-0 items-center gap-3">
                {checking ? (
                  <Loader2 className="h-5 w-5 shrink-0 animate-spin text-primary" />
                ) : botInfo.connected ? (
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-500" />
                ) : (
                  <XCircle className="h-5 w-5 shrink-0 text-muted-foreground" />
                )}
                <div className="min-w-0">
                  <p className="truncate font-mono text-sm font-semibold text-foreground">
                    {botInfo.connected
                      ? `@${botInfo.username}`
                      : savedToken
                      ? "Tidak dapat disambungkan"
                      : "Belum disambungkan"}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {botInfo.connected
                      ? botInfo.firstName || "Bot sedia digunakan"
                      : botInfo.error || "Dapatkan token daripada @BotFather di Telegram"}
                  </p>
                </div>
              </div>
              <Badge
                variant="outline"
                className={cn(
                  "shrink-0 font-mono",
                  botInfo.connected
                    ? "border-emerald-500/30 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                    : "border-border bg-card text-muted-foreground"
                )}
              >
                {botInfo.connected ? "Aktif" : "Offline"}
              </Badge>
            </div>

            {/* Token Input */}
            <div className="space-y-2">
              <label htmlFor="bot-token-input" className="text-xs font-medium text-foreground">
                Bot API Token {savedToken ? "(kemas kini token baharu)" : ""}
              </label>
              <div className="flex flex-col gap-2 sm:flex-row">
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
                    className="pr-11 font-mono text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowToken((v) => !v)}
                    className="absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:text-foreground"
                    aria-label={showToken ? "Sembunyikan token" : "Tunjukkan token"}
                  >
                    {showToken ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                <Button onClick={handleSaveToken} disabled={checking} className="min-h-[44px] shrink-0 sm:min-h-[40px]">
                  Simpan &amp; Semak
                </Button>
                {savedToken && (
                  <Button
                    variant="outline"
                    onClick={handleClearToken}
                    className="min-h-[44px] shrink-0 border-destructive/30 text-destructive hover:bg-destructive/10 hover:text-destructive sm:min-h-[40px]"
                  >
                    Padam
                  </Button>
                )}
              </div>
              <p className="flex items-start gap-1.5 pt-0.5 text-xs text-muted-foreground">
                <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                <span>
                  Token hanya disimpan dalam{" "}
                  <code className="rounded bg-muted px-1 font-mono text-[11px]">
                    {tokenMode === "session" ? "sessionStorage" : "localStorage"}
                  </code>{" "}
                  pelayar anda dan tidak pernah dikongsi.
                  {savedToken && (
                    <span className="ml-1 inline-block font-mono text-[11px] text-foreground/80">
                      ({maskBotToken(savedToken)})
                    </span>
                  )}
                </span>
              </p>
              <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-muted/30 p-3">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-foreground">Mod sesi sahaja (lebih selamat)</p>
                  <p className="text-[11px] text-muted-foreground">
                    Simpan token dalam sessionStorage supaya dipadam automatik apabila tab ditutup.
                  </p>
                </div>
                <Switch
                  checked={tokenMode === "session"}
                  onCheckedChange={handleToggleTokenMode}
                  aria-label="Mod sesi sahaja untuk Bot Token"
                />
              </div>
            </div>

            {/* Telegram ID */}
            <div className="space-y-2 border-t border-border pt-4">
              <label htmlFor="telegram-id-input" className="text-xs font-medium text-foreground">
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
                  className="font-mono text-sm"
                />
                <Button onClick={handleSaveId} variant="outline" className="min-h-[44px] shrink-0 sm:min-h-[40px]">
                  Simpan
                </Button>
              </div>
            </div>
          </section>

          {/* Defaults Card */}
          <section className="surface-card space-y-5 p-5 sm:p-6">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border bg-muted/60 text-muted-foreground">
                <Sliders className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-foreground">Tetapan Lalai Penghantaran</h2>
                <p className="text-xs text-muted-foreground">
                  Telegram menentukan tempoh menunggu apabila had kadar dicapai.
                </p>
              </div>
            </div>

            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-muted/35 p-3.5">
                <div>
                  <p className="text-sm font-medium text-foreground">Mod Album secara lalai</p>
                  <p className="text-xs text-muted-foreground">Hantar beberapa gambar dalam 1 mesej</p>
                </div>
                <div className="flex shrink-0 items-center gap-2.5">
                  <span className={cn("font-mono text-xs font-medium", sendAsAlbum ? "text-primary" : "text-muted-foreground")}>
                    {sendAsAlbum ? "Aktif" : "Mati"}
                  </span>
                  <Switch checked={sendAsAlbum} onCheckedChange={setSendAsAlbum} aria-label="Mod Album secara lalai" />
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-foreground">Saiz Album Lalai</span>
                  <span className="font-mono font-semibold text-primary tabular-nums">{albumSize} gambar</span>
                </div>
                <Slider min={2} max={10} step={1} value={[albumSize]} onValueChange={([v]) => setAlbumSize(v)} />
              </div>
            </div>

            <Button onClick={handleSavePrefs} variant="secondary" className="min-h-[44px] w-full font-semibold">
              Simpan Tetapan Lalai
            </Button>
          </section>

          {/* Appearance Card */}
          <section className="surface-card space-y-4 p-5 sm:p-6">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border bg-muted/60 text-muted-foreground">
                <Palette className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-foreground">Penampilan</h2>
                <p className="text-xs text-muted-foreground">
                  Pilih tema cerah, gelap atau ikut tetapan sistem peranti anda.
                </p>
              </div>
            </div>
            <ThemeSetting />
          </section>
        </div>

        {/* Right Column: Backup, PWA, Storage, Credits */}
        <div className="space-y-5 lg:col-span-5">
          {/* JSON Workspace Backup Card */}
          <section className="surface-card space-y-4 p-5 sm:p-6">
            <div>
              <h2 className="text-base font-semibold text-foreground">Sandaran &amp; Pemulihan Tetapan</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Eksport group, Forum Topic, templat kapsyen dan tetapan lalai dalam format JSON.
              </p>
            </div>
            <div className="surface-card-inset flex items-start gap-2 p-2.5 text-[11px] text-muted-foreground">
              <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
              <span>Bot Token tidak disertakan dalam fail sandaran atas sebab keselamatan.</span>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
              <Button type="button" onClick={handleExportBackup} className="min-h-[44px] flex-1">
                <Download className="h-4 w-4" />
                Eksport Sandaran (.json)
              </Button>
              <label className="inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg border border-border bg-card px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted">
                <Upload className="h-4 w-4" />
                Import Sandaran (.json)
                <input
                  type="file"
                  accept="application/json,.json"
                  className="hidden"
                  onChange={(event) => {
                    void handleImportBackup(event.target.files?.[0]);
                    event.currentTarget.value = "";
                  }}
                />
              </label>
            </div>
          </section>

          {/* PWA Install Card (hidden in native APK mode) */}
          <section data-apk-hide="true" className="surface-card flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border bg-muted/60 text-muted-foreground">
                <Smartphone className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-foreground">Aplikasi Tsend</h2>
                <p className="mt-0.5 text-xs text-muted-foreground">Pasang untuk akses seperti aplikasi.</p>
              </div>
            </div>
            <Button
              type="button"
              variant="outline"
              onClick={() => { void handleInstallPwa(); }}
              disabled={!installSupported}
              className="min-h-[44px] shrink-0"
            >
              Pasang Aplikasi (Install PWA)
            </Button>
          </section>

          {/* Storage Summary & Danger Zone */}
          <section className="surface-card space-y-4 p-5 sm:p-6">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border bg-muted/60 text-muted-foreground">
                <HardDrive className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-foreground">Storan Pelayar Anda</h2>
                <p className="text-xs text-muted-foreground">Data peribadi diasingkan pada peranti ini.</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="rounded-lg border border-border bg-muted/35 p-3">
                <span className="block text-muted-foreground">Gambar</span>
                <span className="mt-0.5 block font-mono text-lg font-semibold text-foreground tabular-nums">
                  {summary.imageCount}
                </span>
              </div>
              <div className="rounded-lg border border-border bg-muted/35 p-3">
                <span className="block text-muted-foreground">Saiz Media</span>
                <span className="mt-0.5 block font-mono text-lg font-semibold text-foreground tabular-nums">
                  {formatFileSize(summary.totalBytes)}
                </span>
              </div>
              <div className="rounded-lg border border-border bg-muted/35 p-3">
                <span className="block text-muted-foreground">Group</span>
                <span className="mt-0.5 block font-mono text-lg font-semibold text-foreground tabular-nums">
                  {summary.groupCount}
                </span>
              </div>
              <div className="rounded-lg border border-border bg-muted/35 p-3">
                <span className="block text-muted-foreground">Rekod Sejarah</span>
                <span className="mt-0.5 block font-mono text-lg font-semibold text-foreground tabular-nums">
                  {summary.jobCount}
                </span>
              </div>
            </div>

            <div className="space-y-2 border-t border-border pt-3">
              <Button
                variant="outline"
                onClick={() => setPendingAction("images")}
                className="min-h-[44px] w-full justify-start border-destructive/30 text-destructive hover:bg-destructive/10 hover:text-destructive"
              >
                <Trash2 className="h-4 w-4" />
                Padam Semua Gambar
              </Button>
              <Button
                variant="outline"
                onClick={() => setPendingAction("history")}
                className="min-h-[44px] w-full justify-start border-destructive/30 text-destructive hover:bg-destructive/10 hover:text-destructive"
              >
                <Trash2 className="h-4 w-4" />
                Padam Semua Sejarah
              </Button>
              <Button
                variant="ghost"
                onClick={() => setPendingAction("reset")}
                className="min-h-[44px] w-full justify-start text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
              >
                Set Semula Semua Data Pelayar
              </Button>
            </div>
          </section>

          {/* Credits & License (text wordmark, no SVG logo) */}
          <section className="surface-card space-y-4 p-5">
            <div className="flex items-start justify-between gap-3 border-b border-border pb-3">
              <div>
                <p
                  aria-label="Tsend"
                  className="font-sans text-xl font-extrabold leading-none tracking-tight text-foreground"
                >
                  T<span className="text-primary">send</span>
                </p>
                <p className="mt-1 font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
                  Kredit &amp; Sumber
                </p>
              </div>
              <a
                href="https://github.com/ryujin-hue/Tsend/blob/main/LICENSE"
                target="_blank"
                rel="noreferrer"
                className="shrink-0"
              >
                <Badge variant="outline" className="font-mono text-[10.5px] transition-colors hover:border-primary/40 hover:text-primary">
                  MIT License
                </Badge>
              </a>
            </div>

            <p className="text-xs leading-relaxed text-muted-foreground">
              Dibina oleh <strong className="text-foreground">ryujin-hue</strong> di bawah{" "}
              <a
                href="https://github.com/ryujin-hue/Tsend/blob/main/LICENSE"
                target="_blank"
                rel="noreferrer"
                className="font-medium text-primary hover:underline"
              >
                Lesen MIT
              </a>
              . Dihoskan sedia untuk Cloudflare Pages &amp; Android APK tanpa authentication.
            </p>

            <ul className="space-y-1.5 text-xs">
              {[
                { label: "Repositori utama", text: "ryujin-hue/Tsend", href: "https://github.com/ryujin-hue/Tsend" },
                { label: "Rujukan asal", text: "Kenza2233/MSDT", href: "https://github.com/Kenza2233/MSDT" },
                { label: "Projek berkaitan", text: "ryujin-hue/TLSEND", href: "https://github.com/ryujin-hue/TLSEND" },
                { label: "Tulisan tangan", text: "akzhy/Vara", href: "https://github.com/akzhy/Vara" },
              ].map((item) => (
                <li key={item.href} className="flex items-center justify-between gap-2 rounded-md border border-border/70 bg-muted/30 px-2.5 py-1.5">
                  <span className="text-muted-foreground">{item.label}</span>
                  <a
                    href={item.href}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-mono text-[11px] font-medium text-primary hover:underline"
                  >
                    {item.text}
                    <ExternalLink className="h-3 w-3 shrink-0" />
                  </a>
                </li>
              ))}
            </ul>

            <p className="text-[11px] text-muted-foreground">
              Copyright © 2026–2027 ryujin-hue
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}

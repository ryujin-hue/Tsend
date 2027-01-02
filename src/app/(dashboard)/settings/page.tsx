"use client";

import { useEffect, useState } from "react";
import { Palette, Sliders, Smartphone } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { ThemeSetting } from "@/components/theme-setting";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import {
  clearStoredBotToken,
  getStoredBotToken,
  getStoredTelegramId,
  getTokenStorageMode,
  isValidBotTokenFormat,
  setStoredBotToken,
  setStoredTelegramId,
  setTokenStorageMode,
  type TokenStorageMode,
} from "@/lib/client-token";
import {
  clearAllImages,
  clearJobs,
  exportWorkspaceBackup,
  getPreferences,
  getStorageSummary,
  importWorkspaceBackup,
  saveGroups,
  savePreferences,
} from "@/lib/local-store";
import { verifyBotToken, type BotInfoResponse } from "@/lib/telegram-client";
import { BotTokenCard } from "@/components/settings/bot-token-card";
import { CreditsCard } from "@/components/settings/credits-card";
import { StorageDangerCard } from "@/components/settings/storage-danger-card";
import { WorkspaceBackupCard } from "@/components/settings/workspace-backup-card";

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
  const [pendingAction, setPendingAction] = useState<
    "images" | "history" | "reset" | null
  >(null);
  const [installPrompt, setInstallPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [installSupported, setInstallSupported] = useState(true);
  const [botIconFailed, setBotIconFailed] = useState(false);

  const [sendAsAlbum, setSendAsAlbum] = useState(true);
  const [albumSize, setAlbumSize] = useState(10);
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
    if (window.matchMedia("(display-mode: standalone)").matches) {
      setInstallSupported(false);
    }
    const existing = getStoredBotToken();
    setTokenMode(getTokenStorageMode());
    setSavedToken(existing);
    setTelegramId(getStoredTelegramId());
    const prefs = getPreferences();
    setSendAsAlbum(prefs.sendAsAlbum);
    setAlbumSize(prefs.albumSize);
    void refreshSummary();
    if (existing) void checkToken(existing);
    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("appinstalled", handleInstalled);
    };
  }, []);

  const handleInstallPwa = async () => {
    if (!installPrompt) {
      toast.info(
        "Jika pemasangan tidak ditawarkan, buka menu pelayar dan pilih Tambah ke Skrin Utama."
      );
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
    const blob = new Blob([JSON.stringify(backup, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `tsend-workspace-backup-${new Date()
      .toISOString()
      .slice(0, 10)}.json`;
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
      toast.success(
        "Sandaran berjaya dipulihkan. Muat semula halaman untuk menyegarkan semua paparan."
      );
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Gagal mengimport sandaran."
      );
    }
  };

  const handleSavePrefs = () => {
    savePreferences({ delayMs: 0, sendAsAlbum, albumSize });
    toast.success("Tetapan penghantaran disimpan");
  };

  const confirmPendingAction = async () => {
    const action = pendingAction;
    setPendingAction(null);
    if (action === "images") {
      await clearAllImages();
      await refreshSummary();
      toast.success("Semua gambar telah dipadam");
    } else if (action === "history") {
      clearJobs();
      await refreshSummary();
      toast.success("Semua sejarah telah dipadam");
    } else if (action === "reset") {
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
    }
  };

  return (
    <div className="space-y-5">
      <AlertDialog
        open={pendingAction !== null}
        onOpenChange={(isOpen) => !isOpen && setPendingAction(null)}
      >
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
              onClick={(event) => {
                event.preventDefault();
                void confirmPendingAction();
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Sahkan pemadaman
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <header className="border-b border-border pb-5">
        <span className="studio-eyebrow">Konfigurasi Lokal</span>
        <h1 className="mt-1.5">Tetapan</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Urus Telegram Bot Token anda sendiri, tema paparan, sandaran workspace dan storan pelayar.
        </p>
      </header>

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-7">
          <BotTokenCard
            tokenInput={tokenInput}
            savedToken={savedToken}
            tokenMode={tokenMode}
            showToken={showToken}
            telegramId={telegramId}
            botInfo={botInfo}
            checking={checking}
            botIconFailed={botIconFailed}
            onBotIconError={() => setBotIconFailed(true)}
            onTokenInputChange={setTokenInput}
            onToggleShowToken={() => setShowToken((v) => !v)}
            onSaveToken={() => void handleSaveToken()}
            onClearToken={handleClearToken}
            onCheckToken={() => void checkToken(savedToken)}
            onToggleTokenMode={handleToggleTokenMode}
            onTelegramIdChange={setTelegramId}
            onSaveTelegramId={handleSaveId}
          />

          <section className="surface-card space-y-5 p-5 sm:p-6">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border bg-muted/60 text-muted-foreground">
                <Sliders className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-foreground">
                  Tetapan Lalai Penghantaran
                </h2>
                <p className="text-xs text-muted-foreground">
                  Telegram menentukan tempoh menunggu apabila had kadar dicapai.
                </p>
              </div>
            </div>

            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-muted/35 p-3.5">
                <div>
                  <p className="text-sm font-medium text-foreground">
                    Mod Album secara lalai
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Hantar beberapa gambar dalam 1 mesej
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2.5">
                  <span
                    className={cn(
                      "font-mono text-xs font-medium",
                      sendAsAlbum ? "text-primary" : "text-muted-foreground"
                    )}
                  >
                    {sendAsAlbum ? "Aktif" : "Mati"}
                  </span>
                  <Switch
                    checked={sendAsAlbum}
                    onCheckedChange={setSendAsAlbum}
                    aria-label="Mod Album secara lalai"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-foreground">Saiz Album Lalai</span>
                  <span className="font-mono font-semibold text-primary tabular-nums">
                    {albumSize} gambar
                  </span>
                </div>
                <Slider
                  min={2}
                  max={10}
                  step={1}
                  value={[albumSize]}
                  onValueChange={([v]) => setAlbumSize(v)}
                />
              </div>
            </div>

            <Button
              onClick={handleSavePrefs}
              variant="secondary"
              className="min-h-[44px] w-full font-semibold"
            >
              Simpan Tetapan Lalai
            </Button>
          </section>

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

        <div className="space-y-5 lg:col-span-5">
          <WorkspaceBackupCard
            onExport={handleExportBackup}
            onImport={(file) => void handleImportBackup(file)}
          />

          <section
            data-android-hide="true"
            className="surface-card flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border bg-muted/60 text-muted-foreground">
                <Smartphone className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-foreground">Aplikasi Tsend</h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Pasang untuk akses seperti aplikasi.
                </p>
              </div>
            </div>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                void handleInstallPwa();
              }}
              disabled={!installSupported}
              className="min-h-[44px] shrink-0"
            >
              Pasang Aplikasi (Install PWA)
            </Button>
          </section>

          <StorageDangerCard
            summary={summary}
            onRequestAction={setPendingAction}
          />

          <CreditsCard />
        </div>
      </div>
    </div>
  );
}

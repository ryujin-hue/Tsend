"use client";

import {
  Bot,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { maskBotToken, type TokenStorageMode } from "@/lib/client-token";
import type { BotInfoResponse } from "@/lib/telegram-client";
import { cn } from "@/lib/utils";

interface BotTokenCardProps {
  tokenInput: string;
  savedToken: string;
  tokenMode: TokenStorageMode;
  showToken: boolean;
  telegramId: string;
  botInfo: BotInfoResponse;
  checking: boolean;
  botIconFailed: boolean;
  onBotIconError: () => void;
  onTokenInputChange: (value: string) => void;
  onToggleShowToken: () => void;
  onSaveToken: () => void;
  onClearToken: () => void;
  onCheckToken: () => void;
  onToggleTokenMode: (sessionOnly: boolean) => void;
  onTelegramIdChange: (value: string) => void;
  onSaveTelegramId: () => void;
}

export function BotTokenCard({
  tokenInput,
  savedToken,
  tokenMode,
  showToken,
  telegramId,
  botInfo,
  checking,
  botIconFailed,
  onBotIconError,
  onTokenInputChange,
  onToggleShowToken,
  onSaveToken,
  onClearToken,
  onCheckToken,
  onToggleTokenMode,
  onTelegramIdChange,
  onSaveTelegramId,
}: BotTokenCardProps) {
  return (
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
                onError={onBotIconError}
              />
            )}
          </div>
          <div>
            <h2 className="text-base font-semibold text-foreground">Telegram Bot Token Anda</h2>
            <p className="text-xs text-muted-foreground">
              Setiap pengguna menggunakan token bot masing-masing.
            </p>
          </div>
        </div>
        <Button
          variant="ghost"
          size="icon"
          onClick={onCheckToken}
          disabled={!savedToken || checking}
          className="h-10 w-10 shrink-0"
          aria-label="Semak sambungan bot"
        >
          <RefreshCw className={cn("h-4 w-4 text-muted-foreground", checking && "animate-spin")} />
        </Button>
      </div>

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
              onChange={(e) => onTokenInputChange(e.target.value)}
              className="pr-11 font-mono text-sm"
            />
            <button
              type="button"
              onClick={onToggleShowToken}
              className="absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:text-foreground"
              aria-label={showToken ? "Sembunyikan token" : "Tunjukkan token"}
            >
              {showToken ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          <Button
            onClick={onSaveToken}
            disabled={checking}
            className="min-h-[44px] shrink-0 sm:min-h-[40px]"
          >
            Simpan &amp; Semak
          </Button>
          {savedToken && (
            <Button
              variant="outline"
              onClick={onClearToken}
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
            onCheckedChange={onToggleTokenMode}
            aria-label="Mod sesi sahaja untuk Bot Token"
          />
        </div>
      </div>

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
            onChange={(e) => onTelegramIdChange(e.target.value)}
            className="font-mono text-sm"
          />
          <Button
            onClick={onSaveTelegramId}
            variant="outline"
            className="min-h-[44px] shrink-0 sm:min-h-[40px]"
          >
            Simpan
          </Button>
        </div>
      </div>
    </section>
  );
}

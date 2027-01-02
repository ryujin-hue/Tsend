"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Archive,
  CheckCircle2,
  Gamepad2,
  Loader2,
  ShieldCheck,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { STUDIO_EASE, StudioPanelReveal } from "@/components/motion-primitives";
import { getStoredBotToken } from "@/lib/client-token";
import { getGroups, type StoredGroup } from "@/lib/local-store";
import { createTelegramForumTopic, sendFileToTopic } from "@/lib/telegram-client";
import { extractZip, type ExtractedZipFile } from "@/lib/zip-reader";
import { cn, formatFileSize } from "@/lib/utils";
import { toast } from "sonner";
import { ZipEntryTree } from "@/components/zip-studio/zip-entry-tree";
import { ZipSnakeArcade } from "@/components/zip-studio/zip-snake-arcade";
import {
  ZipTopicPanel,
  type SavedZipTopic,
} from "@/components/zip-studio/zip-topic-panel";

const TOPICS_KEY = "tsend_forum_topics_v1";

function escapeCaption(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export default function ZipStudioPage() {
  const [groups, setGroups] = useState<StoredGroup[]>([]);
  const [selectedGroupId, setSelectedGroupId] = useState("");
  const [topics, setTopics] = useState<SavedZipTopic[]>([]);
  const [selectedTopic, setSelectedTopic] = useState("general");
  const [topicName, setTopicName] = useState("");
  const [autoTopicsByFolder, setAutoTopicsByFolder] = useState(false);
  const [archive, setArchive] = useState<File | null>(null);
  const [entries, setEntries] = useState<ExtractedZipFile[]>([]);
  const [expandedFolders, setExpandedFolders] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState(false);
  const [stage, setStage] = useState<"idle" | "extracting" | "sending">("idle");
  const [progress, setProgress] = useState(0);
  const [sent, setSent] = useState(0);
  const [failed, setFailed] = useState<string[]>([]);
  const [logs, setLogs] = useState<string[]>([]);
  const [hasToken, setHasToken] = useState(false);
  const [arcadeOpen, setArcadeOpen] = useState(false);
  const [draggingZip, setDraggingZip] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const sendingRef = useRef(false);

  useEffect(() => {
    setGroups(getGroups().filter((group) => group.isActive));
    setHasToken(Boolean(getStoredBotToken()));
    try {
      const saved = JSON.parse(localStorage.getItem(TOPICS_KEY) || "{}") as Record<
        string,
        SavedZipTopic[]
      >;
      setTopics(selectedGroupId ? saved[selectedGroupId] || [] : []);
    } catch {
      setTopics([]);
    }
  }, [selectedGroupId]);

  const selectedGroup = groups.find((group) => group.id === selectedGroupId) || null;
  const selectedThreadId = selectedTopic === "general" ? null : Number(selectedTopic);
  const totalBytes = entries.reduce((sum, entry) => sum + entry.file.size, 0);

  const groupedEntries = useMemo(() => {
    const map = new Map<string, ExtractedZipFile[]>();
    for (const entry of entries) {
      const parts = entry.path.split("/");
      const folder = parts.length > 1 ? parts.slice(0, -1).join("/") : "(akar arkib)";
      const list = map.get(folder) ?? [];
      list.push(entry);
      map.set(folder, list);
    }
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [entries]);

  const toggleFolder = (folder: string) => {
    setExpandedFolders((prev) => ({ ...prev, [folder]: !(prev[folder] ?? true) }));
  };

  const handleExtract = async () => {
    if (!archive) {
      toast.error("Pilih fail ZIP dahulu.");
      return;
    }
    setBusy(true);
    setStage("extracting");
    setProgress(0);
    setEntries([]);
    setLogs(["Menyemak arkib ZIP..."]);
    try {
      const extracted = await extractZip(archive);
      setEntries(extracted);
      setExpandedFolders({});
      setProgress(100);
      setLogs((current) => [...current, `Ekstrak selesai: ${extracted.length} fail.`]);
      toast.success(`${extracted.length} fail berjaya diekstrak.`);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Gagal mengekstrak ZIP.";
      setLogs((current) => [...current, message]);
      toast.error(message);
    } finally {
      setBusy(false);
      setStage("idle");
    }
  };

  const handleCreateTopic = async () => {
    const token = getStoredBotToken();
    if (!token) {
      toast.error("Sambungkan Bot Token di Settings dahulu.");
      return;
    }
    if (!selectedGroup) {
      toast.error("Pilih group Telegram dahulu.");
      return;
    }
    if (!topicName.trim()) {
      toast.error("Masukkan nama Topic.");
      return;
    }
    setBusy(true);
    try {
      const created = await createTelegramForumTopic(
        token,
        selectedGroup.chatId,
        topicName
      );
      const next = [...topics, created];
      setTopics(next);
      const all = JSON.parse(localStorage.getItem(TOPICS_KEY) || "{}") as Record<
        string,
        SavedZipTopic[]
      >;
      all[selectedGroup.id] = next;
      localStorage.setItem(TOPICS_KEY, JSON.stringify(all));
      setSelectedTopic(String(created.messageThreadId));
      setTopicName("");
      toast.success(`Topic "${created.name}" berjaya dicipta.`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Gagal mencipta Topic.");
    } finally {
      setBusy(false);
    }
  };

  const handleSend = async () => {
    if (sendingRef.current) return;
    const token = getStoredBotToken();
    if (!token) {
      toast.error("Sambungkan Bot Token di Settings dahulu.");
      return;
    }
    if (!selectedGroup || !entries.length) {
      toast.error("Pilih group dan ekstrak ZIP dahulu.");
      return;
    }
    if (selectedTopic !== "general" && !Number.isFinite(selectedThreadId)) {
      toast.error("Pilih Topic yang sah.");
      return;
    }

    sendingRef.current = true;
    setBusy(true);
    setStage("sending");
    setProgress(0);
    setSent(0);
    setFailed([]);
    setLogs(["Memulakan penghantaran ke Telegram..."]);
    let successCount = 0;
    const failedNames: string[] = [];
    const topicByFolder = new Map<string, number | null>();

    if (autoTopicsByFolder) {
      let allTopics: Record<string, SavedZipTopic[]> = {};
      try {
        allTopics = JSON.parse(localStorage.getItem(TOPICS_KEY) || "{}") as Record<
          string,
          SavedZipTopic[]
        >;
      } catch {
        allTopics = {};
      }
      const groupTopics = [...(allTopics[selectedGroup.id] || topics)];
      const folders = Array.from(
        new Set(
          entries.map((entry) =>
            entry.path.includes("/") ? entry.path.split("/")[0] : ""
          )
        )
      );
      for (const folder of folders) {
        if (!folder) {
          topicByFolder.set(folder, null);
          continue;
        }
        let topic = groupTopics.find(
          (item) => item.name.toLowerCase() === folder.toLowerCase()
        );
        if (!topic) {
          try {
            topic = await createTelegramForumTopic(
              token,
              selectedGroup.chatId,
              folder
            );
            groupTopics.push(topic);
            setLogs((current) =>
              [`Topic "${folder}" dicipta.`, ...current].slice(0, 30)
            );
          } catch (error) {
            const message =
              error instanceof Error ? error.message : "Gagal mencipta Topic.";
            setLogs((current) =>
              [`Topic "${folder}" gagal dicipta: ${message}`, ...current].slice(0, 30)
            );
            setBusy(false);
            sendingRef.current = false;
            setStage("idle");
            toast.error(message);
            return;
          }
        }
        topicByFolder.set(folder, topic.messageThreadId);
      }
      allTopics[selectedGroup.id] = groupTopics;
      localStorage.setItem(TOPICS_KEY, JSON.stringify(allTopics));
      setTopics(groupTopics);
    }

    for (let index = 0; index < entries.length; index++) {
      const entry = entries[index];
      try {
        const caption = `📁 ${escapeCaption(entry.path)}`;
        const folder = entry.path.includes("/") ? entry.path.split("/")[0] : "";
        const threadId = autoTopicsByFolder
          ? topicByFolder.get(folder) ?? null
          : selectedThreadId;
        await sendFileToTopic(
          token,
          selectedGroup.chatId,
          threadId,
          entry.file,
          caption
        );
        successCount++;
        setSent(successCount);
        setLogs((current) => [`✓ ${entry.path}`, ...current].slice(0, 30));
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "Ralat penghantaran";
        failedNames.push(entry.path);
        setFailed([...failedNames]);
        setLogs((current) =>
          [`✕ ${entry.path}: ${message}`, ...current].slice(0, 30)
        );
      }
      setProgress(Math.round(((index + 1) / entries.length) * 100));
      if (index < entries.length - 1) {
        await new Promise((resolve) => window.setTimeout(resolve, 900));
      }
    }

    sendingRef.current = false;
    setBusy(false);
    setStage("idle");
    setLogs((current) => [
      `Selesai: ${successCount} berjaya, ${failedNames.length} gagal.`,
      ...current,
    ]);
    if (failedNames.length)
      toast.warning(`Selesai dengan ${failedNames.length} fail gagal.`);
    else toast.success(`Semua ${successCount} fail berjaya dihantar!`);
  };

  const clearArchive = () => {
    if (busy) return;
    setArchive(null);
    setEntries([]);
    setProgress(0);
    setSent(0);
    setFailed([]);
    setLogs([]);
    setArcadeOpen(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  return (
    <div className="space-y-5">
      <header className="flex flex-col justify-between gap-4 border-b border-border pb-5 sm:flex-row sm:items-end">
        <div>
          <span className="studio-eyebrow">03 · Arkib &amp; Forum Topic</span>
          <h1 className="mt-1.5">ZIP Studio</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Ekstrak arkib ZIP secara lokal dan hantar setiap fail terus ke Telegram Forum Topic.
          </p>
        </div>
        <Badge
          variant="outline"
          className={cn(
            "w-fit shrink-0 font-mono text-[11px]",
            hasToken
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
              : "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300"
          )}
        >
          <span
            className={cn(
              "h-1.5 w-1.5 rounded-full",
              hasToken ? "bg-emerald-500" : "bg-amber-500"
            )}
          />
          {hasToken ? "Bot token tersedia" : "Bot belum disambung"}
        </Badge>
      </header>

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-7">
          <section className="surface-card space-y-4 p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="font-mono text-[11px] font-semibold text-primary">01</span>
                <h2 className="text-sm font-semibold text-foreground">Pilih arkib ZIP</h2>
              </div>
              <Archive className="h-4 w-4 text-muted-foreground" />
            </div>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDraggingZip(true);
              }}
              onDragLeave={() => setDraggingZip(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDraggingZip(false);
                const file = e.dataTransfer.files?.[0];
                if (file && !busy) setArchive(file);
              }}
              className={cn(
                "rounded-lg border border-dashed p-4 transition-colors",
                draggingZip ? "border-primary bg-primary/[0.06]" : "border-border bg-muted/30"
              )}
            >
              <Input
                ref={fileInputRef}
                type="file"
                accept=".zip,application/zip"
                className="h-11 w-full cursor-pointer rounded-lg text-sm file:mr-3 file:rounded-md file:border-0 file:bg-accent file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-accent-foreground hover:file:bg-accent/80"
                disabled={busy}
                onChange={(event) => setArchive(event.target.files?.[0] || null)}
              />
              <div className="mt-3 flex flex-wrap gap-1.5 font-mono text-[10.5px] text-muted-foreground">
                <span className="rounded border border-border bg-card px-2 py-0.5">Maks 50 MB ZIP</span>
                <span className="rounded border border-border bg-card px-2 py-0.5">Maks 100 fail</span>
                <span className="rounded border border-border bg-card px-2 py-0.5">200 MB ekstrak</span>
              </div>
            </div>

            {archive && (
              <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-muted/40 p-3">
                <div className="flex min-w-0 items-center gap-2.5">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-accent text-accent-foreground">
                    <Archive className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">{archive.name}</p>
                    <p className="font-mono text-[11px] text-muted-foreground tabular-nums">
                      {formatFileSize(archive.size)}
                    </p>
                  </div>
                </div>
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={clearArchive}
                  disabled={busy}
                  aria-label="Buang ZIP"
                  className="h-10 w-10 sm:h-9 sm:w-9"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            )}

            <Button
              onClick={handleExtract}
              disabled={!archive || busy}
              className="min-h-[44px] w-full sm:w-auto"
            >
              {busy && stage === "extracting" ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Archive className="h-4 w-4" />
              )}
              Ekstrak ZIP
            </Button>
          </section>

          <ZipEntryTree
            entries={entries}
            groupedEntries={groupedEntries}
            totalBytes={totalBytes}
            expandedFolders={expandedFolders}
            busy={busy}
            stage={stage}
            canSend={Boolean(selectedGroup)}
            onToggleFolder={toggleFolder}
            onSend={handleSend}
          />
        </div>

        <div className="space-y-5 lg:sticky lg:top-[76px] lg:col-span-5">
          <ZipTopicPanel
            groups={groups}
            selectedGroupId={selectedGroupId}
            selectedGroup={selectedGroup}
            topics={topics}
            selectedTopic={selectedTopic}
            topicName={topicName}
            autoTopicsByFolder={autoTopicsByFolder}
            busy={busy}
            onGroupChange={(value) => {
              setSelectedGroupId(value);
              setSelectedTopic("general");
            }}
            onTopicChange={setSelectedTopic}
            onTopicNameChange={setTopicName}
            onAutoTopicsChange={setAutoTopicsByFolder}
            onCreateTopic={handleCreateTopic}
          />

          {busy && (
            <section className="surface-card space-y-3 p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-foreground">
                    {stage === "extracting"
                      ? "Mengekstrak ZIP..."
                      : "Menghantar ke Telegram..."}
                  </p>
                  <p className="font-mono text-[11px] text-muted-foreground tabular-nums">
                    {stage === "sending"
                      ? `${sent} berjaya · ${failed.length} gagal · ${entries.length} jumlah`
                      : "Memeriksa dan membaca kandungan arkib"}
                  </p>
                </div>
                <span className="font-mono text-sm font-semibold text-primary tabular-nums">
                  {progress}%
                </span>
              </div>
              <Progress value={progress} className="h-2" />
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <span className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
                  Berjalan dalam pelayar
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant={arcadeOpen ? "default" : "outline"}
                  onClick={() => setArcadeOpen((v) => !v)}
                  className="min-h-[38px] text-xs"
                >
                  <Gamepad2 className="h-3.5 w-3.5" />
                  {arcadeOpen ? "Tutup Snake Arcade" : "Main Snake Arcade"}
                </Button>
              </div>
            </section>
          )}

          <AnimatePresence>
            {busy && arcadeOpen && (
              <StudioPanelReveal key="zip-snake-drawer">
                <ZipSnakeArcade active={busy && arcadeOpen} />
              </StudioPanelReveal>
            )}
          </AnimatePresence>

          {logs.length > 0 && (
            <section className="surface-card space-y-2.5 p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-foreground">Log proses</h2>
                {stage === "idle" && (
                  <Badge
                    variant="outline"
                    className="border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                  >
                    <CheckCircle2 className="h-3 w-3" /> Selesai
                  </Badge>
                )}
              </div>
              <div className="max-h-52 space-y-1 overflow-y-auto rounded-lg border border-border bg-muted/40 p-3 font-mono text-[11px] text-foreground/85 scrollbar-thin">
                {logs.map((line, index) => (
                  <motion.p
                    key={index}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.14, ease: STUDIO_EASE }}
                    className="break-all"
                  >
                    {line}
                  </motion.p>
                ))}
              </div>
              {failed.length > 0 && (
                <p className="text-xs font-medium text-destructive">
                  {failed.length} fail gagal dihantar. Semak log di atas.
                </p>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  );
}

"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Archive,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  File,
  FileImage,
  Folder,
  FolderOpen,
  Gamepad2,
  Loader2,
  MessageSquare,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Send,
  ShieldCheck,
  Upload,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Progress } from "@/components/ui/progress";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { STUDIO_EASE, StudioPanelReveal } from "@/components/motion-primitives";
import { getStoredBotToken } from "@/lib/client-token";
import { getGroups, type StoredGroup } from "@/lib/local-store";
import { createTelegramForumTopic, sendFileToTopic } from "@/lib/telegram-client";
import { extractZip, type ExtractedZipFile } from "@/lib/zip-reader";
import { cn, formatFileSize } from "@/lib/utils";
import { toast } from "sonner";

interface SavedTopic {
  messageThreadId: number;
  name: string;
}

const TOPICS_KEY = "tsend_forum_topics_v1";
const BOARD_SIZE = 12;

function SnakeArcade({ active }: { active: boolean }) {
  type Point = { x: number; y: number };
  const [snake, setSnake] = useState<Point[]>([
    { x: 4, y: 6 }, { x: 3, y: 6 }, { x: 2, y: 6 },
  ]);
  const [food, setFood] = useState<Point>({ x: 8, y: 6 });
  const [score, setScore] = useState(0);
  const [paused, setPaused] = useState(false);
  const [over, setOver] = useState(false);
  const snakeRef = useRef(snake);
  const foodRef = useRef(food);
  const directionRef = useRef<Point>({ x: 1, y: 0 });

  const turn = (x: number, y: number) => {
    const current = directionRef.current;
    if (x === -current.x && y === -current.y) return;
    directionRef.current = { x, y };
  };

  const reset = () => {
    const start = [{ x: 4, y: 6 }, { x: 3, y: 6 }, { x: 2, y: 6 }];
    snakeRef.current = start;
    foodRef.current = { x: 8, y: 6 };
    directionRef.current = { x: 1, y: 0 };
    setSnake(start);
    setFood({ x: 8, y: 6 });
    setScore(0);
    setOver(false);
    setPaused(false);
  };

  useEffect(() => {
    if (!active || paused || over) return;
    const timer = window.setInterval(() => {
      const current = snakeRef.current;
      const direction = directionRef.current;
      const head = {
        x: current[0].x + direction.x,
        y: current[0].y + direction.y,
      };
      const eating = head.x === foodRef.current.x && head.y === foodRef.current.y;
      const body = eating ? current : current.slice(0, -1);
      if (
        head.x < 0 || head.y < 0 || head.x >= BOARD_SIZE || head.y >= BOARD_SIZE ||
        body.some((part) => part.x === head.x && part.y === head.y)
      ) {
        setOver(true);
        return;
      }
      const next = [head, ...current].slice(0, eating ? current.length + 1 : current.length);
      snakeRef.current = next;
      setSnake(next);
      if (eating) {
        setScore((value) => value + 10);
        let nextFood: Point;
        do {
          nextFood = {
            x: Math.floor(Math.random() * BOARD_SIZE),
            y: Math.floor(Math.random() * BOARD_SIZE),
          };
        } while (next.some((part) => part.x === nextFood.x && part.y === nextFood.y));
        foodRef.current = nextFood;
        setFood(nextFood);
      }
    }, 170);
    return () => window.clearInterval(timer);
  }, [active, paused, over]);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
    const map: Record<string, Point> = {
      ArrowUp: { x: 0, y: -1 }, ArrowDown: { x: 0, y: 1 },
      ArrowLeft: { x: -1, y: 0 }, ArrowRight: { x: 1, y: 0 },
    };
    const next = map[event.key];
    if (next) { event.preventDefault(); turn(next.x, next.y); }
  };

  return (
    <section
      tabIndex={0}
      onKeyDown={handleKeyDown}
      className="rounded-xl border border-border bg-[#0b1016] text-slate-100 outline-none focus-visible:ring-2 focus-visible:ring-primary"
    >
      <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-2.5">
        <div className="flex items-center gap-2">
          <Gamepad2 className="h-4 w-4 text-emerald-400" />
          <p className="text-xs font-semibold">Snake Arcade</p>
        </div>
        <Badge className="border border-emerald-500/30 bg-emerald-500/15 font-mono text-[10.5px] text-emerald-300 tabular-nums">
          SCORE {score}
        </Badge>
      </div>
      <div className="flex flex-col items-center gap-4 p-4 sm:flex-row sm:items-start sm:justify-center sm:gap-6">
        <div className="grid aspect-square w-full max-w-[240px] grid-cols-12 gap-[2px] rounded-lg border border-white/10 bg-[#121923] p-1.5">
          {Array.from({ length: BOARD_SIZE * BOARD_SIZE }, (_, index) => {
            const x = index % BOARD_SIZE;
            const y = Math.floor(index / BOARD_SIZE);
            const isSnake = snake.some((part) => part.x === x && part.y === y);
            const isHead = snake[0]?.x === x && snake[0]?.y === y;
            const isFood = food.x === x && food.y === y;
            return (
              <div
                key={index}
                className={
                  isHead ? "rounded-[2px] bg-emerald-300" :
                  isSnake ? "rounded-[2px] bg-emerald-500" :
                  isFood ? "rounded-full bg-rose-400" :
                  "rounded-[2px] bg-white/[0.04]"
                }
              />
            );
          })}
        </div>

        <div className="flex flex-col items-center gap-3">
          {(over || paused) && (
            <p className="text-xs text-slate-300">
              {over ? "Game over — tekan Main semula." : "Permainan dijeda."}
            </p>
          )}
          <div className="grid grid-cols-3 gap-1.5">
            <span />
            <button
              type="button"
              aria-label="Atas"
              onClick={() => turn(0, -1)}
              className="flex h-11 w-11 items-center justify-center rounded-lg border border-white/15 bg-white/10 text-white active:bg-white/20"
            >
              <ArrowUp className="h-4 w-4" />
            </button>
            <span />
            <button
              type="button"
              aria-label="Kiri"
              onClick={() => turn(-1, 0)}
              className="flex h-11 w-11 items-center justify-center rounded-lg border border-white/15 bg-white/10 text-white active:bg-white/20"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="Bawah"
              onClick={() => turn(0, 1)}
              className="flex h-11 w-11 items-center justify-center rounded-lg border border-white/15 bg-white/10 text-white active:bg-white/20"
            >
              <ArrowDown className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="Kanan"
              onClick={() => turn(1, 0)}
              className="flex h-11 w-11 items-center justify-center rounded-lg border border-white/15 bg-white/10 text-white active:bg-white/20"
            >
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              className="min-h-[38px] bg-white/15 text-white hover:bg-white/25"
              onClick={() => setPaused((value) => !value)}
              disabled={over}
            >
              {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
              {paused ? "Sambung" : "Jeda"}
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="min-h-[38px] border-white/15 bg-transparent text-white hover:bg-white/10"
              onClick={reset}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Main semula
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}

function escapeCaption(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export default function ZipStudioPage() {
  const [groups, setGroups] = useState<StoredGroup[]>([]);
  const [selectedGroupId, setSelectedGroupId] = useState("");
  const [topics, setTopics] = useState<SavedTopic[]>([]);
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
      const saved = JSON.parse(localStorage.getItem(TOPICS_KEY) || "{}") as Record<string, SavedTopic[]>;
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
      const created = await createTelegramForumTopic(token, selectedGroup.chatId, topicName);
      const next = [...topics, created];
      setTopics(next);
      const all = JSON.parse(localStorage.getItem(TOPICS_KEY) || "{}") as Record<string, SavedTopic[]>;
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
      let allTopics: Record<string, SavedTopic[]> = {};
      try {
        allTopics = JSON.parse(localStorage.getItem(TOPICS_KEY) || "{}") as Record<string, SavedTopic[]>;
      } catch {
        allTopics = {};
      }
      const groupTopics = [...(allTopics[selectedGroup.id] || topics)];
      const folders = Array.from(new Set(entries.map((entry) => entry.path.includes("/") ? entry.path.split("/")[0] : "")));
      for (const folder of folders) {
        if (!folder) {
          topicByFolder.set(folder, null);
          continue;
        }
        let topic = groupTopics.find((item) => item.name.toLowerCase() === folder.toLowerCase());
        if (!topic) {
          try {
            topic = await createTelegramForumTopic(token, selectedGroup.chatId, folder);
            groupTopics.push(topic);
            setLogs((current) => [`Topic "${folder}" dicipta.`, ...current].slice(0, 30));
          } catch (error) {
            const message = error instanceof Error ? error.message : "Gagal mencipta Topic.";
            setLogs((current) => [`Topic "${folder}" gagal dicipta: ${message}`, ...current].slice(0, 30));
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
        const threadId = autoTopicsByFolder ? topicByFolder.get(folder) ?? null : selectedThreadId;
        await sendFileToTopic(token, selectedGroup.chatId, threadId, entry.file, caption);
        successCount++;
        setSent(successCount);
        setLogs((current) => [`✓ ${entry.path}`, ...current].slice(0, 30));
      } catch (error) {
        const message = error instanceof Error ? error.message : "Ralat penghantaran";
        failedNames.push(entry.path);
        setFailed([...failedNames]);
        setLogs((current) => [`✕ ${entry.path}: ${message}`, ...current].slice(0, 30));
      }
      setProgress(Math.round(((index + 1) / entries.length) * 100));
      if (index < entries.length - 1) {
        await new Promise((resolve) => window.setTimeout(resolve, 900));
      }
    }
    sendingRef.current = false;
    setBusy(false);
    setStage("idle");
    setLogs((current) => [`Selesai: ${successCount} berjaya, ${failedNames.length} gagal.`, ...current]);
    if (failedNames.length) toast.warning(`Selesai dengan ${failedNames.length} fail gagal.`);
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
      {/* Studio Header */}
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
          <span className={cn("h-1.5 w-1.5 rounded-full", hasToken ? "bg-emerald-500" : "bg-amber-500")} />
          {hasToken ? "Bot token tersedia" : "Bot belum disambung"}
        </Badge>
      </header>

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
        {/* Left: Archive Picker + Inspector Tree */}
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
              onDragOver={(e) => { e.preventDefault(); setDraggingZip(true); }}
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

          {/* Extracted Folder/File Preview Tree */}
          {entries.length > 0 && (
            <section className="surface-card overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3.5 sm:px-5">
                <div>
                  <h2 className="text-sm font-semibold text-foreground">
                    3. Kandungan ZIP ({entries.length} fail)
                  </h2>
                  <p className="font-mono text-[11px] text-muted-foreground tabular-nums">
                    {formatFileSize(totalBytes)} · {groupedEntries.length} folder ·{" "}
                    {entries.filter((entry) => entry.file.type.startsWith("image/")).length} imej
                  </p>
                </div>
                <Button
                  onClick={handleSend}
                  disabled={busy || !selectedGroup}
                  className="min-h-[44px] sm:min-h-[40px]"
                >
                  {busy && stage === "sending" ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                  Hantar {entries.length} fail
                </Button>
              </div>

              <div className="max-h-96 divide-y divide-border overflow-y-auto scrollbar-thin">
                {groupedEntries.map(([folder, files]) => {
                  const isExpanded = expandedFolders[folder] ?? true;
                  return (
                    <div key={folder}>
                      <button
                        type="button"
                        onClick={() => toggleFolder(folder)}
                        className="flex min-h-[44px] w-full items-center gap-2 bg-muted/35 px-4 py-2 text-left text-xs font-medium text-foreground transition-colors hover:bg-muted/65 sm:px-5"
                      >
                        {isExpanded ? (
                          <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                        ) : (
                          <ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                        )}
                        {isExpanded ? (
                          <FolderOpen className="h-4 w-4 shrink-0 text-primary" />
                        ) : (
                          <Folder className="h-4 w-4 shrink-0 text-muted-foreground" />
                        )}
                        <span className="min-w-0 flex-1 truncate font-mono">{folder}</span>
                        <span className="shrink-0 rounded bg-background px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground tabular-nums border border-border">
                          {files.length}
                        </span>
                      </button>

                      {isExpanded && (
                        <div className="divide-y divide-border/60">
                          {files.map((entry, idx) => {
                            const fileName = entry.path.split("/").pop() || entry.path;
                            return (
                              <div
                                key={entry.path + idx}
                                className="flex items-center gap-2.5 py-2.5 pl-10 pr-4 text-xs sm:pl-12 sm:pr-5"
                              >
                                {entry.file.type.startsWith("image/") ? (
                                  <FileImage className="h-4 w-4 shrink-0 text-primary" />
                                ) : (
                                  <File className="h-4 w-4 shrink-0 text-muted-foreground" />
                                )}
                                <p className="min-w-0 flex-1 truncate text-foreground">{fileName}</p>
                                <span className="shrink-0 font-mono text-[10.5px] text-muted-foreground tabular-nums">
                                  {formatFileSize(entry.file.size)}
                                </span>
                                {entry.file.size > 10 * 1024 * 1024 && (
                                  <Badge variant="outline" className="shrink-0">Dokumen</Badge>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>

        {/* Right: Forum Topic Destination & Progress Queue */}
        <div className="space-y-5 lg:sticky lg:top-[76px] lg:col-span-5">
          <section className="surface-card space-y-4 p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="font-mono text-[11px] font-semibold text-primary">02</span>
                <h2 className="text-sm font-semibold text-foreground">Pilih Group dan Topic</h2>
              </div>
              <MessageSquare className="h-4 w-4 text-muted-foreground" />
            </div>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-muted-foreground">Telegram Group</span>
              <Select
                value={selectedGroupId || undefined}
                onValueChange={(value) => { setSelectedGroupId(value); setSelectedTopic("general"); }}
                disabled={busy}
              >
                <SelectTrigger className="h-11 w-full rounded-lg bg-card text-sm">
                  <SelectValue placeholder="Pilih group..." />
                </SelectTrigger>
                <SelectContent>
                  {groups.map((group) => (
                    <SelectItem key={group.id} value={group.id}>
                      {group.title} ({group.chatId})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </label>

            {selectedGroup && (
              <>
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-muted-foreground">Destinasi Topic</span>
                  <Select value={selectedTopic} onValueChange={setSelectedTopic} disabled={busy}>
                    <SelectTrigger className="h-11 w-full rounded-lg bg-card text-sm">
                      <SelectValue placeholder="Pilih Topic" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="general">General (tanpa Topic khusus)</SelectItem>
                      {topics.map((topic) => (
                        <SelectItem key={topic.messageThreadId} value={String(topic.messageThreadId)}>
                          {topic.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </label>

                <label className="flex items-center justify-between gap-3 rounded-lg border border-border bg-muted/35 p-3">
                  <span className="min-w-0">
                    <span className="block text-xs font-medium text-foreground">
                      Cipta Topic automatik mengikut nama folder
                    </span>
                    <span className="block text-[11px] text-muted-foreground">
                      Fail dalam subfolder dihantar ke Topic folder; fail akar ke General.
                    </span>
                  </span>
                  <Switch
                    checked={autoTopicsByFolder}
                    onCheckedChange={setAutoTopicsByFolder}
                    disabled={busy}
                  />
                </label>

                <div className="space-y-2 border-t border-border pt-3">
                  <span className="text-xs font-medium text-muted-foreground">Cipta Topic Baharu</span>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <Input
                      value={topicName}
                      onChange={(event) => setTopicName(event.target.value)}
                      maxLength={128}
                      placeholder="Nama Topic baharu..."
                      disabled={busy}
                      className="h-11 min-w-0 flex-1 text-sm"
                    />
                    <Button
                      onClick={handleCreateTopic}
                      disabled={busy || !topicName.trim()}
                      variant="outline"
                      className="min-h-[44px] shrink-0"
                    >
                      <Plus className="h-4 w-4" /> Cipta Topic
                    </Button>
                  </div>
                </div>

                <p className="text-[11.5px] leading-relaxed text-muted-foreground">
                  Bot perlu menjadi admin dengan kebenaran mengurus topik. Topic yang dicipta disimpan secara lokal dalam pelayar ini.
                </p>
              </>
            )}
          </section>

          {/* Active Transfer Progress + Optional Collapsible Snake Arcade */}
          {busy && (
            <section className="surface-card space-y-3 p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-foreground">
                    {stage === "extracting" ? "Mengekstrak ZIP..." : "Menghantar ke Telegram..."}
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
                <SnakeArcade active={busy && arcadeOpen} />
              </StudioPanelReveal>
            )}
          </AnimatePresence>

          {/* Process Logs */}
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

"use client";

import { useEffect, useRef, useState } from "react";
import {
  Archive,
  CheckCircle2,
  ChevronDown,
  File,
  FileImage,
  Folder,
  Gamepad2,
  Loader2,
  MessageSquare,
  Play,
  Plus,
  Send,
  ShieldCheck,
  Upload,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { getStoredBotToken } from "@/lib/client-token";
import { getGroups, type StoredGroup } from "@/lib/local-store";
import { createTelegramForumTopic, sendFileToTopic } from "@/lib/telegram-client";
import { extractZip, type ExtractedZipFile } from "@/lib/zip-reader";
import { formatFileSize } from "@/lib/utils";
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
    <section tabIndex={0} onKeyDown={handleKeyDown} className="rounded-2xl overflow-hidden border border-slate-700 bg-slate-950 text-white outline-none focus-visible:ring-2 focus-visible:ring-sky-500">
      <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-slate-800">
        <div className="flex items-center gap-2">
          <Gamepad2 className="h-4 w-4 text-lime-400" />
          <div>
            <p className="text-sm font-semibold">Snake Arcade</p>
            <p className="text-[11px] text-slate-400">Main sambil Tsend bekerja</p>
          </div>
        </div>
        <Badge className="bg-lime-400/15 text-lime-300 border-0">SCORE {score}</Badge>
      </div>
      <div className="p-3 sm:p-4">
        <div className="grid grid-cols-12 gap-[3px] max-w-[300px] mx-auto aspect-square p-2 rounded-xl bg-slate-900 border border-slate-800">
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
                  isHead ? "rounded-[3px] bg-lime-300" :
                  isSnake ? "rounded-[3px] bg-lime-500" :
                  isFood ? "rounded-full bg-rose-400 shadow-[0_0_8px_rgba(251,113,133,.7)]" :
                  "rounded-[2px] bg-slate-800"
                }
              />
            );
          })}
        </div>
        {(over || paused) && (
          <p className="text-center text-xs text-slate-300 mt-2">
            {over ? "Game over — tekan Main semula." : "Permainan dijeda."}
          </p>
        )}
        <div className="flex flex-wrap items-center justify-center gap-2 mt-3">
          <Button size="sm" variant="secondary" onClick={() => setPaused((value) => !value)} disabled={over}>
            {paused ? <Play className="h-3.5 w-3.5 mr-1" /> : <X className="h-3.5 w-3.5 mr-1" />}
            {paused ? "Sambung" : "Jeda"}
          </Button>
          <Button size="sm" variant="outline" className="border-slate-700 bg-slate-900 text-white hover:bg-slate-800" onClick={reset}>
            Main semula
          </Button>
        </div>
        <div className="grid grid-cols-3 gap-1 max-w-[150px] mx-auto mt-3">
          <span />
          <Button size="icon" variant="secondary" aria-label="Atas" onClick={() => turn(0, -1)}>↑</Button>
          <span />
          <Button size="icon" variant="secondary" aria-label="Kiri" onClick={() => turn(-1, 0)}>←</Button>
          <Button size="icon" variant="secondary" aria-label="Bawah" onClick={() => turn(0, 1)}>↓</Button>
          <Button size="icon" variant="secondary" aria-label="Kanan" onClick={() => turn(1, 0)}>→</Button>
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
  const [busy, setBusy] = useState(false);
  const [stage, setStage] = useState<"idle" | "extracting" | "sending">("idle");
  const [progress, setProgress] = useState(0);
  const [sent, setSent] = useState(0);
  const [failed, setFailed] = useState<string[]>([]);
  const [logs, setLogs] = useState<string[]>([]);
  const [hasToken, setHasToken] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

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
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <div className="h-10 w-10 rounded-xl bg-sky-100 text-sky-700 flex items-center justify-center">
              <Archive className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">ZIP Studio</h1>
              <p className="text-sm text-slate-500">Ekstrak arkib dan hantar fail ke Telegram Forum Topic.</p>
            </div>
          </div>
        </div>
        <Badge variant="outline" className={hasToken ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-amber-50 text-amber-700 border-amber-200"}>
          <span className={`h-1.5 w-1.5 rounded-full mr-1.5 ${hasToken ? "bg-emerald-500" : "bg-amber-500"}`} />
          {hasToken ? "Bot token tersedia" : "Bot belum disambung"}
        </Badge>
      </div>

      <section className="surface-card p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Upload className="h-4 w-4 text-sky-600" />
          <h2 className="text-sm font-semibold text-slate-900">1. Pilih arkib ZIP</h2>
        </div>
        <input
          ref={fileInputRef}
          type="file"
          accept=".zip,application/zip"
          className="block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-sky-50 file:px-4 file:py-2 file:text-sm file:font-semibold file:text-sky-700 hover:file:bg-sky-100"
          disabled={busy}
          onChange={(event) => setArchive(event.target.files?.[0] || null)}
        />
        {archive && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
            <div className="flex items-center gap-2 min-w-0">
              <Archive className="h-5 w-5 text-sky-600 shrink-0" />
              <div className="min-w-0">
                <p className="text-sm font-medium text-slate-900 truncate">{archive.name}</p>
                <p className="text-xs text-slate-500">{formatFileSize(archive.size)}</p>
              </div>
            </div>
            <Button size="icon" variant="ghost" onClick={clearArchive} disabled={busy} aria-label="Buang ZIP">
              <X className="h-4 w-4" />
            </Button>
          </div>
        )}
        <p className="text-xs text-slate-500">Had keselamatan: ZIP maksimum 50 MB, 250 fail, 150 MB selepas ekstrak, dan 48 MB setiap fail. ZIP standard sahaja; ZIP64/encrypted tidak disokong.</p>
        <Button onClick={handleExtract} disabled={!archive || busy} className="rounded-xl bg-sky-600 hover:bg-sky-700 text-white">
          {busy && stage === "extracting" ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Archive className="h-4 w-4 mr-2" />}
          Ekstrak ZIP
        </Button>
      </section>

      <section className="surface-card p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-4 w-4 text-sky-600" />
          <h2 className="text-sm font-semibold text-slate-900">2. Pilih Group dan Topic</h2>
        </div>
        <label className="block space-y-1.5">
          <span className="text-xs font-medium text-slate-600">Telegram Group</span>
          <Select value={selectedGroupId || undefined} onValueChange={(value) => { setSelectedGroupId(value); setSelectedTopic("general"); }} disabled={busy}>
            <SelectTrigger className="w-full h-11 rounded-xl bg-white text-sm"><SelectValue placeholder="Pilih group..." /></SelectTrigger>
            <SelectContent>
              {groups.map((group) => <SelectItem key={group.id} value={group.id}>{group.title} ({group.chatId})</SelectItem>)}
            </SelectContent>
          </Select>
        </label>
        {selectedGroup && (
          <>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-600">Destinasi Topic</span>
              <Select value={selectedTopic} onValueChange={setSelectedTopic} disabled={busy}>
                <SelectTrigger className="w-full h-11 rounded-xl bg-white text-sm"><SelectValue placeholder="Pilih Topic" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="general">General (tanpa Topic khusus)</SelectItem>
                  {topics.map((topic) => <SelectItem key={topic.messageThreadId} value={String(topic.messageThreadId)}>{topic.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </label>
            <label className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-3">
              <span className="min-w-0"><span className="block text-xs font-semibold text-slate-800">Cipta Topic automatik mengikut nama folder</span><span className="block text-[11px] text-slate-500">Fail dalam subfolder dihantar ke Topic folder; fail akar ke General.</span></span>
              <input type="checkbox" checked={autoTopicsByFolder} onChange={(event) => setAutoTopicsByFolder(event.target.checked)} disabled={busy} className="h-4 w-4 accent-sky-600" />
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <Input value={topicName} onChange={(event) => setTopicName(event.target.value)} maxLength={128} placeholder="Nama Topic baharu..." disabled={busy} className="h-11 min-w-0 flex-1 rounded-xl text-sm" />
              <Button onClick={handleCreateTopic} disabled={busy || !topicName.trim()} variant="outline" className="rounded-xl">
                <Plus className="h-4 w-4 mr-1.5" /> Cipta Topic
              </Button>
            </div>
            <p className="text-xs text-slate-500">Bot perlu menjadi admin dengan kebenaran mengurus topik. Topic yang dicipta melalui Tsend disimpan dalam pelayar ini; Topic sedia ada tidak boleh disenaraikan secara automatik oleh Telegram Bot API.</p>
          </>
        )}
      </section>

      {entries.length > 0 && (
        <section className="surface-card overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">3. Kandungan ZIP ({entries.length} fail)</h2>
              <p className="text-xs text-slate-500">{formatFileSize(totalBytes)} jumlah · {entries.filter((entry) => entry.file.type.startsWith("image/")).length} imej</p>
            </div>
            <Button onClick={handleSend} disabled={busy || !selectedGroup} className="rounded-xl bg-sky-600 hover:bg-sky-700 text-white">
              {busy && stage === "sending" ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Send className="h-4 w-4 mr-2" />}
              Hantar {entries.length} fail
            </Button>
          </div>
          <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
            {entries.map((entry, index) => (
              <div key={entry.path + index} className="px-5 py-3 flex items-center gap-3">
                {entry.file.type.startsWith("image/") ? <FileImage className="h-4 w-4 text-sky-600 shrink-0" /> : <File className="h-4 w-4 text-slate-400 shrink-0" />}
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-slate-800 truncate">{entry.path}</p>
                  <p className="text-[11px] text-slate-500">{formatFileSize(entry.file.size)}</p>
                </div>
                {entry.file.size > 10 * 1024 * 1024 && <Badge variant="outline">Dokumen</Badge>}
              </div>
            ))}
          </div>
        </section>
      )}

      {busy && (
        <section className="surface-card p-5 space-y-3">
          <div className="flex justify-between items-center gap-2">
            <div>
              <p className="text-sm font-semibold text-slate-900">{stage === "extracting" ? "Mengekstrak ZIP..." : "Menghantar ke Telegram..."}</p>
              <p className="text-xs text-slate-500">{stage === "sending" ? `${sent} berjaya · ${failed.length} gagal · ${entries.length} jumlah` : "Memeriksa dan membaca kandungan arkib"}</p>
            </div>
            <span className="text-sm font-semibold tabular-nums text-sky-700">{progress}%</span>
          </div>
          <Progress value={progress} className="h-2" />
          <div className="flex items-center gap-2 text-xs text-slate-500"><ShieldCheck className="h-4 w-4 text-emerald-600" /> Proses berjalan dalam pelayar; Snake tidak mengawal atau menghentikan penghantaran.</div>
        </section>
      )}

      {busy && <SnakeArcade active={busy} />}

      {logs.length > 0 && (
        <section className="surface-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Log proses</h2>
            {stage === "idle" && <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200"><CheckCircle2 className="h-3 w-3 mr-1" /> Selesai</Badge>}
          </div>
          <div className="max-h-48 overflow-y-auto space-y-1.5 font-mono text-[11px] text-slate-600">
            {logs.map((line, index) => <p key={index} className="break-all">{line}</p>)}
          </div>
          {failed.length > 0 && <p className="text-xs text-rose-600">{failed.length} fail gagal dihantar. Semak log di atas.</p>}
        </section>
      )}
    </div>
  );
}

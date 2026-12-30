"use client";

import { useDeferredValue, useEffect, useMemo, useState } from "react";
import {
  Users,
  Plus,
  Search,
  CheckCircle2,
  XCircle,
  Trash2,
  RefreshCw,
  Loader2,
  Megaphone,
  Send,
  MessageSquare,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { StudioItem } from "@/components/motion-primitives";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { getStoredBotToken } from "@/lib/client-token";
import {
  addGroup,
  deleteGroup,
  getGroups,
  toggleGroup,
  updateGroupTestStatus,
  type StoredGroup,
} from "@/lib/local-store";
import {
  fetchRecentChats,
  sendTestMessage,
  type DetectedChat,
} from "@/lib/telegram-client";

export default function GroupsPage() {
  const [groups, setGroups] = useState<StoredGroup[]>([]);
  const [topicCounts, setTopicCounts] = useState<Record<string, number>>({});
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [groupToDelete, setGroupToDelete] = useState<StoredGroup | null>(null);

  // Manual form
  const [title, setTitle] = useState("");
  const [chatId, setChatId] = useState("");
  const [type, setType] = useState("group");

  // Auto-detect
  const [loadingChats, setLoadingChats] = useState(false);
  const [recentChats, setRecentChats] = useState<DetectedChat[]>([]);
  const [testingId, setTestingId] = useState<string | null>(null);

  const reload = () => {
    setGroups(getGroups());
    try {
      const saved = JSON.parse(localStorage.getItem("tsend_forum_topics_v1") || "{}") as Record<
        string,
        Array<{ messageThreadId: number; name: string }>
      >;
      const counts: Record<string, number> = {};
      for (const [gid, list] of Object.entries(saved)) {
        if (Array.isArray(list)) counts[gid] = list.length;
      }
      setTopicCounts(counts);
    } catch {
      setTopicCounts({});
    }
  };

  useEffect(() => {
    reload();
  }, []);

  const deferredSearch = useDeferredValue(search);
  const filtered = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    return groups.filter(
      (g) => !q || g.title.toLowerCase().includes(q) || g.chatId.includes(q)
    );
  }, [groups, deferredSearch]);

  const handleManualAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !chatId.trim()) {
      toast.error("Sila isi nama dan Chat ID");
      return;
    }
    addGroup({ title, chatId, type });
    setTitle("");
    setChatId("");
    setType("group");
    setOpen(false);
    reload();
    toast.success("Group disimpan");
  };

  const handleDetectChats = async () => {
    const token = getStoredBotToken();
    if (!token) {
      toast.error("Masukkan Telegram Bot Token anda di halaman Settings dahulu.");
      return;
    }
    setLoadingChats(true);
    try {
      const chats = await fetchRecentChats(token);
      setRecentChats(chats);
      if (!chats.length) {
        toast.info("Tiada interaksi terkini. Hantar 1 mesej dalam group dengan bot anda dahulu.");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal mengesan chat");
    } finally {
      setLoadingChats(false);
    }
  };

  const handleTest = async (group: StoredGroup) => {
    const token = getStoredBotToken();
    if (!token) {
      toast.error("Masukkan Telegram Bot Token anda di halaman Settings dahulu.");
      return;
    }
    setTestingId(group.id);
    try {
      await sendTestMessage(token, group.chatId);
      updateGroupTestStatus(group.id, "success", "Sambungan berjaya");
      toast.success(`Mesej ujian dihantar ke "${group.title}"`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Gagal menghantar ujian";
      updateGroupTestStatus(group.id, "failed", msg);
      toast.error(`Ujian gagal: ${msg}`);
    } finally {
      setTestingId(null);
      reload();
    }
  };

  return (
    <div className="space-y-5">
      <AlertDialog open={Boolean(groupToDelete)} onOpenChange={(isOpen) => !isOpen && setGroupToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Padam group?</AlertDialogTitle>
            <AlertDialogDescription>
              Group “{groupToDelete?.title}” akan dibuang daripada storan pelayar ini. Tindakan ini tidak memadam group Telegram.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (!groupToDelete) return;
                deleteGroup(groupToDelete.id);
                setGroupToDelete(null);
                reload();
                toast.success("Group dipadam");
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Padam group
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Studio Header */}
      <header className="flex flex-col justify-between gap-4 border-b border-border pb-5 sm:flex-row sm:items-end">
        <div>
          <span className="studio-eyebrow">Destinasi Penghantaran</span>
          <h1 className="mt-1.5">Groups &amp; Channels</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Senarai sasaran disimpan secara lokal dalam pelayar anda. Pastikan bot adalah Admin.
          </p>
        </div>

        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button className="min-h-[44px] shrink-0 sm:min-h-[40px]">
              <Plus className="h-4 w-4" />
              Tambah Group
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>Tambah Group / Channel</DialogTitle>
            </DialogHeader>

            <Tabs defaultValue="manual" className="mt-2">
              <TabsList className="grid w-full grid-cols-2 rounded-lg">
                <TabsTrigger value="manual">Tambah Manual</TabsTrigger>
                <TabsTrigger value="detect">Kesan Automatik</TabsTrigger>
              </TabsList>

              <TabsContent value="manual" className="mt-4">
                <form onSubmit={handleManualAdd} className="space-y-4">
                  <div className="space-y-1.5">
                    <label htmlFor="group-title-input" className="text-xs font-medium text-foreground">
                      Nama Group / Channel
                    </label>
                    <Input
                      id="group-title-input"
                      name="group-title"
                      placeholder="Contoh: Promo Utama"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="group-chat-id-input" className="text-xs font-medium text-foreground">
                      Chat ID
                    </label>
                    <Input
                      id="group-chat-id-input"
                      name="group-chat-id"
                      placeholder="Contoh: -1001234567890"
                      value={chatId}
                      onChange={(e) => setChatId(e.target.value)}
                      className="font-mono text-sm"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-foreground">Jenis</label>
                    <div className="grid grid-cols-2 gap-2">
                      {["group", "channel"].map((item) => (
                        <button
                          key={item}
                          type="button"
                          onClick={() => setType(item)}
                          className={cn(
                            "min-h-[44px] rounded-lg border px-3 text-sm font-medium capitalize transition-colors",
                            type === item
                              ? "border-primary/50 bg-accent text-accent-foreground"
                              : "border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground"
                          )}
                        >
                          {item}
                        </button>
                      ))}
                    </div>
                  </div>
                  <Button type="submit" className="min-h-[44px] w-full">
                    Simpan Group
                  </Button>
                </form>
              </TabsContent>

              <TabsContent value="detect" className="mt-4 space-y-4">
                <div className="rounded-lg border border-border bg-muted/40 p-3 text-xs text-muted-foreground">
                  Klik butang di bawah untuk mengambil group/channel terkini daripada bot Telegram anda sendiri.
                </div>
                <Button
                  type="button"
                  onClick={handleDetectChats}
                  disabled={loadingChats}
                  variant="outline"
                  className="min-h-[44px] w-full"
                >
                  {loadingChats ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <RefreshCw className="h-4 w-4" />
                  )}
                  Imbas Chat Terkini
                </Button>

                {recentChats.length > 0 && (
                  <div className="max-h-60 space-y-2 overflow-y-auto pr-1 scrollbar-thin">
                    {recentChats.map((chat) => (
                      <div
                        key={chat.chatId}
                        className="flex items-center justify-between gap-3 rounded-lg border border-border bg-muted/25 p-3"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-foreground">{chat.name}</p>
                          <p className="font-mono text-[11px] text-muted-foreground">
                            {chat.chatId} · {chat.type}
                          </p>
                        </div>
                        <Button
                          size="sm"
                          onClick={() => {
                            addGroup({
                              title: chat.name,
                              chatId: chat.chatId,
                              type: chat.type === "channel" ? "channel" : "group",
                            });
                            reload();
                            toast.success(`"${chat.name}" ditambah`);
                          }}
                          className="min-h-[38px] shrink-0"
                        >
                          Tambah
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </TabsContent>
            </Tabs>
          </DialogContent>
        </Dialog>
      </header>

      {/* Search */}
      <div className="surface-card p-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Cari nama group atau Chat ID..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="bg-muted/40 pl-9"
          />
        </div>
      </div>

      {/* Group Cards */}
      {filtered.length === 0 ? (
        <div className="surface-card px-6 py-16 text-center">
          <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-muted/50 text-muted-foreground">
            <Users className="h-5 w-5" />
          </div>
          <p className="text-sm font-semibold text-foreground">Belum ada group</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Tambah secara manual atau kesan automatik menggunakan bot token anda.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {filtered.map((g, index) => (
            <StudioItem
              key={g.id}
              index={index}
              className="surface-card flex flex-col justify-between gap-4 p-4 sm:p-5"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-start gap-3">
                  <div
                    className={cn(
                      "flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border",
                      g.type === "channel"
                        ? "border-indigo-500/25 bg-indigo-500/10 text-indigo-600 dark:text-indigo-400"
                        : "border-primary/25 bg-primary/10 text-primary"
                    )}
                  >
                    {g.type === "channel" ? (
                      <Megaphone className="h-5 w-5" />
                    ) : (
                      <Users className="h-5 w-5" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-foreground">{g.title}</p>
                    <p className="mt-0.5 truncate font-mono text-xs text-muted-foreground">{g.chatId}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      <Badge variant="outline" className="capitalize">
                        {g.type}
                      </Badge>
                      {(topicCounts[g.id] ?? 0) > 0 && (
                        <Badge variant="secondary" className="font-mono tabular-nums">
                          <MessageSquare className="h-3 w-3" />
                          {topicCounts[g.id]} topic
                        </Badge>
                      )}
                      {g.testStatus === "success" && (
                        <Badge
                          variant="outline"
                          className="border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                        >
                          <CheckCircle2 className="h-3 w-3" /> Disahkan
                        </Badge>
                      )}
                      {g.testStatus === "failed" && (
                        <Badge
                          variant="outline"
                          className="border-destructive/30 bg-destructive/10 text-destructive"
                        >
                          <XCircle className="h-3 w-3" /> Gagal ujian
                        </Badge>
                      )}
                    </div>
                  </div>
                </div>
                <Switch
                  checked={g.isActive}
                  onCheckedChange={() => {
                    toggleGroup(g.id);
                    reload();
                  }}
                  aria-label={`Aktifkan ${g.title}`}
                />
              </div>

              {g.testStatus === "failed" && g.testMessage && (
                <p className="rounded-lg border border-destructive/25 bg-destructive/[0.06] px-3 py-2 text-xs text-destructive">
                  {g.testMessage}
                </p>
              )}

              <div className="flex items-center justify-between gap-2 border-t border-border pt-3">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleTest(g)}
                  disabled={testingId === g.id}
                  className="min-h-[40px]"
                >
                  {testingId === g.id ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Send className="h-3.5 w-3.5" />
                  )}
                  Uji Sambungan
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={() => setGroupToDelete(g)}
                  aria-label={`Padam ${g.title}`}
                  className="h-10 w-10 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </StudioItem>
          ))}
        </div>
      )}
    </div>
  );
}

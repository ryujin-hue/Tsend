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

  const reload = () => setGroups(getGroups());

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
    <div className="space-y-6">
      <AlertDialog open={Boolean(groupToDelete)} onOpenChange={(isOpen) => !isOpen && setGroupToDelete(null)}>
        <AlertDialogContent><AlertDialogHeader>
          <AlertDialogTitle>Padam group?</AlertDialogTitle>
          <AlertDialogDescription>Group “{groupToDelete?.title}” akan dibuang daripada storan pelayar ini. Tindakan ini tidak memadam group Telegram.</AlertDialogDescription>
        </AlertDialogHeader><AlertDialogFooter>
          <AlertDialogCancel>Batal</AlertDialogCancel>
          <AlertDialogAction onClick={() => { if (!groupToDelete) return; deleteGroup(groupToDelete.id); setGroupToDelete(null); reload(); toast.success("Group dipadam"); }} className="bg-rose-600 hover:bg-rose-700 text-white">Padam group</AlertDialogAction>
        </AlertDialogFooter></AlertDialogContent>
      </AlertDialog>
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Groups & Channels
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Senarai sasaran disimpan dalam pelayar anda sahaja. Pastikan bot anda adalah Admin.
          </p>
        </div>

        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button className="rounded-xl bg-sky-600 hover:bg-sky-700 text-white shadow-sm">
              <Plus className="h-4 w-4 mr-1.5" />
              Tambah Group
            </Button>
          </DialogTrigger>
          <DialogContent className="rounded-2xl max-w-lg">
            <DialogHeader>
              <DialogTitle>Tambah Group / Channel</DialogTitle>
            </DialogHeader>

            <Tabs defaultValue="manual" className="mt-2">
              <TabsList className="grid grid-cols-2 w-full rounded-xl">
                <TabsTrigger value="manual" className="rounded-lg">
                  Tambah Manual
                </TabsTrigger>
                <TabsTrigger value="detect" className="rounded-lg">
                  Kesan Automatik
                </TabsTrigger>
              </TabsList>

              <TabsContent value="manual" className="mt-4">
                <form onSubmit={handleManualAdd} className="space-y-4">
                  <div className="space-y-1.5">
                    <label htmlFor="group-title-input" className="text-xs font-medium text-slate-700">
                      Nama Group / Channel
                    </label>
                    <Input
                      id="group-title-input"
                      name="group-title"
                      placeholder="Contoh: Promo Utama"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      className="rounded-xl"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="group-chat-id-input" className="text-xs font-medium text-slate-700">
                      Chat ID
                    </label>
                    <Input
                      id="group-chat-id-input"
                      name="group-chat-id"
                      placeholder="Contoh: -1001234567890"
                      value={chatId}
                      onChange={(e) => setChatId(e.target.value)}
                      className="rounded-xl font-mono text-sm"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-slate-700">
                      Jenis
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {["group", "channel"].map((item) => (
                        <button
                          key={item}
                          type="button"
                          onClick={() => setType(item)}
                          className={cn(
                            "py-2.5 px-3 rounded-xl border text-sm font-medium capitalize transition-colors",
                            type === item
                              ? "border-sky-500 bg-sky-50 text-sky-700"
                              : "border-slate-200 text-slate-600 hover:bg-slate-50"
                          )}
                        >
                          {item}
                        </button>
                      ))}
                    </div>
                  </div>
                  <Button
                    type="submit"
                    className="w-full rounded-xl bg-sky-600 hover:bg-sky-700 text-white"
                  >
                    Simpan Group
                  </Button>
                </form>
              </TabsContent>

              <TabsContent value="detect" className="mt-4 space-y-4">
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 text-xs text-slate-600">
                  Klik butang di bawah untuk mengambil group/channel terkini daripada bot Telegram anda sendiri.
                </div>
                <Button
                  type="button"
                  onClick={handleDetectChats}
                  disabled={loadingChats}
                  variant="outline"
                  className="w-full rounded-xl"
                >
                  {loadingChats ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <RefreshCw className="h-4 w-4 mr-2" />
                  )}
                  Imbas Chat Terkini
                </Button>

                {recentChats.length > 0 && (
                  <div className="max-h-60 overflow-y-auto scrollbar-thin space-y-2 pr-1">
                    {recentChats.map((chat) => (
                      <div
                        key={chat.chatId}
                        className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200/80 bg-white"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-slate-900 truncate">
                            {chat.name}
                          </p>
                          <p className="text-xs text-slate-500 font-mono">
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
                          className="rounded-lg bg-sky-600 hover:bg-sky-700 text-white shrink-0"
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
      </div>

      {/* Search */}
      <div className="surface-card p-3">
        <div className="relative">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            placeholder="Cari nama group atau Chat ID..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 rounded-xl bg-slate-50 border-slate-200/80"
          />
        </div>
      </div>

      {/* List */}
      {filtered.length === 0 ? (
        <div className="surface-card py-16 px-6 text-center">
          <div className="h-12 w-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
            <Users className="h-5 w-5" />
          </div>
          <p className="text-sm font-semibold text-slate-900">Belum ada group</p>
          <p className="text-xs text-slate-500 mt-1">
            Tambah secara manual atau kesan automatik menggunakan bot token anda.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((g) => (
            <div
              key={g.id}
              className="surface-card surface-card-interactive animate-card-in p-5 flex flex-col justify-between gap-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <div
                    className={cn(
                      "h-10 w-10 rounded-xl flex items-center justify-center shrink-0",
                      g.type === "channel"
                        ? "bg-indigo-50 text-indigo-600"
                        : "bg-sky-50 text-sky-600"
                    )}
                  >
                    {g.type === "channel" ? (
                      <Megaphone className="h-5 w-5" />
                    ) : (
                      <Users className="h-5 w-5" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">
                      {g.title}
                    </p>
                    <p className="text-xs font-mono text-slate-500 truncate mt-0.5">
                      {g.chatId}
                    </p>
                    <div className="flex items-center gap-1.5 mt-2">
                      <Badge variant="outline" className="text-[11px] capitalize">
                        {g.type}
                      </Badge>
                      {g.testStatus === "success" && (
                        <Badge
                          variant="outline"
                          className="text-[11px] bg-emerald-50 text-emerald-700 border-emerald-200"
                        >
                          <CheckCircle2 className="h-3 w-3 mr-1" /> Disahkan
                        </Badge>
                      )}
                      {g.testStatus === "failed" && (
                        <Badge
                          variant="outline"
                          className="text-[11px] bg-rose-50 text-rose-700 border-rose-200"
                        >
                          <XCircle className="h-3 w-3 mr-1" /> Gagal ujian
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
                <p className="text-xs text-rose-600 bg-rose-50 border border-rose-100 rounded-lg px-3 py-2">
                  {g.testMessage}
                </p>
              )}

              <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleTest(g)}
                  disabled={testingId === g.id}
                  className="rounded-xl"
                >
                  {testingId === g.id ? (
                    <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                  ) : (
                    <Send className="h-3.5 w-3.5 mr-1.5" />
                  )}
                  Uji Sambungan
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={() => {
                    setGroupToDelete(g);
                  }}
                  aria-label={`Padam ${g.title}`}
                  className="h-9 w-9 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

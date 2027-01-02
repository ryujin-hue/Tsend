"use client";

import { MessageSquare, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import type { StoredGroup } from "@/lib/local-store";

export interface SavedZipTopic {
  messageThreadId: number;
  name: string;
}

interface ZipTopicPanelProps {
  groups: StoredGroup[];
  selectedGroupId: string;
  selectedGroup: StoredGroup | null;
  topics: SavedZipTopic[];
  selectedTopic: string;
  topicName: string;
  autoTopicsByFolder: boolean;
  busy: boolean;
  onGroupChange: (groupId: string) => void;
  onTopicChange: (topicId: string) => void;
  onTopicNameChange: (name: string) => void;
  onAutoTopicsChange: (value: boolean) => void;
  onCreateTopic: () => void;
}

export function ZipTopicPanel({
  groups,
  selectedGroupId,
  selectedGroup,
  topics,
  selectedTopic,
  topicName,
  autoTopicsByFolder,
  busy,
  onGroupChange,
  onTopicChange,
  onTopicNameChange,
  onAutoTopicsChange,
  onCreateTopic,
}: ZipTopicPanelProps) {
  return (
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
          onValueChange={onGroupChange}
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
            <Select value={selectedTopic} onValueChange={onTopicChange} disabled={busy}>
              <SelectTrigger className="h-11 w-full rounded-lg bg-card text-sm">
                <SelectValue placeholder="Pilih Topic" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="general">General (tanpa Topic khusus)</SelectItem>
                {topics.map((topic) => (
                  <SelectItem
                    key={topic.messageThreadId}
                    value={String(topic.messageThreadId)}
                  >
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
              onCheckedChange={onAutoTopicsChange}
              disabled={busy}
            />
          </label>

          <div className="space-y-2 border-t border-border pt-3">
            <span className="text-xs font-medium text-muted-foreground">
              Cipta Topic Baharu
            </span>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Input
                value={topicName}
                onChange={(event) => onTopicNameChange(event.target.value)}
                maxLength={128}
                placeholder="Nama Topic baharu..."
                disabled={busy}
                className="h-11 min-w-0 flex-1 text-sm"
              />
              <Button
                onClick={onCreateTopic}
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
  );
}

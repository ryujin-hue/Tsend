"use client";

import Link from "next/link";
import { Check, Search, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { StoredGroup } from "@/lib/local-store";

interface SendGroupPickerProps {
  totalCount: number;
  filteredGroups: StoredGroup[];
  selectedGroups: string[];
  selectedGroupSet: Set<string>;
  grpSearch: string;
  onGrpSearchChange: (value: string) => void;
  onToggleSelectAll: () => void;
  onToggleGroup: (id: string) => void;
}

export function SendGroupPicker({
  totalCount,
  filteredGroups,
  selectedGroups,
  selectedGroupSet,
  grpSearch,
  onGrpSearchChange,
  onToggleSelectAll,
  onToggleGroup,
}: SendGroupPickerProps) {
  return (
    <section className="surface-card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3.5 sm:px-5">
        <div className="flex items-center gap-2">
          <Users className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          <h2 className="text-sm font-semibold text-foreground">2. Pilih Group Sasaran</h2>
          <Badge variant="outline" className="font-mono text-[10.5px] tabular-nums">
            {selectedGroups.length}/{totalCount}
          </Badge>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Cari group..."
              value={grpSearch}
              onChange={(e) => onGrpSearchChange(e.target.value)}
              className="h-9 w-36 bg-muted/40 pl-8 text-xs sm:w-44"
            />
          </div>
          <Button
            size="sm"
            variant="ghost"
            className="min-h-[38px] text-xs text-primary"
            onClick={onToggleSelectAll}
          >
            {selectedGroups.length === filteredGroups.length && filteredGroups.length > 0
              ? "Nyahpilih"
              : "Pilih semua"}
          </Button>
        </div>
      </div>

      <div className="p-4">
        {filteredGroups.length === 0 ? (
          <div className="py-10 text-center">
            <p className="text-sm text-muted-foreground">Tiada group aktif ditemui.</p>
            <Button asChild size="sm" variant="outline" className="mt-3 min-h-[40px]">
              <Link href="/groups">Urus Group</Link>
            </Button>
          </div>
        ) : (
          <div className="grid max-h-64 grid-cols-1 gap-2 overflow-y-auto pr-1 scrollbar-thin sm:grid-cols-2">
            {filteredGroups.map((g) => {
              const active = selectedGroupSet.has(g.id);
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => onToggleGroup(g.id)}
                  className={cn(
                    "flex min-h-[56px] items-center gap-3 rounded-lg border p-3 text-left transition-colors active:scale-[0.99]",
                    active
                      ? "border-primary/60 bg-accent"
                      : "border-border bg-card hover:bg-muted/45"
                  )}
                >
                  <div
                    className={cn(
                      "flex h-5 w-5 shrink-0 items-center justify-center rounded border",
                      active
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-background text-transparent"
                    )}
                  >
                    <Check className="h-3 w-3" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-foreground">{g.title}</p>
                    <p className="truncate font-mono text-[10.5px] text-muted-foreground">
                      {g.chatId}
                    </p>
                  </div>
                  <Badge variant="outline" className="shrink-0 text-[10px] capitalize">
                    {g.type}
                  </Badge>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

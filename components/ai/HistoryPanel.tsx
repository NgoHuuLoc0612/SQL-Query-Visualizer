"use client";
import React, { useState, useEffect } from "react";
import { useAppStore } from "@/lib/store";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/form-elements";
import { Input } from "@/components/ui/form-elements";
import {
  History,
  Star,
  StarOff,
  Trash2,
  Search,
  Play,
  Clock,
  Tag,
  ChevronRight,
} from "lucide-react";
import { QueryHistoryItem } from "@/types";
import { formatDistanceToNow } from "date-fns";
import { cn } from "@/lib/utils";
import { getUser, getQueryHistory, toggleFavorite, deleteQueryHistory } from "@/lib/supabase";
import { useToast } from "@/components/ui/toaster";

const complexityVariant = {
  simple: "success",
  moderate: "info",
  complex: "warning",
  very_complex: "critical",
} as const;

interface HistoryItemCardProps {
  item: QueryHistoryItem;
  onLoad: (item: QueryHistoryItem) => void;
  onDelete: (id: string) => void;
  onToggleFavorite: (id: string, current: boolean) => void;
}

function HistoryItemCard({ item, onLoad, onDelete, onToggleFavorite }: HistoryItemCardProps) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="group border border-border rounded-lg hover:border-primary/30 transition-colors overflow-hidden">
      <div
        className="flex items-start gap-2.5 p-3 cursor-pointer"
        onClick={() => setExpanded(!expanded)}
      >
        {/* Icon */}
        <div className="mt-0.5">
          <Badge variant={complexityVariant[item.analysis?.complexity || "simple"] as any} className="text-[10px] h-5 w-5 p-0 flex items-center justify-center rounded">
            <Clock size={10} />
          </Badge>
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          <p className="text-xs font-medium text-foreground truncate">{item.name || "Unnamed Query"}</p>
          <p className="text-[11px] text-muted-foreground font-mono truncate mt-0.5">
            {item.sql.substring(0, 60)}{item.sql.length > 60 ? "..." : ""}
          </p>
          <div className="flex items-center gap-2 mt-1.5">
            <span className="text-[10px] text-muted-foreground/60">
              {formatDistanceToNow(new Date(item.created_at), { addSuffix: true })}
            </span>
            {item.analysis && (
              <Badge variant={complexityVariant[item.analysis.complexity] as any} className="text-[10px] h-4">
                {item.analysis.complexity}
              </Badge>
            )}
            {item.tags?.map((tag) => (
              <Badge key={tag} variant="outline" className="text-[10px] h-4">
                {tag}
              </Badge>
            ))}
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
          <Button
            variant="ghost"
            size="icon"
            className="h-6 w-6"
            onClick={(e) => {
              e.stopPropagation();
              onToggleFavorite(item.id, item.is_favorite);
            }}
          >
            {item.is_favorite ? (
              <Star size={12} className="text-amber-400 fill-amber-400" />
            ) : (
              <StarOff size={12} />
            )}
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-6 w-6"
            onClick={(e) => {
              e.stopPropagation();
              onLoad(item);
            }}
          >
            <Play size={12} className="text-primary" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-6 w-6 hover:text-destructive"
            onClick={(e) => {
              e.stopPropagation();
              onDelete(item.id);
            }}
          >
            <Trash2 size={12} />
          </Button>
        </div>

        <ChevronRight
          size={14}
          className={cn(
            "shrink-0 text-muted-foreground/40 transition-transform",
            expanded && "rotate-90"
          )}
        />
      </div>

      {expanded && (
        <div className="border-t border-border bg-background/50 p-3">
          <pre className="text-[10px] font-mono text-muted-foreground whitespace-pre-wrap max-h-[120px] overflow-y-auto">
            {item.sql}
          </pre>
          {item.analysis && (
            <div className="grid grid-cols-3 gap-2 mt-2">
              <div className="text-center bg-secondary/40 rounded p-1.5">
                <p className="text-sm font-bold text-foreground">{item.analysis.tables.length}</p>
                <p className="text-[10px] text-muted-foreground">Tables</p>
              </div>
              <div className="text-center bg-secondary/40 rounded p-1.5">
                <p className="text-sm font-bold text-foreground">{item.analysis.joins.length}</p>
                <p className="text-[10px] text-muted-foreground">Joins</p>
              </div>
              <div className="text-center bg-secondary/40 rounded p-1.5">
                <p className="text-sm font-bold text-foreground">{item.analysis.aggregates.length}</p>
                <p className="text-[10px] text-muted-foreground">Agg.</p>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ──────────────────────────────────────────
// Main History Panel
// ──────────────────────────────────────────

export function HistoryPanel() {
  const { history, setHistory, setSql, setAnalysis, setAiAnalysis } = useAppStore();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | "favorites">("all");
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    loadHistory();
  }, []);

  const loadHistory = async () => {
    setIsLoading(true);
    try {
      const user = await getUser();
      if (user) {
        const { data } = await getQueryHistory(user.id);
        if (data) setHistory(data);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleLoad = (item: QueryHistoryItem) => {
    setSql(item.sql);
    if (item.analysis) setAnalysis(item.analysis);
    if (item.ai_analysis) setAiAnalysis(item.ai_analysis);
    toast({ title: "Query loaded", description: item.name, variant: "success" as any });
  };

  const handleDelete = async (id: string) => {
    await deleteQueryHistory(id);
    setHistory(history.filter((h) => h.id !== id));
    toast({ title: "Deleted", description: "Query removed from history" });
  };

  const handleToggleFavorite = async (id: string, current: boolean) => {
    await toggleFavorite(id, current);
    setHistory(
      history.map((h) => (h.id === id ? { ...h, is_favorite: !current } : h))
    );
  };

  const filtered = history.filter((item) => {
    const matchesSearch =
      !search ||
      item.sql.toLowerCase().includes(search.toLowerCase()) ||
      item.name?.toLowerCase().includes(search.toLowerCase());
    const matchesFilter = filter === "all" || item.is_favorite;
    return matchesSearch && matchesFilter;
  });

  return (
    <div className="flex flex-col h-full">
      {/* Toolbar */}
      <div className="p-3 space-y-2 border-b border-border">
        <div className="relative">
          <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="pl-7 h-8 text-xs"
            placeholder="Search queries..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="flex gap-1">
          {(["all", "favorites"] as const).map((f) => (
            <Button
              key={f}
              variant={filter === f ? "secondary" : "ghost"}
              size="sm"
              className="h-6 text-[11px] px-2"
              onClick={() => setFilter(f)}
            >
              {f === "favorites" && <Star size={10} className="mr-1" />}
              {f === "all" ? `All (${history.length})` : `Favorites (${history.filter(h => h.is_favorite).length})`}
            </Button>
          ))}
          <Button
            variant="ghost"
            size="sm"
            className="h-6 text-[11px] px-2 ml-auto"
            onClick={loadHistory}
          >
            Refresh
          </Button>
        </div>
      </div>

      {/* List */}
      <ScrollArea className="flex-1">
        <div className="p-3 space-y-2">
          {isLoading ? (
            Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-16 rounded-lg bg-secondary/30 shimmer" />
            ))
          ) : filtered.length === 0 ? (
            <div className="text-center py-10">
              <History size={24} className="mx-auto text-muted-foreground/40 mb-2" />
              <p className="text-sm text-muted-foreground">
                {search ? "No queries match your search" : "No query history yet"}
              </p>
              <p className="text-xs text-muted-foreground/60 mt-1">
                Analyze SQL queries to build your history
              </p>
            </div>
          ) : (
            filtered.map((item) => (
              <HistoryItemCard
                key={item.id}
                item={item}
                onLoad={handleLoad}
                onDelete={handleDelete}
                onToggleFavorite={handleToggleFavorite}
              />
            ))
          )}
        </div>
      </ScrollArea>
    </div>
  );
}

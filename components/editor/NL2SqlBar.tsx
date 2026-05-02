"use client";
import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/form-elements";
import { Badge } from "@/components/ui/badge";
import { useAppStore } from "@/lib/store";
import { useToast } from "@/components/ui/toaster";
import {
  Wand2,
  Sparkles,
  Loader2,
  Copy,
  Play,
  X,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { cn } from "@/lib/utils";

const EXAMPLE_PROMPTS = [
  "Show all customers who made more than 5 orders in the last 30 days, grouped by region",
  "Find top 10 products by revenue this quarter with month-over-month growth",
  "Get users who haven't logged in for 90 days but have active subscriptions",
  "Calculate average order value by customer segment, only for completed orders",
];

interface NL2SqlDialogProps {
  onInsert: (sql: string) => void;
  schemaContext?: string;
}

export function NL2SqlBar({ onInsert, schemaContext }: NL2SqlDialogProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [description, setDescription] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<{ sql: string; explanation: string } | null>(null);
  const { toast } = useToast();

  const handleGenerate = async () => {
    if (!description.trim()) return;
    setIsLoading(true);
    setResult(null);

    try {
      const res = await fetch("/api/ai/nl2sql", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description, schemaContext }),
      });

      if (!res.ok) throw new Error(await res.text());
      const data = await res.json();
      setResult(data);
    } catch (err: any) {
      toast({ title: "Generation failed", description: err.message, variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  };

  const handleInsert = () => {
    if (!result?.sql) return;
    onInsert(result.sql);
    setIsOpen(false);
    setResult(null);
    setDescription("");
    toast({ title: "SQL inserted into editor", variant: "success" as any });
  };

  return (
    <div className="border-b border-border bg-card/30">
      {/* Toggle bar */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex items-center gap-2.5 px-4 py-2 text-xs text-muted-foreground hover:text-foreground hover:bg-secondary/30 transition-colors"
      >
        <Wand2 size={12} className="text-primary" />
        <span>Natural Language to SQL</span>
        <Badge variant="secondary" className="text-[10px] h-4 px-1.5">AI</Badge>
        <div className="ml-auto">{isOpen ? <ChevronUp size={12} /> : <ChevronDown size={12} />}</div>
      </button>

      {/* Expandable body */}
      {isOpen && (
        <div className="px-4 pb-4 space-y-3 animate-fade-in">
          {/* Example prompts */}
          <div className="flex flex-wrap gap-1.5">
            {EXAMPLE_PROMPTS.map((p, i) => (
              <button
                key={i}
                onClick={() => setDescription(p)}
                className="text-[11px] text-muted-foreground hover:text-foreground bg-secondary/40 hover:bg-secondary/70 border border-border/60 px-2 py-1 rounded-full transition-colors max-w-[220px] truncate"
              >
                {p}
              </button>
            ))}
          </div>

          {/* Input */}
          <div className="flex gap-2">
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && e.ctrlKey) handleGenerate();
              }}
              placeholder="Describe what you want to query in plain English..."
              className="min-h-0 h-9 py-2 text-xs resize-none flex-1"
            />
            <Button
              size="sm"
              className="h-9 gap-1.5 shrink-0"
              onClick={handleGenerate}
              disabled={isLoading || !description.trim()}
            >
              {isLoading ? (
                <Loader2 size={12} className="animate-spin" />
              ) : (
                <Sparkles size={12} />
              )}
              {isLoading ? "Generating..." : "Generate SQL"}
            </Button>
          </div>

          {/* Result */}
          {result && (
            <div className="space-y-2 animate-fade-in">
              <div className="relative">
                <pre className="text-[11px] font-mono text-foreground/90 bg-background border border-border rounded-lg p-3 overflow-x-auto whitespace-pre-wrap leading-relaxed max-h-[200px] overflow-y-auto">
                  {result.sql}
                </pre>
                <div className="absolute top-2 right-2 flex gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6 bg-card/80"
                    onClick={() => {
                      navigator.clipboard.writeText(result.sql);
                      toast({ title: "Copied!", variant: "success" as any });
                    }}
                  >
                    <Copy size={10} />
                  </Button>
                </div>
              </div>
              {result.explanation && (
                <p className="text-[11px] text-muted-foreground">{result.explanation}</p>
              )}
              <div className="flex gap-2">
                <Button size="sm" className="h-7 gap-1.5 text-xs" onClick={handleInsert}>
                  <Play size={10} fill="currentColor" />
                  Use this SQL
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 text-xs"
                  onClick={() => setResult(null)}
                >
                  Regenerate
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

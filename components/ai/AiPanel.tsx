"use client";
import React, { useState, useRef, useEffect } from "react";
import { useAppStore } from "@/lib/store";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/form-elements";
import { Textarea } from "@/components/ui/form-elements";
import {
  Sparkles,
  AlertTriangle,
  Info,
  CheckCircle2,
  XCircle,
  Loader2,
  Send,
  Copy,
  ChevronDown,
  ChevronUp,
  BarChart2,
  Lightbulb,
  Code2,
  Zap,
} from "lucide-react";
import { AiSuggestion, AiAnalysisResult } from "@/types";
import { cn } from "@/lib/utils";
import { useToast } from "@/components/ui/toaster";

// ──────────────────────────────────────────
// Suggestion Card
// ──────────────────────────────────────────

function SuggestionCard({ suggestion }: { suggestion: AiSuggestion }) {
  const [expanded, setExpanded] = useState(false);
  const { toast } = useToast();

  const severityConfig = {
    info: { color: "info" as const, icon: <Info size={13} />, bg: "bg-blue-500/10 border-blue-500/20" },
    warning: { color: "warning" as const, icon: <AlertTriangle size={13} />, bg: "bg-amber-500/10 border-amber-500/20" },
    critical: { color: "critical" as const, icon: <XCircle size={13} />, bg: "bg-red-500/10 border-red-500/20" },
  };
  const typeIcon = {
    index: <BarChart2 size={12} />,
    rewrite: <Code2 size={12} />,
    performance: <Zap size={12} />,
    antipattern: <AlertTriangle size={12} />,
    style: <Lightbulb size={12} />,
  };

  const cfg = severityConfig[suggestion.severity];

  return (
    <div className={cn("rounded-lg border p-3 space-y-2.5", cfg.bg)}>
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2">
          <span className="mt-0.5 text-muted-foreground">{cfg.icon}</span>
          <div>
            <p className="text-sm font-medium text-foreground leading-tight">{suggestion.title}</p>
            <div className="flex items-center gap-1.5 mt-1">
              <Badge variant={cfg.color} className="text-[10px] h-4 gap-0.5">
                {typeIcon[suggestion.type as keyof typeof typeIcon]}
                {suggestion.type}
              </Badge>
              {suggestion.estimatedImprovement && (
                <span className="text-[10px] text-emerald-400">{suggestion.estimatedImprovement}</span>
              )}
            </div>
          </div>
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="h-6 w-6 shrink-0"
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
        </Button>
      </div>

      <p className="text-xs text-muted-foreground leading-relaxed">{suggestion.description}</p>

      {expanded && (
        <div className="space-y-2 pt-1">
          {suggestion.originalSql && (
            <div>
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground/60 font-semibold mb-1">Original</p>
              <pre className="text-[11px] font-mono text-red-300/80 bg-red-500/10 border border-red-500/20 rounded p-2 overflow-x-auto whitespace-pre-wrap">
                {suggestion.originalSql}
              </pre>
            </div>
          )}
          {suggestion.suggestedSql && (
            <div>
              <div className="flex items-center justify-between mb-1">
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground/60 font-semibold">Suggested</p>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-5 w-5"
                  onClick={() => {
                    navigator.clipboard.writeText(suggestion.suggestedSql!);
                    toast({ title: "Copied!", variant: "success" as any });
                  }}
                >
                  <Copy size={10} />
                </Button>
              </div>
              <pre className="text-[11px] font-mono text-emerald-300/80 bg-emerald-500/10 border border-emerald-500/20 rounded p-2 overflow-x-auto whitespace-pre-wrap">
                {suggestion.suggestedSql}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ──────────────────────────────────────────
// AI Chat Interface
// ──────────────────────────────────────────

function AiChat({ sql }: { sql: string }) {
  const [messages, setMessages] = useState<{ role: "user" | "ai"; content: string }[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const sendMessage = async () => {
    if (!input.trim() || isLoading) return;
    const userMsg = input.trim();
    setInput("");
    setMessages((prev) => [...prev, { role: "user", content: userMsg }]);
    setIsLoading(true);

    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: userMsg,
          sql,
          history: messages.map((m) => ({
            role: m.role === "user" ? "user" : "model",
            parts: [{ text: m.content }],
          })),
        }),
      });
      const data = await res.json();
      setMessages((prev) => [...prev, { role: "ai", content: data.response }]);
    } catch {
      setMessages((prev) => [...prev, { role: "ai", content: "Error communicating with AI. Please try again." }]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-full">
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-3 space-y-3">
        {messages.length === 0 && (
          <div className="text-center py-8">
            <Sparkles size={24} className="mx-auto text-primary/50 mb-2" />
            <p className="text-sm text-muted-foreground">Ask anything about your SQL query</p>
            <div className="flex flex-wrap gap-1.5 justify-center mt-3">
              {["What does this query do?", "How can I optimize this?", "Explain the joins", "Add an index hint"].map((q) => (
                <button
                  key={q}
                  onClick={() => setInput(q)}
                  className="text-[11px] px-2 py-1 rounded-full border border-border hover:border-primary/50 hover:bg-secondary/50 text-muted-foreground hover:text-foreground transition-colors"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        )}
        {messages.map((msg, i) => (
          <div key={i} className={cn("flex gap-2", msg.role === "user" ? "justify-end" : "justify-start")}>
            {msg.role === "ai" && (
              <div className="w-6 h-6 rounded-full bg-primary/20 border border-primary/30 flex items-center justify-center shrink-0 mt-0.5">
                <Sparkles size={11} className="text-primary" />
              </div>
            )}
            <div
              className={cn(
                "max-w-[85%] text-xs rounded-lg px-3 py-2 leading-relaxed",
                msg.role === "user"
                  ? "bg-primary text-primary-foreground"
                  : "bg-secondary border border-border text-foreground"
              )}
            >
              {msg.role === "ai" ? (
                <div className="whitespace-pre-wrap font-mono text-[11px]">{msg.content}</div>
              ) : (
                msg.content
              )}
            </div>
          </div>
        ))}
        {isLoading && (
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-full bg-primary/20 border border-primary/30 flex items-center justify-center shrink-0">
              <Sparkles size={11} className="text-primary" />
            </div>
            <div className="bg-secondary border border-border rounded-lg px-3 py-2">
              <div className="flex gap-1">
                <div className="ai-thinking-dot w-1.5 h-1.5 rounded-full bg-primary/60" />
                <div className="ai-thinking-dot w-1.5 h-1.5 rounded-full bg-primary/60" />
                <div className="ai-thinking-dot w-1.5 h-1.5 rounded-full bg-primary/60" />
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="p-3 border-t border-border">
        <div className="flex gap-2">
          <Textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                sendMessage();
              }
            }}
            placeholder="Ask about this query..."
            className="min-h-0 h-9 py-2 text-xs resize-none"
          />
          <Button size="icon" className="h-9 w-9 shrink-0" onClick={sendMessage} disabled={isLoading || !input.trim()}>
            <Send size={13} />
          </Button>
        </div>
      </div>
    </div>
  );
}

// ──────────────────────────────────────────
// Main AI Panel
// ──────────────────────────────────────────

interface AiPanelProps {
  onAnalyzeWithAI: () => Promise<void>;
}

export function AiPanel({ onAnalyzeWithAI }: AiPanelProps) {
  const { aiAnalysis, isAiAnalyzing, sql } = useAppStore();
  const [activeView, setActiveView] = useState<"analysis" | "chat" | "optimize">("analysis");
  const { toast } = useToast();

  if (!aiAnalysis && !isAiAnalyzing) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-4 p-6 text-center">
        <div className="w-16 h-16 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center">
          <Sparkles size={28} className="text-primary" />
        </div>
        <div>
          <h3 className="font-display font-semibold text-foreground">AI Query Analysis</h3>
          <p className="text-sm text-muted-foreground mt-1.5 max-w-[240px] leading-relaxed">
            Get AI-powered insights, performance recommendations, and query optimization suggestions
          </p>
        </div>
        <Button onClick={onAnalyzeWithAI} className="gap-2" disabled={!sql.trim()}>
          <Sparkles size={14} />
          Analyze with Gemini
        </Button>
      </div>
    );
  }

  if (isAiAnalyzing) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-4 p-6 text-center">
        <div className="w-16 h-16 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center">
          <Loader2 size={28} className="text-primary animate-spin" />
        </div>
        <div>
          <h3 className="font-display font-semibold text-foreground">Analyzing with Gemini...</h3>
          <p className="text-sm text-muted-foreground mt-1.5">
            Examining query structure, performance, and optimization opportunities
          </p>
        </div>
        <div className="flex gap-2 mt-2">
          {["Parsing AST", "Checking patterns", "Generating insights"].map((step, i) => (
            <Badge key={i} variant="secondary" className="text-[10px] gap-1 animate-pulse" style={{ animationDelay: `${i * 0.3}s` }}>
              <Sparkles size={8} />
              {step}
            </Badge>
          ))}
        </div>
      </div>
    );
  }

  if (!aiAnalysis) return null;

  const criticalCount = aiAnalysis.suggestions.filter((s) => s.severity === "critical").length;
  const warningCount = aiAnalysis.suggestions.filter((s) => s.severity === "warning").length;

  return (
    <div className="flex flex-col h-full">
      {/* Sub-tabs */}
      <div className="flex border-b border-border px-3 pt-2 gap-1">
        {(["analysis", "chat", "optimize"] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveView(tab)}
            className={cn(
              "px-3 py-1.5 text-xs font-medium rounded-t-md -mb-px border-b-2 transition-colors capitalize",
              activeView === tab
                ? "border-primary text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground"
            )}
          >
            {tab}
            {tab === "analysis" && criticalCount > 0 && (
              <Badge variant="critical" className="ml-1.5 text-[9px] h-3.5 px-1">{criticalCount}</Badge>
            )}
          </button>
        ))}
        <div className="ml-auto flex items-center gap-1 mb-1">
          <Button variant="ghost" size="sm" className="h-6 text-[10px] gap-1" onClick={onAnalyzeWithAI}>
            <Sparkles size={10} />
            Re-analyze
          </Button>
        </div>
      </div>

      <div className="flex-1 overflow-hidden">
        {activeView === "analysis" && (
          <ScrollArea className="h-full">
            <div className="p-3 space-y-3">
              {/* Summary */}
              <div className="bg-secondary/50 border border-border rounded-lg p-3">
                <div className="flex items-center gap-1.5 mb-2">
                  <Info size={13} className="text-primary" />
                  <span className="text-xs font-semibold text-foreground">Summary</span>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">{aiAnalysis.summary}</p>
              </div>

              {/* Performance meter */}
              <div className="bg-secondary/50 border border-border rounded-lg p-3">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-foreground">Performance</span>
                  <Badge
                    variant={
                      aiAnalysis.estimatedPerformance.toLowerCase().includes("excellent")
                        ? "success"
                        : aiAnalysis.estimatedPerformance.toLowerCase().includes("good")
                        ? "info"
                        : aiAnalysis.estimatedPerformance.toLowerCase().includes("fair")
                        ? "warning"
                        : "critical"
                    }
                    className="text-[10px]"
                  >
                    {aiAnalysis.estimatedPerformance.split(" ")[0]}
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground">{aiAnalysis.complexity}</p>
              </div>

              {/* Issues summary */}
              {(criticalCount > 0 || warningCount > 0) && (
                <div className="flex gap-2">
                  {criticalCount > 0 && (
                    <div className="flex-1 bg-red-500/10 border border-red-500/20 rounded-lg p-2 text-center">
                      <p className="text-lg font-bold text-red-400">{criticalCount}</p>
                      <p className="text-[10px] text-red-400/70">Critical</p>
                    </div>
                  )}
                  {warningCount > 0 && (
                    <div className="flex-1 bg-amber-500/10 border border-amber-500/20 rounded-lg p-2 text-center">
                      <p className="text-lg font-bold text-amber-400">{warningCount}</p>
                      <p className="text-[10px] text-amber-400/70">Warnings</p>
                    </div>
                  )}
                </div>
              )}

              {/* Suggestions */}
              <div>
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground/60 font-semibold mb-2">
                  Suggestions ({aiAnalysis.suggestions.length})
                </p>
                <div className="space-y-2">
                  {aiAnalysis.suggestions.map((s) => (
                    <SuggestionCard key={s.id} suggestion={s} />
                  ))}
                </div>
              </div>

              {/* Index recommendations */}
              {aiAnalysis.indexRecommendations.length > 0 && (
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-muted-foreground/60 font-semibold mb-2">
                    Index Recommendations
                  </p>
                  <div className="space-y-1.5">
                    {aiAnalysis.indexRecommendations.map((idx, i) => (
                      <div key={i} className="flex items-start gap-2 bg-secondary/40 border border-border rounded-lg p-2">
                        <BarChart2 size={12} className="text-primary mt-0.5 shrink-0" />
                        <code className="text-[11px] font-mono text-foreground/80 break-all">{idx}</code>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </ScrollArea>
        )}

        {activeView === "chat" && <AiChat sql={sql} />}

        {activeView === "optimize" && (
          <ScrollArea className="h-full">
            <div className="p-3 space-y-3">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <p className="text-xs font-semibold text-foreground">Optimized Query</p>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-6 text-[10px] gap-1"
                    onClick={() => {
                      if (aiAnalysis.optimizedQuery) {
                        navigator.clipboard.writeText(aiAnalysis.optimizedQuery);
                        toast({ title: "Copied optimized query!", variant: "success" as any });
                      }
                    }}
                    disabled={!aiAnalysis.optimizedQuery}
                  >
                    <Copy size={10} />
                    Copy
                  </Button>
                </div>
                {aiAnalysis.optimizedQuery ? (
                  <pre className="text-[11px] font-mono text-foreground/90 bg-background border border-border rounded-lg p-3 overflow-x-auto whitespace-pre-wrap leading-relaxed">
                    {aiAnalysis.optimizedQuery}
                  </pre>
                ) : (
                  <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-lg p-4 text-center">
                    <CheckCircle2 size={20} className="mx-auto text-emerald-400 mb-2" />
                    <p className="text-sm text-emerald-400">Query is already well-optimized!</p>
                  </div>
                )}
              </div>
              <div>
                <p className="text-xs font-semibold text-foreground mb-2">Explanation</p>
                <p className="text-xs text-muted-foreground leading-relaxed">{aiAnalysis.explanation}</p>
              </div>
            </div>
          </ScrollArea>
        )}
      </div>
    </div>
  );
}

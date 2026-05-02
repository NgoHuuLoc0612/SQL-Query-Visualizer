"use client";
import React, { useState, useCallback, useRef } from "react";
import { ReactFlowProvider } from "reactflow";
import dynamic from "next/dynamic";
import { useAppStore } from "@/lib/store";
import { parseSQLClient, formatSQLClient } from "@/lib/sql-client";
import { buildFlowFromAnalysis } from "@/lib/flow-builder";
import { SqlEditor } from "@/components/editor/SqlEditor";
import { NL2SqlBar } from "@/components/editor/NL2SqlBar";
import { AiPanel } from "@/components/ai/AiPanel";
import { AnalysisPanel } from "@/components/ai/AnalysisPanel";
import { HistoryPanel } from "@/components/ai/HistoryPanel";
import { SchemaPanel } from "@/components/ai/SchemaPanel";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/toaster";
import {
  Sparkles, History, Database, BarChart2,
  PanelLeftClose, PanelLeftOpen,
  User, Zap, Loader2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { getUser, signOut, saveQueryHistory } from "@/lib/supabase";

const FlowCanvas = dynamic(() => import("@/components/flow/FlowCanvas"), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full flex items-center justify-center bg-[hsl(var(--canvas-bg))]">
      <div className="flex flex-col items-center gap-3">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
        <span className="text-xs text-muted-foreground">Loading canvas...</span>
      </div>
    </div>
  ),
});

const SIDEBAR_TABS = [
  { id: "visualizer" as const, label: "Analysis", icon: BarChart2 },
  { id: "ai" as const, label: "AI", icon: Sparkles },
  { id: "history" as const, label: "History", icon: History },
  { id: "schema" as const, label: "Schema", icon: Database },
];

function useResizablePanel(initial = 400, min = 260, max = 700) {
  const [width, setWidth] = useState(initial);
  const drag = useRef({ active: false, startX: 0, startW: 0 });
  const startResize = useCallback((e: React.MouseEvent) => {
    drag.current = { active: true, startX: e.clientX, startW: width };
    const move = (ev: MouseEvent) => {
      if (!drag.current.active) return;
      setWidth(Math.max(min, Math.min(max, drag.current.startW + ev.clientX - drag.current.startX)));
    };
    const up = () => {
      drag.current.active = false;
      document.removeEventListener("mousemove", move);
      document.removeEventListener("mouseup", up);
      document.body.style.userSelect = "";
      document.body.style.cursor = "";
    };
    document.addEventListener("mousemove", move);
    document.addEventListener("mouseup", up);
    document.body.style.userSelect = "none";
    document.body.style.cursor = "col-resize";
  }, [width, min, max]);
  return { width, startResize };
}

export default function DashboardPage() {
  const {
    sql, setSql,
    setAnalysis, analysis,
    setNodes, setEdges,
    isAnalyzing, setIsAnalyzing,
    setAnalysisError,
    isAiAnalyzing, setIsAiAnalyzing,
    setAiAnalysis,
    activeTab, setActiveTab,
    isPanelCollapsed, togglePanel,
    addToHistory,
  } = useAppStore();

  const { toast } = useToast();
  const [editorHeight, setEditorHeight] = useState(42);
  const [schemaContext, setSchemaContext] = useState("");
  const editorDrag = useRef({ active: false, startY: 0, startH: 0 });
  const containerRef = useRef<HTMLDivElement>(null);
  const { width: sidebarWidth, startResize: startSidebarResize } = useResizablePanel(390);

  // ── Analyze ──
  const handleAnalyze = useCallback(async (sqlInput: string) => {
    if (!sqlInput.trim()) {
      toast({ title: "Empty query", description: "Enter a SQL query to visualize", variant: "destructive" });
      return;
    }
    setIsAnalyzing(true);
    setAnalysisError(null);
    try {
      const parsed = await parseSQLClient(sqlInput);
      setAnalysis(parsed);
      const { nodes, edges } = buildFlowFromAnalysis(parsed);
      setNodes(nodes);
      setEdges(edges);
      getUser().then(async (user) => {
        if (user) {
          const { data } = await saveQueryHistory(user.id, sqlInput, parsed);
          if (data) addToHistory(data as any);
        }
      });
      toast({
        title: "Query visualized ✓",
        description: `${parsed.tables.length} tables · ${parsed.joins.length} joins · ${parsed.complexity}`,
        variant: "success" as any,
      });
    } catch (err) {
      const msg = (err as Error).message;
      setAnalysisError(msg);
      toast({ title: "Parse error", description: msg, variant: "destructive" });
    } finally {
      setIsAnalyzing(false);
    }
  }, [setIsAnalyzing, setAnalysis, setNodes, setEdges, setAnalysisError, addToHistory, toast]);

  // ── Format ──
  const handleFormat = useCallback(async (sqlInput: string) => {
    try {
      const formatted = await formatSQLClient(sqlInput);
      setSql(formatted);
      toast({ title: "SQL formatted", variant: "success" as any });
    } catch {
      toast({ title: "Format failed", variant: "destructive" });
    }
  }, [setSql, toast]);

  // ── AI ──
  const handleAiAnalyze = useCallback(async () => {
    if (!sql.trim()) { toast({ title: "Empty query", variant: "destructive" }); return; }
    setIsAiAnalyzing(true);
    setActiveTab("ai");
    try {
      let cur = analysis;
      if (!cur) {
        cur = await parseSQLClient(sql);
        setAnalysis(cur);
        const { nodes, edges } = buildFlowFromAnalysis(cur);
        setNodes(nodes); setEdges(edges);
      }
      const res = await fetch("/api/ai/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sql, analysis: cur, schemaContext: schemaContext || undefined }),
      });
      if (!res.ok) throw new Error(await res.text());
      const data = await res.json();
      setAiAnalysis(data);
      toast({ title: "AI analysis complete", description: `${data.suggestions?.length || 0} suggestions`, variant: "success" as any });
    } catch (err) {
      toast({ title: "AI error", description: (err as Error).message, variant: "destructive" });
    } finally {
      setIsAiAnalyzing(false);
    }
  }, [sql, schemaContext, analysis, setIsAiAnalyzing, setAiAnalysis, setActiveTab, setAnalysis, setNodes, setEdges, toast]);

  // ── Editor vertical resize ──
  const startEditorResize = useCallback((e: React.MouseEvent) => {
    editorDrag.current = { active: true, startY: e.clientY, startH: editorHeight };
    const move = (ev: MouseEvent) => {
      if (!editorDrag.current.active || !containerRef.current) return;
      const ch = containerRef.current.getBoundingClientRect().height;
      const delta = ((ev.clientY - editorDrag.current.startY) / ch) * 100;
      setEditorHeight(Math.max(20, Math.min(75, editorDrag.current.startH + delta)));
    };
    const up = () => {
      editorDrag.current.active = false;
      document.removeEventListener("mousemove", move);
      document.removeEventListener("mouseup", up);
      document.body.style.userSelect = "";
      document.body.style.cursor = "";
    };
    document.addEventListener("mousemove", move);
    document.addEventListener("mouseup", up);
    document.body.style.userSelect = "none";
    document.body.style.cursor = "row-resize";
  }, [editorHeight]);

  return (
    <div className="flex flex-col h-screen bg-background overflow-hidden">
      {/* ────────── Navbar ────────── */}
      <header className="flex items-center justify-between px-4 py-2 border-b border-border bg-card/80 backdrop-blur-sm shrink-0 z-20">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-primary/20 border border-primary/30 flex items-center justify-center">
              <Zap size={14} className="text-primary" />
            </div>
            <span className="font-display font-bold text-sm tracking-tight">
              SQL<span className="text-primary">Viz</span>
            </span>
          </div>
          <div className="h-4 w-px bg-border" />
          <span className="text-xs text-muted-foreground hidden md:block">Query Visualizer & AI Optimizer</span>
        </div>

        <div className="flex items-center gap-2">
          <Badge variant="outline" className="text-[10px] h-5 gap-1 hidden sm:flex">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            Gemini Pro
          </Badge>
          <Button
            variant="outline"
            size="sm"
            className="h-8 gap-1.5 text-xs"
            onClick={handleAiAnalyze}
            disabled={isAiAnalyzing || !sql.trim()}
          >
            {isAiAnalyzing ? <Loader2 size={12} className="animate-spin" /> : <Sparkles size={12} />}
            <span className="hidden sm:block">{isAiAnalyzing ? "Analyzing..." : "AI Analyze"}</span>
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="h-8 gap-1.5 text-xs"
            onClick={() => signOut().then(() => (window.location.href = "/login"))}
          >
            <User size={13} />
            <span className="hidden sm:block">Account</span>
          </Button>
        </div>
      </header>

      {/* ────────── Main ────────── */}
      <div className="flex flex-1 overflow-hidden">
        {/* Editor + Canvas */}
        <div className="flex flex-col flex-1 overflow-hidden min-w-0" ref={containerRef}>
          {/* NL to SQL bar */}
          <NL2SqlBar
            onInsert={(s) => { setSql(s); handleAnalyze(s); }}
            schemaContext={schemaContext}
          />

          {/* Monaco editor pane */}
          <div className="overflow-hidden border-b border-border" style={{ height: `${editorHeight}%` }}>
            <SqlEditor
              onAnalyze={handleAnalyze}
              onFormat={handleFormat}
              isAnalyzing={isAnalyzing}
            />
          </div>

          {/* Drag handle */}
          <div
            onMouseDown={startEditorResize}
            className="h-1 shrink-0 cursor-row-resize bg-border hover:bg-primary/40 transition-colors group relative z-10"
          >
            <div className="absolute left-1/2 -translate-x-1/2 top-1/2 -translate-y-1/2 w-10 h-[3px] rounded-full bg-border group-hover:bg-primary/60 transition-colors" />
          </div>

          {/* React Flow canvas */}
          <div className="flex-1 overflow-hidden" style={{ minHeight: 0 }}>
            <ReactFlowProvider>
              <FlowCanvas />
            </ReactFlowProvider>
          </div>
        </div>

        {/* Sidebar resize handle */}
        {!isPanelCollapsed && (
          <div
            onMouseDown={startSidebarResize}
            className="w-[3px] cursor-col-resize bg-border hover:bg-primary/40 transition-colors shrink-0"
          />
        )}

        {/* ────────── Right sidebar ────────── */}
        <aside
          className={cn(
            "flex flex-col border-l border-border bg-card/40 shrink-0 overflow-hidden transition-[width] duration-200 ease-in-out"
          )}
          style={{ width: isPanelCollapsed ? 0 : sidebarWidth }}
        >
          {/* Tab strip */}
          <div className="flex items-center gap-0.5 px-1.5 py-1.5 border-b border-border shrink-0 bg-card/30">
            <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0" onClick={togglePanel}>
              <PanelLeftClose size={13} />
            </Button>
            {SIDEBAR_TABS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                onClick={() => setActiveTab(id)}
                className={cn(
                  "flex-1 flex items-center justify-center gap-1 py-1.5 rounded-md text-[11px] font-medium transition-colors",
                  activeTab === id
                    ? "bg-secondary text-foreground"
                    : "text-muted-foreground hover:text-foreground hover:bg-secondary/40"
                )}
              >
                <Icon size={12} />
                {label}
                {id === "ai" && isAiAnalyzing && (
                  <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse ml-0.5" />
                )}
              </button>
            ))}
          </div>

          {/* Panel body */}
          <div className="flex-1 overflow-hidden">
            {activeTab === "visualizer" && <AnalysisPanel />}
            {activeTab === "ai" && <AiPanel onAnalyzeWithAI={handleAiAnalyze} />}
            {activeTab === "history" && <HistoryPanel />}
            {activeTab === "schema" && <SchemaPanel onSchemaChange={setSchemaContext} />}
          </div>
        </aside>

        {/* Collapsed rail */}
        {isPanelCollapsed && (
          <div className="flex flex-col items-center py-3 px-1.5 border-l border-border bg-card/30 gap-1.5 shrink-0">
            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={togglePanel}>
              <PanelLeftOpen size={13} />
            </Button>
            <div className="w-4 h-px bg-border my-1" />
            {SIDEBAR_TABS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                onClick={() => { setActiveTab(id); togglePanel(); }}
                title={label}
                className={cn(
                  "w-8 h-8 rounded-lg flex items-center justify-center transition-colors",
                  activeTab === id
                    ? "bg-secondary text-foreground"
                    : "text-muted-foreground hover:text-foreground hover:bg-secondary/50"
                )}
              >
                <Icon size={14} />
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

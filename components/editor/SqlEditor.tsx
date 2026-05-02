"use client";
import React, { useRef, useState, useCallback } from "react";
import dynamic from "next/dynamic";
import { useAppStore } from "@/lib/store";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Play,
  Wand2,
  Copy,
  RotateCcw,
  Loader2,
  CheckCircle2,
  XCircle,
  AlignLeft,
} from "lucide-react";
import { validateSQLClient } from "@/lib/sql-client";
import { cn } from "@/lib/utils";
import { useToast } from "@/components/ui/toaster";

const MonacoEditor = dynamic(() => import("@monaco-editor/react"), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full bg-background animate-pulse flex items-center justify-center">
      <Loader2 size={20} className="animate-spin text-muted-foreground" />
    </div>
  ),
});

// Monaco SQL dark theme
const MONACO_OPTIONS = {
  fontSize: 13,
  fontFamily: "'JetBrains Mono', Consolas, 'Courier New', monospace",
  fontLigatures: true,
  lineHeight: 1.6,
  minimap: { enabled: false },
  scrollBeyondLastLine: false,
  folding: true,
  lineNumbers: "on" as const,
  renderLineHighlight: "gutter" as const,
  bracketPairColorization: { enabled: true },
  suggest: { showFields: true, showFunctions: true, showKeywords: true },
  wordWrap: "on" as const,
  padding: { top: 12, bottom: 12 },
  renderWhitespace: "selection" as const,
  smoothScrolling: true,
  cursorBlinking: "phase" as const,
  cursorSmoothCaretAnimation: "on" as const,
};

interface SqlEditorProps {
  onAnalyze: (sql: string) => Promise<void>;
  onFormat: (sql: string) => void;
  isAnalyzing: boolean;
}

export function SqlEditor({ onAnalyze, onFormat, isAnalyzing }: SqlEditorProps) {
  const { sql, setSql } = useAppStore();
  const { toast } = useToast();
  const editorRef = useRef<any>(null);
  const [validation, setValidation] = useState<{ valid: boolean; error?: string } | null>(null);
  const [isCopied, setIsCopied] = useState(false);

  const handleEditorMount = useCallback((editor: any, monaco: any) => {
    editorRef.current = editor;

    // Dark theme
    monaco.editor.defineTheme("sql-dark", {
      base: "vs-dark",
      inherit: true,
      rules: [
        { token: "keyword", foreground: "4ec9b0", fontStyle: "bold" },
        { token: "keyword.sql", foreground: "4ec9b0", fontStyle: "bold" },
        { token: "identifier", foreground: "9cdcfe" },
        { token: "string", foreground: "ce9178" },
        { token: "number", foreground: "b5cea8" },
        { token: "comment", foreground: "6a9955", fontStyle: "italic" },
        { token: "operator", foreground: "d4d4d4" },
        { token: "delimiter", foreground: "808080" },
      ],
      colors: {
        "editor.background": "#0a0f1a",
        "editor.foreground": "#d4d8e8",
        "editor.lineHighlightBackground": "#ffffff08",
        "editor.selectionBackground": "#264f7880",
        "editorLineNumber.foreground": "#3a4060",
        "editorLineNumber.activeForeground": "#6a7090",
        "editor.findMatchBackground": "#ea5c0055",
        "editor.findMatchHighlightBackground": "#ea5c0030",
        "editorIndentGuide.background": "#ffffff10",
        "editorBracketMatch.background": "#0d3a4e60",
        "editorBracketMatch.border": "#4ec9b0",
      },
    });
    monaco.editor.setTheme("sql-dark");

    // Ctrl+Enter to analyze
    editor.addCommand(
      monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter,
      () => { onAnalyze(editor.getValue()); }
    );

    // Ctrl+Shift+F to format
    editor.addCommand(
      monaco.KeyMod.CtrlCmd | monaco.KeyMod.Shift | monaco.KeyCode.KeyF,
      () => { onFormat(editor.getValue()); }
    );
  }, [onAnalyze, onFormat]);

  const validateDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleChange = useCallback(
    (value: string | undefined) => {
      const v = value || "";
      setSql(v);
      // Debounce validation so we don't hammer the API on every keystroke
      if (validateDebounceRef.current) clearTimeout(validateDebounceRef.current);
      if (v.trim().length > 10) {
        validateDebounceRef.current = setTimeout(async () => {
          const result = await validateSQLClient(v);
          setValidation(result);
        }, 600);
      } else {
        setValidation(null);
      }
    },
    [setSql]
  );

  const handleCopy = useCallback(async () => {
    await navigator.clipboard.writeText(sql);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
    toast({ title: "Copied!", description: "SQL copied to clipboard", variant: "success" as any });
  }, [sql, toast]);

  const handleReset = useCallback(() => {
    setSql("");
    setValidation(null);
  }, [setSql]);

  return (
    <div className="flex flex-col h-full">
      {/* Toolbar */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-border bg-card/50">
        <div className="flex items-center gap-2">
          <div className="flex gap-1.5">
            <div className="w-3 h-3 rounded-full bg-red-500/70" />
            <div className="w-3 h-3 rounded-full bg-amber-500/70" />
            <div className="w-3 h-3 rounded-full bg-emerald-500/70" />
          </div>
          <span className="text-xs text-muted-foreground font-mono ml-1">query.sql</span>
        </div>

        <div className="flex items-center gap-1.5">
          {/* Validation indicator */}
          {validation && (
            <div className="flex items-center gap-1.5 mr-1">
              {validation.valid ? (
                <Badge variant="success" className="h-5 text-[10px] gap-1">
                  <CheckCircle2 size={10} />
                  Valid SQL
                </Badge>
              ) : (
                <Badge variant="critical" className="h-5 text-[10px] gap-1 max-w-[180px] truncate">
                  <XCircle size={10} />
                  {validation.error?.substring(0, 30)}...
                </Badge>
              )}
            </div>
          )}

          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            onClick={() => onFormat(sql)}
            title="Format SQL (Ctrl+Shift+F)"
          >
            <AlignLeft size={14} />
          </Button>

          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            onClick={handleCopy}
            title="Copy SQL"
          >
            {isCopied ? <CheckCircle2 size={14} className="text-emerald-400" /> : <Copy size={14} />}
          </Button>

          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            onClick={handleReset}
            title="Clear editor"
          >
            <RotateCcw size={14} />
          </Button>

          <Button
            size="sm"
            className="h-7 gap-1.5 pl-2.5 pr-3 text-xs font-medium"
            onClick={() => onAnalyze(sql)}
            disabled={isAnalyzing || !sql.trim()}
          >
            {isAnalyzing ? (
              <Loader2 size={12} className="animate-spin" />
            ) : (
              <Play size={12} fill="currentColor" />
            )}
            {isAnalyzing ? "Analyzing..." : "Visualize"}
          </Button>
        </div>
      </div>

      {/* Editor */}
      <div className="flex-1 overflow-hidden">
        <MonacoEditor
          height="100%"
          language="sql"
          value={sql}
          onChange={handleChange}
          onMount={handleEditorMount}
          options={MONACO_OPTIONS}
          theme="sql-dark"
        />
      </div>

      {/* Footer hint */}
      <div className="px-3 py-1.5 border-t border-border bg-card/30 flex items-center justify-between">
        <span className="text-[10px] text-muted-foreground/60 font-mono">
          {sql.length} chars · {sql.split("\n").length} lines
        </span>
        <span className="text-[10px] text-muted-foreground/60">
          Ctrl+Enter to run · Ctrl+Shift+F to format
        </span>
      </div>
    </div>
  );
}

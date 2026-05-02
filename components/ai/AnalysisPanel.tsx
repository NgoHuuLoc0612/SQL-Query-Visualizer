"use client";
import React, { useState } from "react";
import { useAppStore } from "@/lib/store";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/form-elements";
import { Button } from "@/components/ui/button";
import {
  Database,
  GitMerge,
  Filter,
  BarChart2,
  ArrowDownUp,
  Eye,
  Layers,
  Code2,
  ChevronDown,
  ChevronRight,
  AlertCircle,
  CheckCircle2,
  Cpu,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { SqlAnalysis } from "@/types";

const complexityConfig = {
  simple: { variant: "success" as const, label: "Simple", score: 25 },
  moderate: { variant: "info" as const, label: "Moderate", score: 50 },
  complex: { variant: "warning" as const, label: "Complex", score: 75 },
  very_complex: { variant: "critical" as const, label: "Very Complex", score: 95 },
};

function Section({
  icon,
  label,
  count,
  accent,
  children,
  defaultOpen = true,
}: {
  icon: React.ReactNode;
  label: string;
  count: number;
  accent: string;
  children: React.ReactNode;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  if (count === 0) return null;
  return (
    <div className="border border-border rounded-lg overflow-hidden">
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between px-3 py-2 bg-secondary/30 hover:bg-secondary/50 transition-colors"
      >
        <div className="flex items-center gap-2">
          <span style={{ color: accent }}>{icon}</span>
          <span className="text-xs font-semibold text-foreground">{label}</span>
          <Badge variant="outline" className="text-[10px] h-4 px-1.5">{count}</Badge>
        </div>
        {open ? <ChevronDown size={13} className="text-muted-foreground" /> : <ChevronRight size={13} className="text-muted-foreground" />}
      </button>
      {open && <div className="p-2.5 space-y-1.5 bg-background/30">{children}</div>}
    </div>
  );
}

function Pill({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex items-center justify-between py-1 px-2 rounded bg-secondary/40 border border-border/60 text-xs">
      <span className="text-muted-foreground">{label}</span>
      <span className={cn("text-foreground truncate max-w-[140px]", mono && "font-mono text-[11px]")}>{value}</span>
    </div>
  );
}

function TableItem({ name, alias, schema }: { name: string; alias?: string; schema?: string }) {
  return (
    <div className="flex items-center gap-2 py-1.5 px-2 rounded bg-secondary/40 border border-border/60">
      <Database size={11} className="text-sky-400 shrink-0" />
      <div className="flex-1 min-w-0">
        <span className="text-xs text-foreground font-mono">{schema ? `${schema}.` : ""}{name}</span>
        {alias && <span className="text-[11px] text-muted-foreground ml-1.5">AS {alias}</span>}
      </div>
    </div>
  );
}

function JoinItem({ joinType, condition, table }: { joinType: string; condition: string; table: string }) {
  const colors: Record<string, string> = {
    INNER: "text-indigo-400",
    LEFT: "text-violet-400",
    RIGHT: "text-purple-400",
    FULL: "text-fuchsia-400",
    CROSS: "text-amber-400",
  };
  return (
    <div className="py-1.5 px-2 rounded bg-secondary/40 border border-border/60 space-y-1">
      <div className="flex items-center gap-1.5">
        <GitMerge size={11} className={cn("shrink-0", colors[joinType] || "text-indigo-400")} />
        <Badge variant="outline" className={cn("text-[10px] h-4 px-1", colors[joinType])}>{joinType}</Badge>
        <span className="text-xs text-foreground font-mono truncate">{table}</span>
      </div>
      {condition && (
        <code className="text-[10px] font-mono text-muted-foreground block pl-4 break-all">{condition}</code>
      )}
    </div>
  );
}

// ──────────────────────────────────────────
// Complexity meter
// ──────────────────────────────────────────

function ComplexityMeter({ complexity, estimatedCost }: { complexity: SqlAnalysis["complexity"]; estimatedCost?: number }) {
  const cfg = complexityConfig[complexity];
  return (
    <div className="bg-secondary/30 border border-border rounded-lg p-3 space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Cpu size={14} className="text-muted-foreground" />
          <span className="text-xs font-semibold text-foreground">Query Complexity</span>
        </div>
        <Badge variant={cfg.variant} className="text-[10px]">{cfg.label}</Badge>
      </div>
      {/* Progress bar */}
      <div className="h-1.5 bg-secondary rounded-full overflow-hidden">
        <div
          className={cn(
            "h-full rounded-full transition-all duration-700",
            complexity === "simple" && "bg-emerald-500",
            complexity === "moderate" && "bg-blue-500",
            complexity === "complex" && "bg-amber-500",
            complexity === "very_complex" && "bg-red-500",
          )}
          style={{ width: `${cfg.score}%` }}
        />
      </div>
      {estimatedCost !== undefined && (
        <div className="flex justify-between text-[10px]">
          <span className="text-muted-foreground">Estimated cost units</span>
          <span className="font-mono text-foreground">{estimatedCost.toLocaleString()}</span>
        </div>
      )}
    </div>
  );
}

// ──────────────────────────────────────────
// Main analysis panel
// ──────────────────────────────────────────

export function AnalysisPanel() {
  const { analysis } = useAppStore();

  if (!analysis) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-3 text-center p-6">
        <div className="w-14 h-14 rounded-2xl bg-secondary/50 border border-border flex items-center justify-center">
          <BarChart2 size={24} className="text-muted-foreground/50" />
        </div>
        <div>
          <p className="text-sm font-medium text-foreground">No Analysis Yet</p>
          <p className="text-xs text-muted-foreground mt-1">
            Enter a SQL query and click Visualize to see a detailed breakdown
          </p>
        </div>
      </div>
    );
  }

  const totalComponents =
    analysis.tables.length +
    analysis.joins.length +
    analysis.filters.length +
    analysis.aggregates.length +
    analysis.ctes.length;

  return (
    <ScrollArea className="h-full">
      <div className="p-3 space-y-2.5">
        {/* Overview badges */}
        <div className="grid grid-cols-3 gap-1.5">
          {[
            { label: "Tables", value: analysis.tables.length, icon: <Database size={12} />, color: "#3b9eca" },
            { label: "Joins", value: analysis.joins.length, icon: <GitMerge size={12} />, color: "#6366f1" },
            { label: "Filters", value: analysis.filters.length, icon: <Filter size={12} />, color: "#f59e0b" },
            { label: "Agg.", value: analysis.aggregates.length, icon: <BarChart2 size={12} />, color: "#10b981" },
            { label: "CTEs", value: analysis.ctes.length, icon: <Layers size={12} />, color: "#8b5cf6" },
            { label: "Sub-Q", value: analysis.subqueries.length, icon: <Code2 size={12} />, color: "#ec4899" },
          ].map(({ label, value, icon, color }) => (
            <div key={label} className="bg-secondary/40 border border-border rounded-lg p-2 text-center">
              <div className="flex items-center justify-center mb-0.5" style={{ color }}>{icon}</div>
              <p className="text-base font-bold text-foreground font-mono">{value}</p>
              <p className="text-[10px] text-muted-foreground">{label}</p>
            </div>
          ))}
        </div>

        {/* Complexity meter */}
        <ComplexityMeter complexity={analysis.complexity} estimatedCost={analysis.estimatedCost} />

        {/* Query type */}
        <div className="flex items-center gap-2 px-3 py-2 bg-secondary/30 border border-border rounded-lg">
          <span className="text-xs text-muted-foreground">Statement type</span>
          <Badge variant="secondary" className="text-[10px] ml-auto font-mono">{analysis.type}</Badge>
          {analysis.hasDistinct && (
            <Badge variant="info" className="text-[10px]">DISTINCT</Badge>
          )}
        </div>

        {/* CTEs */}
        <Section icon={<Layers size={13} />} label="CTEs" count={analysis.ctes.length} accent="#8b5cf6">
          {analysis.ctes.map((cte, i) => (
            <div key={i} className="py-1.5 px-2 rounded bg-secondary/40 border border-border/60">
              <div className="flex items-center gap-1.5 mb-1">
                <Layers size={11} className="text-purple-400 shrink-0" />
                <span className="text-xs font-mono text-foreground font-semibold">{cte.name}</span>
              </div>
              <code className="text-[10px] font-mono text-muted-foreground block pl-4 break-all line-clamp-2">
                {cte.query.substring(0, 80)}...
              </code>
            </div>
          ))}
        </Section>

        {/* Tables */}
        <Section icon={<Database size={13} />} label="Tables" count={analysis.tables.length} accent="#3b9eca">
          {analysis.tables.map((t, i) => (
            <TableItem key={i} name={t.name} alias={t.alias} schema={t.schema} />
          ))}
        </Section>

        {/* Joins */}
        <Section icon={<GitMerge size={13} />} label="Joins" count={analysis.joins.length} accent="#6366f1">
          {analysis.joins.map((j, i) => (
            <JoinItem key={i} joinType={j.type} condition={j.condition} table={j.table} />
          ))}
        </Section>

        {/* Filters */}
        <Section icon={<Filter size={13} />} label="Filters (WHERE)" count={analysis.filters.length} accent="#f59e0b">
          {analysis.filters.map((f, i) => (
            <div key={i} className="py-1.5 px-2 rounded bg-amber-500/10 border border-amber-500/20">
              <code className="text-[11px] font-mono text-amber-300/90 break-all leading-relaxed">
                {f.expression}
              </code>
              {f.columns.length > 0 && (
                <div className="flex flex-wrap gap-1 mt-1.5">
                  {f.columns.map((col, ci) => (
                    <span key={ci} className="text-[10px] font-mono bg-amber-500/20 text-amber-400 px-1.5 py-0.5 rounded">
                      {col}
                    </span>
                  ))}
                </div>
              )}
            </div>
          ))}
        </Section>

        {/* Aggregates */}
        <Section icon={<BarChart2 size={13} />} label="Aggregations" count={analysis.aggregates.length} accent="#10b981">
          {analysis.aggregates.map((a, i) => (
            <div key={i} className="flex items-center gap-2 py-1.5 px-2 rounded bg-emerald-500/10 border border-emerald-500/20">
              <BarChart2 size={11} className="text-emerald-400 shrink-0" />
              <code className="text-[11px] font-mono text-emerald-300">
                {a.function}({a.column})
              </code>
              {a.alias && (
                <span className="text-[10px] text-muted-foreground ml-auto">AS {a.alias}</span>
              )}
            </div>
          ))}
        </Section>

        {/* Group By */}
        {analysis.groupBy.length > 0 && (
          <Section icon={<Eye size={13} />} label="GROUP BY" count={analysis.groupBy.length} accent="#06b6d4">
            <div className="flex flex-wrap gap-1.5">
              {analysis.groupBy.map((col, i) => (
                <span key={i} className="text-[11px] font-mono bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 px-1.5 py-1 rounded">
                  {col}
                </span>
              ))}
            </div>
          </Section>
        )}

        {/* Order By */}
        {analysis.orderBy.length > 0 && (
          <Section icon={<ArrowDownUp size={13} />} label="ORDER BY" count={analysis.orderBy.length} accent="#f97316">
            {analysis.orderBy.map((o, i) => (
              <div key={i} className="flex items-center justify-between py-1.5 px-2 rounded bg-secondary/40 border border-border/60">
                <span className="text-[11px] font-mono text-foreground">{o.column}</span>
                <Badge variant={o.direction === "DESC" ? "warning" : "info"} className="text-[10px] h-4">
                  {o.direction}
                </Badge>
              </div>
            ))}
          </Section>
        )}

        {/* Limit / Offset */}
        {(analysis.limit !== undefined || analysis.offset !== undefined) && (
          <div className="bg-secondary/30 border border-border rounded-lg p-2.5 space-y-1.5">
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground/60 font-semibold">Pagination</p>
            {analysis.limit !== undefined && (
              <Pill label="LIMIT" value={String(analysis.limit)} mono />
            )}
            {analysis.offset !== undefined && (
              <Pill label="OFFSET" value={String(analysis.offset)} mono />
            )}
          </div>
        )}

        {/* Warnings */}
        {analysis.complexity === "very_complex" && (
          <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-3 flex items-start gap-2">
            <AlertCircle size={14} className="text-red-400 shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-semibold text-red-400">High Complexity Warning</p>
              <p className="text-[11px] text-red-400/70 mt-0.5">
                This query has {totalComponents} components. Consider breaking it into smaller queries or using CTEs for better readability.
              </p>
            </div>
          </div>
        )}

        {analysis.columns.some((c) => c.name === "*") && (
          <div className="bg-amber-500/10 border border-amber-500/20 rounded-lg p-3 flex items-start gap-2">
            <AlertCircle size={14} className="text-amber-400 shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-semibold text-amber-400">SELECT * Detected</p>
              <p className="text-[11px] text-amber-400/70 mt-0.5">
                Selecting all columns may hurt performance. Specify only needed columns.
              </p>
            </div>
          </div>
        )}
      </div>
    </ScrollArea>
  );
}

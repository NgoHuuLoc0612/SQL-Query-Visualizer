"use client";
import React, { memo } from "react";
import { Handle, Position, NodeProps } from "reactflow";
import { Badge } from "@/components/ui/badge";
import {
  TableNodeData,
  JoinNodeData,
  FilterNodeData,
  AggregateNodeData,
  SortNodeData,
  ProjectionNodeData,
  CteNodeData,
  SubqueryNodeData,
} from "@/types";
import {
  Database,
  GitMerge,
  Filter,
  BarChart2,
  ArrowDownUp,
  Eye,
  Code2,
  Layers,
} from "lucide-react";
import { cn } from "@/lib/utils";

// ──────────────────────────────────────────
// Shared node shell
// ──────────────────────────────────────────

function NodeShell({
  icon,
  label,
  subtitle,
  badge,
  badgeVariant,
  accentColor,
  children,
  selected,
  sourceHandle = true,
  targetHandle = true,
}: {
  icon: React.ReactNode;
  label: string;
  subtitle?: string;
  badge?: string;
  badgeVariant?: any;
  accentColor: string;
  children?: React.ReactNode;
  selected?: boolean;
  sourceHandle?: boolean;
  targetHandle?: boolean;
}) {
  return (
    <div
      className={cn(
        "sql-node relative rounded-xl border bg-card shadow-xl min-w-[220px] max-w-[280px] transition-all duration-200",
        selected
          ? "border-primary ring-2 ring-primary/30 shadow-primary/20"
          : "border-border hover:border-primary/50"
      )}
      style={{ borderTopColor: accentColor, borderTopWidth: 3 }}
    >
      {targetHandle && (
        <Handle
          type="target"
          position={Position.Top}
          className="!bg-primary !border-2 !border-background"
        />
      )}

      {/* Header */}
      <div className="flex items-center gap-2.5 p-3 border-b border-border/60">
        <div
          className="flex-shrink-0 w-7 h-7 rounded-md flex items-center justify-center"
          style={{ backgroundColor: `${accentColor}20`, color: accentColor }}
        >
          {icon}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="font-display font-semibold text-sm text-foreground truncate">
              {label}
            </span>
            {badge && (
              <Badge variant={badgeVariant || "secondary"} className="text-[10px] px-1.5 py-0 h-4">
                {badge}
              </Badge>
            )}
          </div>
          {subtitle && (
            <p className="text-[11px] text-muted-foreground truncate mt-0.5">
              {subtitle}
            </p>
          )}
        </div>
      </div>

      {/* Body */}
      {children && (
        <div className="p-3 space-y-1.5 text-xs text-muted-foreground">
          {children}
        </div>
      )}

      {sourceHandle && (
        <Handle
          type="source"
          position={Position.Bottom}
          className="!bg-primary !border-2 !border-background"
        />
      )}
    </div>
  );
}

function Chip({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-mono bg-secondary/60 border border-border/60 text-foreground/80", className)}>
      {children}
    </span>
  );
}

// ──────────────────────────────────────────
// Table Node
// ──────────────────────────────────────────

export const TableNode = memo(({ data, selected }: NodeProps<TableNodeData>) => (
  <NodeShell
    icon={<Database size={14} />}
    label={data.tableName}
    subtitle={data.schema ? `${data.schema}.${data.tableName}` : undefined}
    badge={data.alias ? `AS ${data.alias}` : undefined}
    badgeVariant="outline"
    accentColor="#3b9eca"
    selected={selected}
    targetHandle={false}
  >
    {data.rowCount !== undefined && (
      <div className="flex justify-between">
        <span>Est. rows</span>
        <span className="text-foreground font-mono">{data.rowCount.toLocaleString()}</span>
      </div>
    )}
  </NodeShell>
));
TableNode.displayName = "TableNode";

// ──────────────────────────────────────────
// Join Node
// ──────────────────────────────────────────

const JOIN_COLORS: Record<string, string> = {
  INNER: "#6366f1",
  LEFT: "#8b5cf6",
  RIGHT: "#a78bfa",
  FULL: "#c4b5fd",
  CROSS: "#f59e0b",
};

export const JoinNode = memo(({ data, selected }: NodeProps<JoinNodeData>) => {
  const color = JOIN_COLORS[data.joinType] || "#6366f1";
  return (
    <NodeShell
      icon={<GitMerge size={14} />}
      label={`${data.joinType} JOIN`}
      badge={data.joinType}
      badgeVariant="secondary"
      accentColor={color}
      selected={selected}
    >
      <div className="space-y-1">
        <p className="text-[10px] uppercase tracking-wider text-muted-foreground/60 font-semibold">Condition</p>
        <code className="text-[11px] text-foreground/90 bg-secondary/40 rounded px-1.5 py-1 block break-all font-mono leading-relaxed">
          {data.condition || "No condition"}
        </code>
      </div>
    </NodeShell>
  );
});
JoinNode.displayName = "JoinNode";

// ──────────────────────────────────────────
// Filter Node
// ──────────────────────────────────────────

export const FilterNode = memo(({ data, selected }: NodeProps<FilterNodeData>) => (
  <NodeShell
    icon={<Filter size={14} />}
    label="WHERE Filter"
    accentColor="#f59e0b"
    selected={selected}
  >
    <div className="space-y-1.5">
      <p className="text-[10px] uppercase tracking-wider text-muted-foreground/60 font-semibold">Expression</p>
      <code className="text-[11px] text-amber-300/90 bg-amber-500/10 border border-amber-500/20 rounded px-1.5 py-1 block break-all font-mono leading-relaxed max-h-[80px] overflow-y-auto">
        {data.expression}
      </code>
      {data.columns.length > 0 && (
        <div className="flex flex-wrap gap-1 mt-1">
          {data.columns.slice(0, 4).map((col, i) => (
            <Chip key={i}>{col}</Chip>
          ))}
          {data.columns.length > 4 && (
            <Chip>+{data.columns.length - 4}</Chip>
          )}
        </div>
      )}
    </div>
  </NodeShell>
));
FilterNode.displayName = "FilterNode";

// ──────────────────────────────────────────
// Aggregate Node
// ──────────────────────────────────────────

export const AggregateNode = memo(({ data, selected }: NodeProps<AggregateNodeData>) => (
  <NodeShell
    icon={<BarChart2 size={14} />}
    label="Aggregation"
    badge={data.groupBy.length > 0 ? "GROUP BY" : undefined}
    accentColor="#10b981"
    selected={selected}
  >
    <div className="space-y-2">
      {data.functions.length > 0 && (
        <div>
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground/60 font-semibold mb-1">Functions</p>
          <div className="flex flex-wrap gap-1">
            {data.functions.slice(0, 4).map((fn, i) => (
              <Chip key={i} className="text-emerald-400 bg-emerald-500/10 border-emerald-500/20">
                {fn.function}({fn.column})
              </Chip>
            ))}
          </div>
        </div>
      )}
      {data.groupBy.length > 0 && (
        <div>
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground/60 font-semibold mb-1">Group By</p>
          <div className="flex flex-wrap gap-1">
            {data.groupBy.slice(0, 3).map((col, i) => (
              <Chip key={i}>{col}</Chip>
            ))}
          </div>
        </div>
      )}
    </div>
  </NodeShell>
));
AggregateNode.displayName = "AggregateNode";

// ──────────────────────────────────────────
// Sort Node
// ──────────────────────────────────────────

export const SortNode = memo(({ data, selected }: NodeProps<SortNodeData>) => (
  <NodeShell
    icon={<ArrowDownUp size={14} />}
    label="Sort & Limit"
    accentColor="#f97316"
    selected={selected}
  >
    <div className="space-y-1.5">
      {data.orderBy.length > 0 && (
        <div>
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground/60 font-semibold mb-1">Order By</p>
          {data.orderBy.slice(0, 3).map((o, i) => (
            <div key={i} className="flex justify-between">
              <Chip>{o.column}</Chip>
              <Badge variant={o.direction === "DESC" ? "warning" : "info"} className="text-[10px]">
                {o.direction}
              </Badge>
            </div>
          ))}
        </div>
      )}
      {data.limit !== undefined && (
        <div className="flex justify-between items-center">
          <span>LIMIT</span>
          <Chip className="text-orange-400 bg-orange-500/10 border-orange-500/20">{data.limit}</Chip>
        </div>
      )}
    </div>
  </NodeShell>
));
SortNode.displayName = "SortNode";

// ──────────────────────────────────────────
// Projection Node
// ──────────────────────────────────────────

export const ProjectionNode = memo(({ data, selected }: NodeProps<ProjectionNodeData>) => (
  <NodeShell
    icon={<Eye size={14} />}
    label="SELECT"
    badge={data.hasDistinct ? "DISTINCT" : undefined}
    accentColor="#06b6d4"
    selected={selected}
    sourceHandle={false}
  >
    <div className="space-y-1">
      <p className="text-[10px] uppercase tracking-wider text-muted-foreground/60 font-semibold">Columns ({data.columns.length})</p>
      <div className="flex flex-wrap gap-1 max-h-[80px] overflow-y-auto">
        {data.columns.length === 1 && data.columns[0].name === "*" ? (
          <Chip className="text-red-400 bg-red-500/10 border-red-500/20">* (all)</Chip>
        ) : (
          data.columns.slice(0, 8).map((col, i) => (
            <Chip key={i}>
              {col.aggregateFunction
                ? `${col.aggregateFunction}(${col.name})`
                : col.alias || col.name}
            </Chip>
          ))
        )}
        {data.columns.length > 8 && (
          <Chip>+{data.columns.length - 8} more</Chip>
        )}
      </div>
    </div>
  </NodeShell>
));
ProjectionNode.displayName = "ProjectionNode";

// ──────────────────────────────────────────
// CTE Node
// ──────────────────────────────────────────

export const CteNode = memo(({ data, selected }: NodeProps<CteNodeData>) => (
  <NodeShell
    icon={<Layers size={14} />}
    label={data.name}
    subtitle="Common Table Expression"
    badge="CTE"
    accentColor="#8b5cf6"
    selected={selected}
    targetHandle={false}
  >
    <code className="text-[10px] text-purple-300/80 bg-purple-500/10 border border-purple-500/20 rounded px-1.5 py-1 block break-all font-mono leading-relaxed max-h-[60px] overflow-y-auto">
      {data.query.substring(0, 100)}{data.query.length > 100 ? "..." : ""}
    </code>
  </NodeShell>
));
CteNode.displayName = "CteNode";

// ──────────────────────────────────────────
// Subquery Node
// ──────────────────────────────────────────

export const SubqueryNode = memo(({ data, selected }: NodeProps<SubqueryNodeData>) => (
  <NodeShell
    icon={<Code2 size={14} />}
    label={data.alias || "Subquery"}
    subtitle="Derived Table"
    badge="SUBQUERY"
    accentColor="#ec4899"
    selected={selected}
    targetHandle={false}
  >
    <code className="text-[10px] text-pink-300/80 bg-pink-500/10 border border-pink-500/20 rounded px-1.5 py-1 block break-all font-mono leading-relaxed max-h-[60px] overflow-y-auto">
      {data.sql.substring(0, 100)}{data.sql.length > 100 ? "..." : ""}
    </code>
  </NodeShell>
));
SubqueryNode.displayName = "SubqueryNode";

// ──────────────────────────────────────────
// Node types export
// ──────────────────────────────────────────

export const nodeTypes = {
  tableNode: TableNode,
  joinNode: JoinNode,
  filterNode: FilterNode,
  aggregateNode: AggregateNode,
  sortNode: SortNode,
  projectionNode: ProjectionNode,
  cteNode: CteNode,
  subqueryNode: SubqueryNode,
};

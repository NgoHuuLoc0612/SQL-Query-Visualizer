"use client";
import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input, Textarea, ScrollArea } from "@/components/ui/form-elements";
import { Badge } from "@/components/ui/badge";
import {
  Database,
  Plus,
  Trash2,
  Save,
  TableIcon,
  Key,
  Link2,
  ChevronDown,
  ChevronRight,
  Code2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useToast } from "@/components/ui/toaster";

interface ColumnDef {
  name: string;
  type: string;
  isPrimary: boolean;
  isNullable: boolean;
}

interface TableDef {
  id: string;
  name: string;
  columns: ColumnDef[];
  expanded: boolean;
}

const SAMPLE_SCHEMA: TableDef[] = [
  {
    id: "t1", name: "orders", expanded: true,
    columns: [
      { name: "id", type: "UUID", isPrimary: true, isNullable: false },
      { name: "customer_id", type: "UUID", isPrimary: false, isNullable: false },
      { name: "status", type: "VARCHAR(20)", isPrimary: false, isNullable: false },
      { name: "created_at", type: "TIMESTAMP", isPrimary: false, isNullable: false },
    ],
  },
  {
    id: "t2", name: "customers", expanded: false,
    columns: [
      { name: "id", type: "UUID", isPrimary: true, isNullable: false },
      { name: "region", type: "VARCHAR(50)", isPrimary: false, isNullable: true },
      { name: "segment", type: "VARCHAR(50)", isPrimary: false, isNullable: true },
    ],
  },
  {
    id: "t3", name: "order_items", expanded: false,
    columns: [
      { name: "id", type: "UUID", isPrimary: true, isNullable: false },
      { name: "order_id", type: "UUID", isPrimary: false, isNullable: false },
      { name: "quantity", type: "INTEGER", isPrimary: false, isNullable: false },
      { name: "unit_price", type: "DECIMAL(10,2)", isPrimary: false, isNullable: false },
      { name: "discount", type: "DECIMAL(5,4)", isPrimary: false, isNullable: true },
    ],
  },
];

const SQL_TYPES = ["INT", "BIGINT", "VARCHAR(255)", "TEXT", "BOOLEAN", "TIMESTAMP", "DATE", "UUID", "DECIMAL(10,2)", "FLOAT", "JSON", "JSONB"];

export function SchemaPanel({ onSchemaChange }: { onSchemaChange?: (schema: string) => void }) {
  const [tables, setTables] = useState<TableDef[]>(SAMPLE_SCHEMA);
  const [rawSql, setRawSql] = useState("");
  const [view, setView] = useState<"visual" | "sql">("visual");
  const [newTableName, setNewTableName] = useState("");
  const { toast } = useToast();

  const toggleTable = (id: string) => {
    setTables((prev) =>
      prev.map((t) => (t.id === id ? { ...t, expanded: !t.expanded } : t))
    );
  };

  const addTable = () => {
    if (!newTableName.trim()) return;
    setTables((prev) => [
      ...prev,
      {
        id: `t${Date.now()}`,
        name: newTableName.trim().toLowerCase(),
        columns: [{ name: "id", type: "UUID", isPrimary: true, isNullable: false }],
        expanded: true,
      },
    ]);
    setNewTableName("");
  };

  const removeTable = (id: string) => {
    setTables((prev) => prev.filter((t) => t.id !== id));
  };

  const addColumn = (tableId: string) => {
    setTables((prev) =>
      prev.map((t) =>
        t.id === tableId
          ? { ...t, columns: [...t.columns, { name: "new_column", type: "VARCHAR(255)", isPrimary: false, isNullable: true }] }
          : t
      )
    );
  };

  const updateColumn = (tableId: string, colIdx: number, field: keyof ColumnDef, value: any) => {
    setTables((prev) =>
      prev.map((t) =>
        t.id === tableId
          ? { ...t, columns: t.columns.map((c, i) => (i === colIdx ? { ...c, [field]: value } : c)) }
          : t
      )
    );
  };

  const removeColumn = (tableId: string, colIdx: number) => {
    setTables((prev) =>
      prev.map((t) =>
        t.id === tableId ? { ...t, columns: t.columns.filter((_, i) => i !== colIdx) } : t
      )
    );
  };

  const generateSchemaContext = () => {
    return tables
      .map((t) => {
        const cols = t.columns
          .map((c) => `  ${c.name} ${c.type}${c.isPrimary ? " PRIMARY KEY" : ""}${!c.isNullable ? " NOT NULL" : ""}`)
          .join(",\n");
        return `CREATE TABLE ${t.name} (\n${cols}\n);`;
      })
      .join("\n\n");
  };

  const handleSaveSchema = () => {
    const schema = view === "visual" ? generateSchemaContext() : rawSql;
    onSchemaChange?.(schema);
    toast({ title: "Schema saved", description: "AI will use this context for analysis", variant: "success" as any });
  };

  return (
    <div className="flex flex-col h-full">
      {/* Sub-nav */}
      <div className="flex items-center gap-1 px-3 py-2 border-b border-border">
        <button
          onClick={() => setView("visual")}
          className={cn(
            "flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium transition-colors",
            view === "visual" ? "bg-secondary text-foreground" : "text-muted-foreground hover:text-foreground"
          )}
        >
          <TableIcon size={12} />
          Visual Editor
        </button>
        <button
          onClick={() => setView("sql")}
          className={cn(
            "flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium transition-colors",
            view === "sql" ? "bg-secondary text-foreground" : "text-muted-foreground hover:text-foreground"
          )}
        >
          <Code2 size={12} />
          SQL DDL
        </button>
        <Button size="sm" className="h-6 text-[11px] gap-1 px-2 ml-auto" onClick={handleSaveSchema}>
          <Save size={10} />
          Save
        </Button>
      </div>

      <ScrollArea className="flex-1">
        {view === "visual" ? (
          <div className="p-3 space-y-2.5">
            {/* Summary */}
            <div className="grid grid-cols-2 gap-2">
              <div className="bg-secondary/40 border border-border rounded-lg p-2 text-center">
                <p className="text-lg font-bold text-foreground">{tables.length}</p>
                <p className="text-[10px] text-muted-foreground">Tables</p>
              </div>
              <div className="bg-secondary/40 border border-border rounded-lg p-2 text-center">
                <p className="text-lg font-bold text-foreground">{tables.reduce((acc, t) => acc + t.columns.length, 0)}</p>
                <p className="text-[10px] text-muted-foreground">Columns</p>
              </div>
            </div>

            {/* Add table */}
            <div className="flex gap-1.5">
              <Input
                className="h-8 text-xs"
                placeholder="New table name..."
                value={newTableName}
                onChange={(e) => setNewTableName(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && addTable()}
              />
              <Button size="icon" className="h-8 w-8 shrink-0" onClick={addTable}>
                <Plus size={13} />
              </Button>
            </div>

            {/* Tables */}
            {tables.map((table) => (
              <div key={table.id} className="border border-border rounded-lg overflow-hidden">
                {/* Table header */}
                <div
                  className="flex items-center gap-2 px-3 py-2 bg-secondary/40 cursor-pointer hover:bg-secondary/60 transition-colors"
                  onClick={() => toggleTable(table.id)}
                >
                  <Database size={13} className="text-sky-400" />
                  <span className="text-xs font-semibold text-foreground font-mono">{table.name}</span>
                  <Badge variant="outline" className="text-[10px] h-4 px-1 ml-1">{table.columns.length} cols</Badge>
                  <div className="ml-auto flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-5 w-5 hover:text-destructive"
                      onClick={(e) => { e.stopPropagation(); removeTable(table.id); }}
                    >
                      <Trash2 size={10} />
                    </Button>
                    {table.expanded ? <ChevronDown size={13} className="text-muted-foreground" /> : <ChevronRight size={13} className="text-muted-foreground" />}
                  </div>
                </div>

                {/* Columns */}
                {table.expanded && (
                  <div className="bg-background/30">
                    {table.columns.map((col, colIdx) => (
                      <div key={colIdx} className="flex items-center gap-1.5 px-3 py-1.5 border-t border-border/40 text-xs group">
                        {col.isPrimary ? (
                          <Key size={10} className="text-amber-400 shrink-0" />
                        ) : (
                          <div className="w-2.5 h-2.5 rounded-full border border-border/60 shrink-0" />
                        )}
                        <input
                          value={col.name}
                          onChange={(e) => updateColumn(table.id, colIdx, "name", e.target.value)}
                          className="flex-1 min-w-0 bg-transparent font-mono text-foreground focus:outline-none"
                        />
                        <select
                          value={col.type}
                          onChange={(e) => updateColumn(table.id, colIdx, "type", e.target.value)}
                          className="bg-secondary/40 border border-border rounded text-[10px] px-1 py-0.5 text-muted-foreground focus:outline-none"
                        >
                          {SQL_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                        </select>
                        <button
                          onClick={() => updateColumn(table.id, colIdx, "isNullable", !col.isNullable)}
                          className={cn(
                            "text-[10px] px-1 rounded",
                            col.isNullable ? "text-muted-foreground" : "text-emerald-400"
                          )}
                        >
                          {col.isNullable ? "NULL" : "NOT NULL"}
                        </button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-5 w-5 opacity-0 group-hover:opacity-100 transition-opacity hover:text-destructive"
                          onClick={() => removeColumn(table.id, colIdx)}
                        >
                          <Trash2 size={10} />
                        </Button>
                      </div>
                    ))}
                    <button
                      onClick={() => addColumn(table.id)}
                      className="w-full flex items-center gap-1.5 px-3 py-1.5 text-[11px] text-muted-foreground hover:text-foreground border-t border-border/40 transition-colors"
                    >
                      <Plus size={10} />
                      Add column
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="p-3">
            <p className="text-[10px] text-muted-foreground mb-2 uppercase tracking-wider font-semibold">
              Paste or edit DDL SQL — this will be sent to AI as context
            </p>
            <Textarea
              className="font-mono text-[11px] min-h-[400px] leading-relaxed"
              placeholder={`CREATE TABLE users (\n  id UUID PRIMARY KEY,\n  email VARCHAR(255) NOT NULL,\n  created_at TIMESTAMP\n);`}
              value={rawSql || generateSchemaContext()}
              onChange={(e) => setRawSql(e.target.value)}
            />
          </div>
        )}
      </ScrollArea>
    </div>
  );
}

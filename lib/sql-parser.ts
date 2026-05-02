/**
 * sql-parser.ts
 * SERVER ONLY — never import this in "use client" components.
 * Uses node-sql-parser which supports:
 *   MySQL, PostgreSQL, SQLite, BigQuery, MariaDB, Hive, DB2, FlinkSQL, TransactSQL
 *
 * Client components must use lib/sql-client.ts instead (calls API routes).
 */
import "server-only";

import { Parser } from "node-sql-parser";
import { format as sqlFormat } from "sql-formatter";
import {
  SqlAnalysis,
  SqlTable,
  SqlColumn,
  SqlJoin,
  SqlFilter,
  SqlAggregate,
  SqlOrderBy,
} from "@/types";

const parser = new Parser();

// ─── Try parsing with multiple dialects ─────────────────────

type Dialect =
  | "MySQL"
  | "PostgresQL"
  | "SQLite"
  | "BigQuery"
  | "MariaDB"
  | "Hive"
  | "TransactSQL"
  | "FlinkSQL";

const DIALECTS: Dialect[] = [
  "PostgresQL",
  "MySQL",
  "TransactSQL",
  "SQLite",
  "BigQuery",
  "MariaDB",
  "Hive",
  "FlinkSQL",
];

function tryParse(sql: string): { ast: any; dialect: Dialect } {
  const errors: string[] = [];
  for (const dialect of DIALECTS) {
    try {
      const ast = parser.astify(sql.trim(), { database: dialect });
      return { ast: Array.isArray(ast) ? ast[0] : ast, dialect };
    } catch (e) {
      errors.push(`${dialect}: ${(e as Error).message}`);
    }
  }
  // Throw the PostgreSQL error as it's most descriptive
  throw new Error(
    errors[0]?.replace(/^PostgresQL:\s*/, "") || "SQL parse failed"
  );
}

// ─── Main ────────────────────────────────────────────────────

export function parseSQL(sql: string): SqlAnalysis {
  const trimmed = sql.trim();
  if (!trimmed) throw new Error("SQL query is empty");

  const { ast } = tryParse(trimmed);
  return analyzeAst(ast, trimmed);
}

// ─── AST → SqlAnalysis ───────────────────────────────────────

function analyzeAst(ast: any, rawSql: string): SqlAnalysis {
  const tables: SqlTable[] = [];
  const columns: SqlColumn[] = [];
  const joins: SqlJoin[] = [];
  const filters: SqlFilter[] = [];
  const aggregates: SqlAggregate[] = [];
  const groupBy: string[] = [];
  const orderBy: SqlOrderBy[] = [];
  const ctes: { name: string; query: string }[] = [];
  const subqueries: string[] = [];
  const unions: string[] = [];

  const type = detectType(ast.type);

  // ── WITH / CTEs
  if (ast.with) {
    for (const cte of ast.with) {
      const name = cte.name?.value ?? cte.name ?? "cte";
      let query = "";
      try { query = cte.stmt ? parser.sqlify(cte.stmt) : ""; } catch {}
      ctes.push({ name, query });
    }
  }

  // ── FROM + JOINs
  if (ast.from) {
    extractFrom(ast.from, tables, joins, subqueries);
  }

  // ── SELECT columns
  if (Array.isArray(ast.columns)) {
    extractColumns(ast.columns, columns, aggregates);
  } else if (ast.columns === "*") {
    columns.push({ name: "*" });
  }

  // ── WHERE
  if (ast.where) {
    extractFilters(ast.where, filters);
  }

  // ── GROUP BY
  if (Array.isArray(ast.groupby)) {
    for (const g of ast.groupby) {
      const col = colName(g);
      if (col) groupBy.push(col);
    }
  }

  // ── ORDER BY
  if (Array.isArray(ast.orderby)) {
    for (const o of ast.orderby) {
      const col = colName(o.expr);
      if (col) orderBy.push({ column: col, direction: (o.type as "ASC" | "DESC") ?? "ASC" });
    }
  }

  // ── LIMIT / OFFSET
  const limit: number | undefined = ast.limit?.value?.[0]?.value;
  const offset: number | undefined = ast.limit?.value?.[1]?.value;

  // ── UNION
  if (ast._next) {
    try { unions.push(parser.sqlify(ast._next)); } catch {}
  }

  // ── DISTINCT
  const hasDistinct = ast.distinct === "DISTINCT";

  const complexity = calcComplexity({
    tables: tables.length,
    joins: joins.length,
    subqueries: subqueries.length,
    aggregates: aggregates.length,
    groupBy: groupBy.length,
    ctes: ctes.length,
    unions: unions.length,
    filters: filters.length,
  });

  return {
    type, tables, columns, joins, filters, aggregates,
    groupBy, orderBy, limit, offset, ctes, subqueries, unions,
    hasDistinct, complexity,
    estimatedCost: Math.max(10,
      100 + tables.length * 100 + joins.length * 200 +
      subqueries.length * 500 + aggregates.length * 150 - filters.length * 50
    ),
  };
}

// ─── FROM extractor ──────────────────────────────────────────

function extractFrom(
  from: any[],
  tables: SqlTable[],
  joins: SqlJoin[],
  subqueries: string[]
) {
  if (!Array.isArray(from)) return;

  for (const item of from) {
    // Subquery
    if (item.expr?.ast || item.expr?.type === "select") {
      try {
        const subSql = item.expr.ast ? parser.sqlify(item.expr.ast) : "SELECT ...";
        subqueries.push(subSql);
      } catch { subqueries.push("subquery"); }
      continue;
    }

    // Regular table
    if (item.table) {
      const tbl: SqlTable = {
        name: item.table,
        alias: item.as ?? undefined,
        schema: item.db ?? undefined,
      };

      if (item.join) {
        // This item IS a join
        const condition = item.on ? safeExprStr(item.on) : item.using ? `USING (${item.using.join(", ")})` : "";
        joins.push({
          type: normalizeJoin(item.join),
          table: item.table,
          alias: item.as ?? undefined,
          condition,
        });
      } else {
        tables.push(tbl);
      }
    }
  }
}

function normalizeJoin(join: string): SqlJoin["type"] {
  const j = (join ?? "").toUpperCase();
  if (j.includes("LEFT")) return "LEFT";
  if (j.includes("RIGHT")) return "RIGHT";
  if (j.includes("FULL")) return "FULL";
  if (j.includes("CROSS")) return "CROSS";
  return "INNER";
}

// ─── SELECT extractor ────────────────────────────────────────

function extractColumns(cols: any[], columns: SqlColumn[], aggregates: SqlAggregate[]) {
  for (const col of cols) {
    if (col === "*") { columns.push({ name: "*" }); continue; }

    const expr = col.expr;
    const alias = col.as ?? undefined;

    if (!expr) continue;

    // Aggregate function
    if (expr.type === "aggr_func") {
      const fn = (expr.name ?? "").toUpperCase();
      const inner = expr.args?.expr?.column ?? expr.args?.expr?.value ?? "*";
      aggregates.push({ function: fn, column: String(inner), alias });
      columns.push({ name: String(inner), alias, aggregateFunction: fn, expression: `${fn}(${inner})` });
      continue;
    }

    // Column reference
    if (expr.type === "column_ref") {
      columns.push({
        name: expr.column === "*" ? "*" : String(expr.column ?? "*"),
        alias,
        table: expr.table ?? undefined,
      });
      continue;
    }

    // Named function call
    if (expr.type === "function") {
      const fn = expr.name?.name?.[0]?.value ?? expr.name ?? "fn";
      columns.push({ name: alias ?? String(fn), alias, expression: safeExprStr(expr) });
      continue;
    }

    // Window function (OVER)
    if (expr.type === "window_func") {
      const fn = expr.name ?? "window";
      columns.push({ name: alias ?? String(fn), alias, expression: safeExprStr(expr) });
      continue;
    }

    // Anything else (CASE, arithmetic, cast, etc.)
    columns.push({ name: alias ?? "expression", alias, expression: safeExprStr(expr) });
  }
}

// ─── WHERE extractor ─────────────────────────────────────────

function extractFilters(where: any, filters: SqlFilter[]) {
  const expression = safeExprStr(where);
  const cols: string[] = [];
  collectCols(where, cols);
  filters.push({ expression, columns: Array.from(new Set(cols)) });
}

function collectCols(expr: any, cols: string[]) {
  if (!expr) return;
  if (expr.type === "column_ref") {
    const name = expr.table ? `${expr.table}.${expr.column}` : expr.column;
    if (name) cols.push(String(name));
    return;
  }
  if (expr.left) collectCols(expr.left, cols);
  if (expr.right) collectCols(expr.right, cols);
  if (Array.isArray(expr.args)) expr.args.forEach((a: any) => collectCols(a, cols));
  if (expr.args?.value) {
    if (Array.isArray(expr.args.value)) expr.args.value.forEach((a: any) => collectCols(a, cols));
    else collectCols(expr.args.value, cols);
  }
  if (expr.expr) collectCols(expr.expr, cols);
}

// ─── Helpers ────────────────────────────────────────────────

function colName(expr: any): string | null {
  if (!expr) return null;
  if (expr.type === "column_ref") {
    return expr.table ? `${expr.table}.${expr.column}` : String(expr.column ?? "");
  }
  if (expr.column) return String(expr.column);
  if (expr.value !== undefined) return String(expr.value);
  return null;
}

function safeExprStr(expr: any): string {
  if (!expr) return "";
  try {
    const mock = { type: "select", columns: [{ expr, as: null }], from: null };
    return parser.sqlify(mock as any).replace(/^SELECT\s+/i, "").trim();
  } catch {
    return fallbackStr(expr);
  }
}

function fallbackStr(expr: any): string {
  if (!expr) return "";
  if (typeof expr === "string") return expr;
  if (typeof expr === "number") return String(expr);
  if (expr.type === "column_ref") return expr.table ? `${expr.table}.${expr.column}` : (expr.column ?? "");
  if (expr.type === "binary_expr") return `${fallbackStr(expr.left)} ${expr.operator} ${fallbackStr(expr.right)}`;
  if (expr.type === "aggr_func") return `${expr.name}(${expr.args?.expr ? fallbackStr(expr.args.expr) : "*"})`;
  if (expr.type === "function") return `${expr.name?.name?.[0]?.value ?? expr.name}(...)`;
  if (expr.type === "unary_expr") return `${expr.operator}${fallbackStr(expr.expr)}`;
  if (expr.type === "case") return "CASE...END";
  if (expr.value !== undefined) return String(expr.value);
  return String(expr.type ?? "");
}

function detectType(t: string): SqlAnalysis["type"] {
  const upper = (t ?? "").toUpperCase();
  if (["SELECT", "INSERT", "UPDATE", "DELETE", "CREATE", "DROP"].includes(upper)) {
    return upper as SqlAnalysis["type"];
  }
  return "UNKNOWN";
}

function calcComplexity(p: {
  tables: number; joins: number; subqueries: number; aggregates: number;
  groupBy: number; ctes: number; unions: number; filters: number;
}): SqlAnalysis["complexity"] {
  const score = p.tables + p.joins * 2 + p.subqueries * 3 + p.aggregates +
    p.groupBy + p.ctes * 2 + p.unions * 2 + p.filters;
  if (score <= 3) return "simple";
  if (score <= 8) return "moderate";
  if (score <= 15) return "complex";
  return "very_complex";
}

// ─── Format ──────────────────────────────────────────────────

export function formatSQL(sql: string): string {
  // Use sql-formatter instead of node-sql-parser's sqlify.
  // sqlify always emits MySQL-style backtick-quoted identifiers which then
  // fail to re-parse under the PostgresQL dialect, producing a spurious
  // "Parse error … but ',' found" toast whenever the user formats and
  // then clicks Visualize.
  const languages = ["postgresql", "sql", "mysql", "tsql", "sqlite", "bigquery"] as const;
  for (const language of languages) {
    try {
      return sqlFormat(sql.trim(), { language, tabWidth: 2, keywordCase: "upper" });
    } catch {}
  }
  return sql; // return original if all formatters fail
}

// ─── Validate ────────────────────────────────────────────────

export function validateSQL(sql: string): { valid: boolean; error?: string } {
  if (!sql.trim()) return { valid: false, error: "Query is empty" };
  for (const dialect of DIALECTS) {
    try {
      parser.astify(sql.trim(), { database: dialect });
      return { valid: true };
    } catch {}
  }
  // Return error from first dialect (most descriptive)
  try {
    parser.astify(sql.trim(), { database: "PostgresQL" });
    return { valid: true };
  } catch (e) {
    return { valid: false, error: (e as Error).message };
  }
}

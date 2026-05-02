/**
 * sql-client.ts
 * ─────────────────────────────────────────────────────────────
 * Client-safe wrappers for all SQL operations.
 * Never imports node-sql-parser — calls Next.js API routes instead.
 * Safe to use in "use client" components.
 */

import { SqlAnalysis } from "@/types";

// ─── Parse (calls /api/analyze) ──────────────────────────────

export async function parseSQLClient(sql: string): Promise<SqlAnalysis> {
  const res = await fetch("/api/analyze", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sql }),
  });

  const data = await res.json();

  if (!res.ok) {
    throw new Error(data.error || "SQL parse failed");
  }

  return data.analysis as SqlAnalysis;
}

// ─── Format (calls /api/format) ──────────────────────────────

export async function formatSQLClient(sql: string): Promise<string> {
  const res = await fetch("/api/format", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sql }),
  });

  const data = await res.json();

  if (!res.ok) {
    throw new Error(data.error || "Format failed");
  }

  return data.formatted as string;
}

// ─── Validate (calls /api/validate) ──────────────────────────

export async function validateSQLClient(
  sql: string
): Promise<{ valid: boolean; error?: string }> {
  if (!sql.trim()) return { valid: false, error: "Query is empty" };

  try {
    const res = await fetch("/api/validate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sql }),
    });

    if (!res.ok) return { valid: false, error: "Validation service unavailable" };

    const data = await res.json();
    return data as { valid: boolean; error?: string };
  } catch {
    // Network error or JSON parse error — don't crash the editor
    return { valid: false, error: "Validation unavailable" };
  }
}

import { NextRequest, NextResponse } from "next/server";
import { validateSQL } from "@/lib/sql-parser";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    const { sql } = await request.json();
    if (!sql?.trim()) {
      return NextResponse.json({ valid: false, error: "Query is empty" });
    }
    const result = validateSQL(sql);
    return NextResponse.json(result);
  } catch (err: any) {
    return NextResponse.json({ valid: false, error: err.message });
  }
}

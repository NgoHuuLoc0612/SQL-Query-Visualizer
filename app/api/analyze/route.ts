import { NextRequest, NextResponse } from "next/server";
import { parseSQL } from "@/lib/sql-parser";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    const { sql } = await request.json();

    if (!sql?.trim()) {
      return NextResponse.json({ error: "SQL is required" }, { status: 400 });
    }

    const analysis = parseSQL(sql);
    return NextResponse.json({ analysis });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || "Parse failed" },
      { status: 422 }
    );
  }
}

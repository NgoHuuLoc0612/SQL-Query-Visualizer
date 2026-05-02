import { NextRequest, NextResponse } from "next/server";
import { formatSQL } from "@/lib/sql-parser";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    const { sql } = await request.json();
    if (!sql?.trim()) {
      return NextResponse.json({ error: "SQL is required" }, { status: 400 });
    }
    const formatted = formatSQL(sql);
    return NextResponse.json({ formatted });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || "Format failed" },
      { status: 422 }
    );
  }
}

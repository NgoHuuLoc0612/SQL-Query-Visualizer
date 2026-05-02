import { NextRequest, NextResponse } from "next/server";
import { analyzeWithAI } from "@/lib/groq";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { sql, analysis, schemaContext } = body;

    if (!sql?.trim()) {
      return NextResponse.json({ error: "SQL is required" }, { status: 400 });
    }

    if (!process.env.GROQ_API_KEY) {
      return NextResponse.json(
        { error: "GROQ_API_KEY is not configured" },
        { status: 500 }
      );
    }

    const result = await analyzeWithAI(sql, analysis, schemaContext);
    return NextResponse.json(result);
  } catch (err: any) {
    console.error("AI analyze error:", err);
    return NextResponse.json(
      { error: err.message || "AI analysis failed" },
      { status: 500 }
    );
  }
}

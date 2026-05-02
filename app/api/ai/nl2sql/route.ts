import { NextRequest, NextResponse } from "next/server";
import { naturalLanguageToSQL } from "@/lib/groq";

export const runtime = "nodejs";
export const maxDuration = 30;

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { description, schemaContext } = body;

    if (!description?.trim()) {
      return NextResponse.json({ error: "Description is required" }, { status: 400 });
    }
    if (!process.env.GROQ_API_KEY) {
      return NextResponse.json({ error: "GROQ_API_KEY is not configured" }, { status: 500 });
    }

    const result = await naturalLanguageToSQL(description, schemaContext);
    return NextResponse.json(result);
  } catch (err: any) {
    console.error("NL2SQL error:", err);
    return NextResponse.json({ error: err.message || "Conversion failed" }, { status: 500 });
  }
}

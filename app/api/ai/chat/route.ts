import { NextRequest, NextResponse } from "next/server";
import { chatAboutQuery } from "@/lib/groq";

export const runtime = "nodejs";
export const maxDuration = 30;

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { message, sql, history = [] } = body;

    if (!message?.trim()) {
      return NextResponse.json({ error: "Message is required" }, { status: 400 });
    }
    if (!process.env.GROQ_API_KEY) {
      return NextResponse.json({ error: "GROQ_API_KEY is not configured" }, { status: 500 });
    }

    const response = await chatAboutQuery(message, sql || "", history);
    return NextResponse.json({ response });
  } catch (err: any) {
    console.error("AI chat error:", err);
    return NextResponse.json({ error: err.message || "Chat failed" }, { status: 500 });
  }
}

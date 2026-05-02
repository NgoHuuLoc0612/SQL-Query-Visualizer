import Groq from "groq-sdk";
import { AiAnalysisResult, SqlAnalysis } from "@/types";

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

const MODEL = "llama-3.3-70b-versatile";

// ─── Main AI Analysis ────────────────────────────────────────────────────────

export async function analyzeWithAI(
  sql: string,
  analysis: SqlAnalysis,
  schemaContext?: string
): Promise<AiAnalysisResult> {
  const prompt = buildAnalysisPrompt(sql, analysis, schemaContext);

  const completion = await groq.chat.completions.create({
    model: MODEL,
    temperature: 0.2,
    max_tokens: 4096,
    response_format: { type: "json_object" },
    messages: [
      {
        role: "system",
        content:
          "You are a senior database performance engineer and SQL expert. Always respond with valid JSON only.",
      },
      { role: "user", content: prompt },
    ],
  });

  const text = completion.choices[0]?.message?.content || "";
  try {
    return validateAndNormalizeResponse(JSON.parse(text));
  } catch {
    throw new Error("Failed to parse AI response as JSON");
  }
}

// ─── AI Chat ─────────────────────────────────────────────────────────────────

export async function chatAboutQuery(
  userMessage: string,
  sql: string,
  history: { role: "user" | "model"; parts: { text: string }[] }[]
): Promise<string> {
  // Convert Gemini history format → OpenAI/Groq format
  const convertedHistory = history.map((h) => ({
    role: h.role === "model" ? ("assistant" as const) : ("user" as const),
    content: h.parts.map((p) => p.text).join(""),
  }));

  const completion = await groq.chat.completions.create({
    model: MODEL,
    temperature: 0.4,
    max_tokens: 2048,
    messages: [
      {
        role: "system",
        content: `You are an expert SQL analyst and database performance specialist.
The user is working on the following SQL query:

\`\`\`sql
${sql}
\`\`\`

Help them understand, optimize, and improve this query. Be specific and practical.
When suggesting SQL changes, always show both the original and the improved version with explanations.`,
      },
      ...convertedHistory,
      { role: "user", content: userMessage },
    ],
  });

  return completion.choices[0]?.message?.content || "";
}

// ─── Natural Language to SQL ─────────────────────────────────────────────────

export async function naturalLanguageToSQL(
  description: string,
  schemaContext?: string
): Promise<{ sql: string; explanation: string }> {
  const completion = await groq.chat.completions.create({
    model: MODEL,
    temperature: 0.3,
    max_tokens: 2048,
    response_format: { type: "json_object" },
    messages: [
      {
        role: "system",
        content:
          "You are an expert SQL developer. Always respond with valid JSON only.",
      },
      {
        role: "user",
        content: `Convert the following natural language description to SQL.

${schemaContext ? `Available schema:\n${schemaContext}\n\n` : ""}User request: "${description}"

Respond with a JSON object with exactly these fields:
{
  "sql": "the complete SQL query",
  "explanation": "brief explanation of what the query does and key choices made"
}

Generate production-quality SQL. Use proper JOINs, aliases, and formatting.`,
      },
    ],
  });

  const text = completion.choices[0]?.message?.content || "";
  return JSON.parse(text);
}

// ─── Prompt builder ───────────────────────────────────────────────────────────

function buildAnalysisPrompt(
  sql: string,
  analysis: SqlAnalysis,
  schemaContext?: string
): string {
  return `Analyze the following SQL query comprehensively.

## SQL Query
\`\`\`sql
${sql}
\`\`\`

## Pre-parsed Analysis
- Type: ${analysis.type}
- Tables: ${analysis.tables.map((t) => (t.alias ? `${t.name} AS ${t.alias}` : t.name)).join(", ")}
- Joins: ${analysis.joins.map((j) => `${j.type} JOIN ${j.table} ON ${j.condition}`).join("; ")}
- Filters: ${analysis.filters.map((f) => f.expression).join("; ")}
- Aggregates: ${analysis.aggregates.map((a) => `${a.function}(${a.column})`).join(", ")}
- Group By: ${analysis.groupBy.join(", ")}
- Order By: ${analysis.orderBy.map((o) => `${o.column} ${o.direction}`).join(", ")}
- Complexity: ${analysis.complexity}
- CTEs: ${analysis.ctes.map((c) => c.name).join(", ") || "none"}
- Subqueries: ${analysis.subqueries.length}
${schemaContext ? `\n## Schema Context\n${schemaContext}` : ""}

## Response Format
Respond with this exact JSON structure:
{
  "summary": "2-3 sentence high-level summary of what this query does",
  "complexity": "Explanation of why this query has ${analysis.complexity} complexity",
  "estimatedPerformance": "Performance assessment: excellent/good/fair/poor with reasoning",
  "explanation": "Detailed technical explanation of the query execution plan and data flow",
  "suggestions": [
    {
      "id": "suggestion-1",
      "type": "index|rewrite|performance|antipattern|style",
      "severity": "info|warning|critical",
      "title": "Short title",
      "description": "Detailed explanation of the issue and why it matters",
      "originalSql": "problematic SQL fragment if applicable",
      "suggestedSql": "improved SQL fragment if applicable",
      "estimatedImprovement": "e.g. 40-60% faster due to index usage"
    }
  ],
  "optimizedQuery": "Complete rewritten optimized version of the SQL query if improvements exist",
  "indexRecommendations": [
    "CREATE INDEX idx_name ON table(column) -- reason"
  ]
}

Rules:
- Be specific and actionable in suggestions
- Include at least 3-5 suggestions if improvements exist
- Look for: missing indexes, cartesian products, correlated subqueries, inefficient LIKE, SELECT *, unnecessary DISTINCT, function calls on indexed columns, implicit type conversions
- If already optimal, give style suggestions
- optimizedQuery must be valid executable SQL`;
}

// ─── Response normalizer ──────────────────────────────────────────────────────

function validateAndNormalizeResponse(data: any): AiAnalysisResult {
  return {
    summary: data.summary || "No summary available",
    complexity: data.complexity || "Unknown complexity",
    estimatedPerformance: data.estimatedPerformance || "Unknown",
    explanation: data.explanation || "No explanation available",
    suggestions: Array.isArray(data.suggestions)
      ? data.suggestions.map((s: any, i: number) => ({
          id: s.id || `suggestion-${i + 1}`,
          type: s.type || "info",
          severity: s.severity || "info",
          title: s.title || "Suggestion",
          description: s.description || "",
          originalSql: s.originalSql,
          suggestedSql: s.suggestedSql,
          estimatedImprovement: s.estimatedImprovement,
        }))
      : [],
    optimizedQuery: data.optimizedQuery,
    indexRecommendations: Array.isArray(data.indexRecommendations)
      ? data.indexRecommendations
      : [],
  };
}

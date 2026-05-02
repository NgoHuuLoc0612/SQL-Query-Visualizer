"use client";

import { create } from "zustand";
import { AppState, SqlAnalysis, SqlFlowNode, SqlFlowEdge, AiAnalysisResult, QueryHistoryItem } from "@/types";

export const useAppStore = create<AppState>((set, get) => ({
  // SQL Editor
  sql: `-- Example: Complex analytics query
WITH monthly_revenue AS (
  SELECT
    DATE_TRUNC('month', o.created_at) AS month,
    c.region,
    c.segment,
    SUM(oi.quantity * oi.unit_price * (1 - oi.discount)) AS revenue,
    COUNT(DISTINCT o.id) AS order_count,
    COUNT(DISTINCT o.customer_id) AS unique_customers
  FROM orders o
  INNER JOIN order_items oi ON o.id = oi.order_id
  INNER JOIN customers c ON o.customer_id = c.id
  WHERE o.status = 'completed'
    AND o.created_at >= '2024-01-01'
    AND c.region IN ('North', 'South', 'East', 'West')
  GROUP BY DATE_TRUNC('month', o.created_at), c.region, c.segment
),
ranked_regions AS (
  SELECT
    *,
    RANK() OVER (PARTITION BY month ORDER BY revenue DESC) AS revenue_rank,
    LAG(revenue) OVER (PARTITION BY region, segment ORDER BY month) AS prev_month_revenue
  FROM monthly_revenue
)
SELECT
  month,
  region,
  segment,
  revenue,
  order_count,
  unique_customers,
  revenue_rank,
  ROUND(
    ((revenue - prev_month_revenue) / NULLIF(prev_month_revenue, 0)) * 100,
    2
  ) AS mom_growth_pct
FROM ranked_regions
WHERE revenue_rank <= 5
ORDER BY month DESC, revenue_rank ASC
LIMIT 100;`,
  setSql: (sql) => set({ sql }),
  formattedSql: "",

  // Analysis
  analysis: null,
  setAnalysis: (analysis) => set({ analysis }),
  isAnalyzing: false,
  setIsAnalyzing: (v) => set({ isAnalyzing: v }),
  analysisError: null,
  setAnalysisError: (e) => set({ analysisError: e }),

  // Flow
  nodes: [],
  edges: [],
  setNodes: (nodes) => set({ nodes }),
  setEdges: (edges) => set({ edges }),

  // AI
  aiAnalysis: null,
  setAiAnalysis: (a) => set({ aiAnalysis: a }),
  isAiAnalyzing: false,
  setIsAiAnalyzing: (v) => set({ isAiAnalyzing: v }),

  // UI
  activeTab: "visualizer",
  setActiveTab: (tab) => set({ activeTab: tab }),
  isPanelCollapsed: false,
  togglePanel: () => set((s) => ({ isPanelCollapsed: !s.isPanelCollapsed })),
  selectedNodeId: null,
  setSelectedNodeId: (id) => set({ selectedNodeId: id }),

  // History
  history: [],
  setHistory: (h) => set({ history: h }),
  addToHistory: (item) =>
    set((s) => ({ history: [item, ...s.history].slice(0, 100) })),
}));

import { Node, Edge } from "reactflow";

// ──────────────────────────────────────────
// SQL Parser Types
// ──────────────────────────────────────────

export type SqlNodeType =
  | "table"
  | "join"
  | "filter"
  | "aggregate"
  | "subquery"
  | "cte"
  | "union"
  | "sort"
  | "limit"
  | "projection";

export interface SqlColumn {
  name: string;
  alias?: string;
  table?: string;
  expression?: string;
  aggregateFunction?: string;
}

export interface SqlJoin {
  type: "INNER" | "LEFT" | "RIGHT" | "FULL" | "CROSS";
  table: string;
  alias?: string;
  condition: string;
}

export interface SqlTable {
  name: string;
  alias?: string;
  schema?: string;
}

export interface SqlFilter {
  expression: string;
  columns: string[];
}

export interface SqlAggregate {
  function: string;
  column: string;
  alias?: string;
}

export interface SqlOrderBy {
  column: string;
  direction: "ASC" | "DESC";
}

export interface SqlAnalysis {
  type: "SELECT" | "INSERT" | "UPDATE" | "DELETE" | "CREATE" | "DROP" | "UNKNOWN";
  tables: SqlTable[];
  columns: SqlColumn[];
  joins: SqlJoin[];
  filters: SqlFilter[];
  aggregates: SqlAggregate[];
  groupBy: string[];
  orderBy: SqlOrderBy[];
  limit?: number;
  offset?: number;
  ctes: { name: string; query: string }[];
  subqueries: string[];
  unions: string[];
  hasDistinct: boolean;
  complexity: "simple" | "moderate" | "complex" | "very_complex";
  estimatedCost?: number;
}

// ──────────────────────────────────────────
// Flow Node Data
// ──────────────────────────────────────────

export interface TableNodeData {
  type: "table";
  tableName: string;
  alias?: string;
  schema?: string;
  columns?: string[];
  rowCount?: number;
}

export interface JoinNodeData {
  type: "join";
  joinType: string;
  condition: string;
  leftTable: string;
  rightTable: string;
}

export interface FilterNodeData {
  type: "filter";
  expression: string;
  columns: string[];
  selectivity?: string;
}

export interface AggregateNodeData {
  type: "aggregate";
  functions: SqlAggregate[];
  groupBy: string[];
}

export interface SubqueryNodeData {
  type: "subquery";
  sql: string;
  alias?: string;
}

export interface SortNodeData {
  type: "sort";
  orderBy: SqlOrderBy[];
  limit?: number;
}

export interface ProjectionNodeData {
  type: "projection";
  columns: SqlColumn[];
  hasDistinct: boolean;
}

export interface CteNodeData {
  type: "cte";
  name: string;
  query: string;
}

export type SqlFlowNodeData =
  | TableNodeData
  | JoinNodeData
  | FilterNodeData
  | AggregateNodeData
  | SubqueryNodeData
  | SortNodeData
  | ProjectionNodeData
  | CteNodeData;

export type SqlFlowNode = Node<SqlFlowNodeData>;
export type SqlFlowEdge = Edge;

// ──────────────────────────────────────────
// AI Analysis
// ──────────────────────────────────────────

export interface AiSuggestion {
  id: string;
  type: "index" | "rewrite" | "performance" | "antipattern" | "style";
  severity: "info" | "warning" | "critical";
  title: string;
  description: string;
  originalSql?: string;
  suggestedSql?: string;
  estimatedImprovement?: string;
}

export interface AiAnalysisResult {
  summary: string;
  suggestions: AiSuggestion[];
  complexity: string;
  estimatedPerformance: string;
  optimizedQuery?: string;
  explanation: string;
  indexRecommendations: string[];
}

// ──────────────────────────────────────────
// Query History (Supabase)
// ──────────────────────────────────────────

export interface QueryHistoryItem {
  id: string;
  user_id: string;
  sql: string;
  name?: string;
  tags?: string[];
  analysis: SqlAnalysis;
  ai_analysis?: AiAnalysisResult;
  created_at: string;
  updated_at: string;
  is_favorite: boolean;
  execution_time_ms?: number;
}

// ──────────────────────────────────────────
// Supabase DB Schema
// ──────────────────────────────────────────

export interface Database {
  public: {
    Tables: {
      query_history: {
        Row: QueryHistoryItem;
        Insert: Omit<QueryHistoryItem, "id" | "created_at" | "updated_at">;
        Update: Partial<QueryHistoryItem>;
      };
      saved_queries: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          description?: string;
          sql: string;
          tags: string[];
          created_at: string;
          updated_at: string;
        };
        Insert: Omit<
          Database["public"]["Tables"]["saved_queries"]["Row"],
          "id" | "created_at" | "updated_at"
        >;
        Update: Partial<
          Database["public"]["Tables"]["saved_queries"]["Row"]
        >;
      };
      schema_definitions: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          tables: Record<string, { columns: string[]; primaryKey?: string; foreignKeys?: Record<string, string> }>;
          created_at: string;
        };
        Insert: Omit<Database["public"]["Tables"]["schema_definitions"]["Row"], "id" | "created_at">;
        Update: Partial<Database["public"]["Tables"]["schema_definitions"]["Row"]>;
      };
    };
  };
}

// ──────────────────────────────────────────
// App State (Zustand)
// ──────────────────────────────────────────

export interface AppState {
  // SQL Editor
  sql: string;
  setSql: (sql: string) => void;
  formattedSql: string;

  // Analysis
  analysis: SqlAnalysis | null;
  setAnalysis: (a: SqlAnalysis | null) => void;
  isAnalyzing: boolean;
  setIsAnalyzing: (v: boolean) => void;
  analysisError: string | null;
  setAnalysisError: (e: string | null) => void;

  // Flow
  nodes: SqlFlowNode[];
  edges: SqlFlowEdge[];
  setNodes: (nodes: SqlFlowNode[]) => void;
  setEdges: (edges: SqlFlowEdge[]) => void;

  // AI
  aiAnalysis: AiAnalysisResult | null;
  setAiAnalysis: (a: AiAnalysisResult | null) => void;
  isAiAnalyzing: boolean;
  setIsAiAnalyzing: (v: boolean) => void;

  // UI
  activeTab: "visualizer" | "ai" | "history" | "schema";
  setActiveTab: (tab: AppState["activeTab"]) => void;
  isPanelCollapsed: boolean;
  togglePanel: () => void;
  selectedNodeId: string | null;
  setSelectedNodeId: (id: string | null) => void;

  // History
  history: QueryHistoryItem[];
  setHistory: (h: QueryHistoryItem[]) => void;
  addToHistory: (item: QueryHistoryItem) => void;
}

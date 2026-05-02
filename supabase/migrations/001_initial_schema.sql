-- ════════════════════════════════════════
-- SQL Query Visualizer - Supabase Schema
-- Run this in your Supabase SQL Editor
-- ════════════════════════════════════════

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ─── Query History ───────────────────────
CREATE TABLE IF NOT EXISTS public.query_history (
  id            UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id       UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  sql           TEXT NOT NULL,
  name          TEXT,
  tags          TEXT[] DEFAULT '{}',
  analysis      JSONB,
  ai_analysis   JSONB,
  is_favorite   BOOLEAN DEFAULT false,
  execution_time_ms INTEGER,
  created_at    TIMESTAMPTZ DEFAULT now(),
  updated_at    TIMESTAMPTZ DEFAULT now()
);

-- Indexes for query_history
CREATE INDEX IF NOT EXISTS idx_query_history_user_id ON public.query_history(user_id);
CREATE INDEX IF NOT EXISTS idx_query_history_created_at ON public.query_history(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_query_history_is_favorite ON public.query_history(user_id, is_favorite) WHERE is_favorite = true;
CREATE INDEX IF NOT EXISTS idx_query_history_tags ON public.query_history USING GIN(tags);

-- ─── Saved Queries ────────────────────────
CREATE TABLE IF NOT EXISTS public.saved_queries (
  id            UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id       UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name          TEXT NOT NULL,
  description   TEXT,
  sql           TEXT NOT NULL,
  tags          TEXT[] DEFAULT '{}',
  created_at    TIMESTAMPTZ DEFAULT now(),
  updated_at    TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_saved_queries_user_id ON public.saved_queries(user_id);
CREATE INDEX IF NOT EXISTS idx_saved_queries_tags ON public.saved_queries USING GIN(tags);

-- ─── Schema Definitions ──────────────────
CREATE TABLE IF NOT EXISTS public.schema_definitions (
  id            UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id       UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name          TEXT NOT NULL DEFAULT 'Default Schema',
  tables        JSONB NOT NULL DEFAULT '{}',
  created_at    TIMESTAMPTZ DEFAULT now(),
  updated_at    TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_schema_definitions_user_id ON public.schema_definitions(user_id);

-- ─── Auto-update updated_at ──────────────
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_query_history_updated_at
  BEFORE UPDATE ON public.query_history
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_saved_queries_updated_at
  BEFORE UPDATE ON public.saved_queries
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_schema_definitions_updated_at
  BEFORE UPDATE ON public.schema_definitions
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ─── Row Level Security ──────────────────
ALTER TABLE public.query_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.saved_queries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.schema_definitions ENABLE ROW LEVEL SECURITY;

-- query_history policies
CREATE POLICY "Users can view own query history"
  ON public.query_history FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own query history"
  ON public.query_history FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own query history"
  ON public.query_history FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own query history"
  ON public.query_history FOR DELETE
  USING (auth.uid() = user_id);

-- saved_queries policies
CREATE POLICY "Users can manage own saved queries"
  ON public.saved_queries FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- schema_definitions policies
CREATE POLICY "Users can manage own schema definitions"
  ON public.schema_definitions FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- ─── Helpful views ───────────────────────
CREATE OR REPLACE VIEW public.query_history_summary AS
SELECT
  h.id,
  h.user_id,
  h.name,
  h.sql,
  h.tags,
  h.is_favorite,
  h.created_at,
  h.analysis->>'type' AS query_type,
  h.analysis->>'complexity' AS complexity,
  jsonb_array_length(COALESCE(h.analysis->'tables', '[]')) AS table_count,
  jsonb_array_length(COALESCE(h.analysis->'joins', '[]')) AS join_count,
  jsonb_array_length(COALESCE(h.analysis->'aggregates', '[]')) AS aggregate_count,
  h.ai_analysis IS NOT NULL AS has_ai_analysis
FROM public.query_history h;

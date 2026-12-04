-- 5DESIGN V10 Core Migration (Non-destructive & Reversible)
-- Preserves all existing tables: design_catalog, design_documents, design_user_documents

CREATE TABLE IF NOT EXISTS public.v10_entities (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  domain text NOT NULL CHECK (domain IN (
    'collections', 'visual_reports', 'visual_dna', 'knowledge',
    'conversations', 'context_summaries', 'brands', 'campaigns',
    'quality_reviews', 'research_sessions', 'creative_preferences'
  )),
  id text NOT NULL CHECK (id ~ '^[A-Za-z0-9_-]{1,100}$'),
  body jsonb NOT NULL CHECK (jsonb_typeof(body) = 'object'),
  version integer NOT NULL DEFAULT 1,
  deleted_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, domain, id)
);

CREATE INDEX IF NOT EXISTS idx_v10_entities_user_domain_updated
  ON public.v10_entities (user_id, domain, updated_at DESC)
  WHERE deleted_at IS NULL;

ALTER TABLE public.v10_entities ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.v10_entities FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.v10_entities TO authenticated;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'v10_entities' AND policyname = 'v10_entities_select') THEN
    CREATE POLICY v10_entities_select ON public.v10_entities FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'v10_entities' AND policyname = 'v10_entities_insert') THEN
    CREATE POLICY v10_entities_insert ON public.v10_entities FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'v10_entities' AND policyname = 'v10_entities_update') THEN
    CREATE POLICY v10_entities_update ON public.v10_entities FOR UPDATE TO authenticated USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'v10_entities' AND policyname = 'v10_entities_delete') THEN
    CREATE POLICY v10_entities_delete ON public.v10_entities FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.v10_jobs (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  id text NOT NULL CHECK (id ~ '^[A-Za-z0-9_-]{1,100}$'),
  job_type text NOT NULL CHECK (job_type IN ('visual_analysis', 'reverse_design', 'campaign_batch', 'research_deep')),
  status text NOT NULL CHECK (status IN ('pending', 'running', 'partial', 'completed', 'failed', 'cancelled')),
  current_step text NOT NULL DEFAULT 'init',
  progress integer NOT NULL DEFAULT 0 CHECK (progress >= 0 AND progress <= 100),
  state jsonb NOT NULL DEFAULT '{}'::jsonb,
  error_code text NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, id)
);

ALTER TABLE public.v10_jobs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.v10_jobs FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.v10_jobs TO authenticated;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'v10_jobs' AND policyname = 'v10_jobs_all') THEN
    CREATE POLICY v10_jobs_all ON public.v10_jobs FOR ALL TO authenticated USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);
  END IF;
END $$;

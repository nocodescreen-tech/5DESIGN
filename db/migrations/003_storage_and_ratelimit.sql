-- 5DESIGN V10 Migration 003: Private Storage Bucket & Atomic Distributed Rate Limiting
-- Non-destructive & reversible

-- 1. Private Supabase Storage bucket for permanent Template Vault images
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('5design-templates', '5design-templates', false, 2097152, ARRAY['image/webp', 'image/png', 'image/jpeg'])
ON CONFLICT (id) DO NOTHING;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = '5design_templates_user_select') THEN
    CREATE POLICY "5design_templates_user_select" ON storage.objects FOR SELECT TO authenticated
      USING (bucket_id = '5design-templates' AND (storage.foldername(name))[1] = (select auth.uid())::text);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = '5design_templates_user_insert') THEN
    CREATE POLICY "5design_templates_user_insert" ON storage.objects FOR INSERT TO authenticated
      WITH CHECK (bucket_id = '5design-templates' AND (storage.foldername(name))[1] = (select auth.uid())::text);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = '5design_templates_user_update') THEN
    CREATE POLICY "5design_templates_user_update" ON storage.objects FOR UPDATE TO authenticated
      USING (bucket_id = '5design-templates' AND (storage.foldername(name))[1] = (select auth.uid())::text);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = '5design_templates_user_delete') THEN
    CREATE POLICY "5design_templates_user_delete" ON storage.objects FOR DELETE TO authenticated
      USING (bucket_id = '5design-templates' AND (storage.foldername(name))[1] = (select auth.uid())::text);
  END IF;
END $$;

-- 2. Atomic distributed rate limiting table (NO direct user write/delete access)
CREATE TABLE IF NOT EXISTS public.v10_rate_limits (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  route_key text NOT NULL,
  window_start timestamptz NOT NULL,
  request_count integer NOT NULL DEFAULT 1,
  PRIMARY KEY (user_id, route_key, window_start)
);

ALTER TABLE public.v10_rate_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.v10_rate_limits FROM PUBLIC, anon, authenticated;

-- Atomic SECURITY DEFINER RPC: users cannot reset or tamper with their own counters
CREATE OR REPLACE FUNCTION public.consume_ai_rate_limit(
  p_route_key text,
  p_max_per_minute integer
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_window timestamptz := date_trunc('minute', now());
  v_max integer := LEAST(GREATEST(COALESCE(p_max_per_minute, 1), 1), 60);
  v_count integer;
BEGIN
  IF v_uid IS NULL OR p_route_key IS NULL OR char_length(p_route_key) NOT BETWEEN 1 AND 120 THEN
    RETURN false;
  END IF;

  INSERT INTO public.v10_rate_limits (user_id, route_key, window_start, request_count)
  VALUES (v_uid, p_route_key, v_window, 1)
  ON CONFLICT (user_id, route_key, window_start)
  DO UPDATE SET request_count = public.v10_rate_limits.request_count + 1
  RETURNING request_count INTO v_count;

  RETURN v_count <= v_max;
END;
$$;

REVOKE ALL ON FUNCTION public.consume_ai_rate_limit(text, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.consume_ai_rate_limit(text, integer) TO authenticated;

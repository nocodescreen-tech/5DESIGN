-- 5DESIGN V10 Migration 003: Private Storage Bucket & Distributed Rate Limiting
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

-- 2. Distributed rate limiting table for AI endpoints across serverless instances
CREATE TABLE IF NOT EXISTS public.v10_rate_limits (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  route_key text NOT NULL,
  window_start timestamptz NOT NULL,
  request_count integer NOT NULL DEFAULT 1,
  PRIMARY KEY (user_id, route_key, window_start)
);

ALTER TABLE public.v10_rate_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.v10_rate_limits FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.v10_rate_limits TO authenticated;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'v10_rate_limits' AND policyname = 'v10_rate_limits_user') THEN
    CREATE POLICY v10_rate_limits_user ON public.v10_rate_limits FOR ALL TO authenticated
      USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);
  END IF;
END $$;

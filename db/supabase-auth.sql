-- Applied to Supabase on 2026-12-03. Original legacy documents remain untouched.
CREATE TABLE IF NOT EXISTS public.design_user_documents (
 user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 namespace text NOT NULL CHECK(namespace IN ('projects','references','favorites')),
 id text NOT NULL CHECK(id ~ '^[A-Za-z0-9_-]{1,100}$'),
 body jsonb NOT NULL CHECK(jsonb_typeof(body)='object'),
 updated_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(user_id,namespace,id)
);
ALTER TABLE public.design_user_documents ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.design_user_documents FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.design_user_documents TO authenticated;
CREATE POLICY design_user_select ON public.design_user_documents FOR SELECT TO authenticated USING ((select auth.uid())=user_id);
CREATE POLICY design_user_insert ON public.design_user_documents FOR INSERT TO authenticated WITH CHECK ((select auth.uid())=user_id);
CREATE POLICY design_user_update ON public.design_user_documents FOR UPDATE TO authenticated USING ((select auth.uid())=user_id) WITH CHECK ((select auth.uid())=user_id);
CREATE POLICY design_user_delete ON public.design_user_documents FOR DELETE TO authenticated USING ((select auth.uid())=user_id);
GRANT SELECT ON public.design_catalog TO authenticated;
CREATE POLICY design_catalog_authenticated_read ON public.design_catalog FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);

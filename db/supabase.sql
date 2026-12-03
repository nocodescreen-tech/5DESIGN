-- Supabase: tables privées 5DESIGN. Le serveur utilise exclusivement une clé secrète.
CREATE TABLE IF NOT EXISTS public.design_catalog (version text PRIMARY KEY, body jsonb NOT NULL CHECK (jsonb_typeof(body)='object'), created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS public.design_documents (namespace text NOT NULL CHECK(namespace IN ('projects','references','favorites')), id text NOT NULL, body jsonb NOT NULL CHECK(jsonb_typeof(body)='object'), updated_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(namespace,id));
ALTER TABLE public.design_catalog ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.design_documents ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.design_catalog, public.design_documents FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.design_catalog TO service_role;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.design_documents TO service_role;

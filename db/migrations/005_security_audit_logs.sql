-- 5DESIGN V10 Migration 005: Security Audit Logs
-- Non-destructive & idempotent

CREATE TABLE IF NOT EXISTS public.v10_security_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  event text NOT NULL,
  ip_address text,
  user_agent text,
  route_path text,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_v10_security_logs_created
  ON public.v10_security_logs (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_v10_security_logs_user_created
  ON public.v10_security_logs (user_id, created_at DESC);

ALTER TABLE public.v10_security_logs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.v10_security_logs FROM PUBLIC, anon, authenticated;

CREATE POLICY "v10_security_logs_select_own"
  ON public.v10_security_logs FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()));

CREATE OR REPLACE FUNCTION public.log_v10_security_event(
  p_event text,
  p_ip text DEFAULT NULL,
  p_ua text DEFAULT NULL,
  p_route text DEFAULT NULL,
  p_details jsonb DEFAULT '{}'::jsonb
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_event IS NULL OR char_length(p_event) NOT BETWEEN 1 AND 80 THEN
    RETURN;
  END IF;
  INSERT INTO public.v10_security_logs (user_id, event, ip_address, user_agent, route_path, details)
  VALUES (
    auth.uid(),
    left(p_event, 80),
    left(COALESCE(p_ip, ''), 64),
    left(COALESCE(p_ua, ''), 180),
    left(COALESCE(p_route, ''), 160),
    COALESCE(p_details, '{}'::jsonb)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.log_v10_security_event(text, text, text, text, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.log_v10_security_event(text, text, text, text, jsonb) TO authenticated;

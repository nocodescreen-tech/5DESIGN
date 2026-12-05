-- 5DESIGN V10 Migration 004: Performance Indexes & Job Cleanup Support
-- Non-destructive & idempotent

CREATE INDEX IF NOT EXISTS idx_v10_jobs_user_status_updated
  ON public.v10_jobs (user_id, status, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_v10_rate_limits_window
  ON public.v10_rate_limits (window_start);

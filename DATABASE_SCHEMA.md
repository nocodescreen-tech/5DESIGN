# 5DESIGN V10 — DATABASE SCHEMA & MIGRATION DEPENDENCIES

## Ordre d'application des migrations (idempotentes & non destructives)
Les tables existantes (`public.design_catalog`, `public.design_documents`, `public.design_user_documents`) sont intégralement préservées.

1. **`db/migrations/002_v10_core.sql`**
   - Crée `public.v10_entities` (RLS `auth.uid() = user_id`) et `public.v10_jobs` (RLS `auth.uid() = user_id`).
   - **Dépendances code** :
     - `src/repositories/supabase.mjs` (`listDomainEntities`, `upsertDomainEntity`, `deleteDomainEntity`) -> utilise `v10_entities` (fallback automatique sur `design_user_documents` si `404`).
     - `src/vercel/handler.mjs` (`/api/v10/:domain`, `/api/v10/:domain/:id`) -> persiste `collections`, `visual_reports`, `visual_dna`, `knowledge`, `conversations`, `context_summaries`, `brands`, `campaigns`, `quality_reviews`, `research_sessions`, `creative_preferences`.
     - `public/app.mjs` & `public/modules/v10-ui.mjs` -> persistance des rapports visuels, conversations Copilot, mémoire compressée, Visual DNA, marques et collections.

2. **`db/migrations/003_storage_and_ratelimit.sql`**
   - Crée le bucket privé `5design-templates` (`public = false`) + 4 politiques RLS sur `storage.objects` isolées par `(storage.foldername(name))[1] = auth.uid()::text`.
   - Crée `public.v10_rate_limits` (`REVOKE ALL` pour `PUBLIC, anon, authenticated`) + fonction `SECURITY DEFINER` `public.consume_ai_rate_limit(p_route_key text, p_max_per_minute integer)`.
   - **Dépendances code** :
     - `src/repositories/supabase.mjs` (`uploadTemplateBinary`, `downloadTemplateBinary`) & `src/vercel/handler.mjs` (`/api/v10/storage/templates/:id`) & `public/app.mjs` (`attachImage`) -> stockage privé des templates permanents.
     - `src/repositories/supabase.mjs` (`checkDistributedRateLimit`) & `src/vercel/handler.mjs` (`/api/ai/*`) -> limitation distribuée atomique anti-contournement (fallback local si RPC `404`).

3. **`db/migrations/004_v10_indexes.sql`**
   - Crée les index `idx_v10_jobs_user_status_updated` et `idx_v10_rate_limits_window`.
   - **Dépendances code** : performances des requêtes `v10_jobs` et fenêtre `v10_rate_limits`.

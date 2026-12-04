# 5DESIGN V10 — DATABASE SCHEMA

## Tables existantes (conservées sans perte de données)
- `public.design_catalog` (`version`, `body` jsonb, `created_at`) — Catalogue partagé V4.1 (41 références).
- `public.design_documents` (`namespace`, `id`, `body`, `updated_at`) — Stockage legacy serveur.
- `public.design_user_documents` (`user_id`, `namespace`, `id`, `body` jsonb, `updated_at`) — Documents utilisateur isolés par RLS (`projects`, `references`, `favorites`).

## Extensions V10 (via migrations versionnées et namespaces/tables dédiés)
Les nouvelles entités V10 (`visual_analysis_jobs`, `visual_analysis_reports`, `visual_dna`, `knowledge_documents`, `conversations`, `context_summaries`, `brand_profiles`, `campaigns`, `collections`, `quality_reviews`, `research_sessions`) sont modélisées dans `db/migrations/002_v10_core.sql` avec :
- Isolation stricte par `user_id` et politiques RLS `auth.uid() = user_id`.
- Contrainte explicite interdisant le stockage d'images temporaires en Base64 dans les rapports.
- Compatibilité ascendante avec `design_user_documents` pour ne jamais casser les données existantes.

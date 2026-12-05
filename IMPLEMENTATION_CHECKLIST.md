# 5DESIGN V10 — IMPLEMENTATION CHECKLIST

Statuts autorisés : `TODO` | `IN_PROGRESS` | `IMPLEMENTED` | `TESTED` | `VERIFIED` | `BLOCKED`

## Audit V10 — État exact
- [ ] `BLOCKED` **41 véritables images originales** : absentes du dépôt et du disque local ; stockage privé Supabase Storage (`/api/v10/storage/templates/:id`) et import permanent `VERIFIED`.
- [ ] `BLOCKED` **Application des migrations SQL 002 & 003 sur Supabase live** : fichiers prêts ([002_v10_core.sql](db/migrations/002_v10_core.sql), [003_storage_and_ratelimit.sql](db/migrations/003_storage_and_ratelimit.sql)) ; accès direct au projet Supabase de production indisponible depuis le sandbox.
- [x] `VERIFIED` **Rate limiting PostgreSQL atomique & anti-contournement** : `REVOKE ALL` sur `v10_rate_limits`, fonction `SECURITY DEFINER` `consume_ai_rate_limit(text, integer)` via `auth.uid()`, appelée par `checkDistributedRateLimit` (`POST /rest/v1/rpc/consume_ai_rate_limit`).
- [x] `VERIFIED` **Exécution réelle du Quality Inspector dans l'orchestrateur** : Phase 3 séquentielle de `executeOrchestration` exécutant `quality_inspector` sur les sorties spécialistes + synthèse, avec détection des contradictions.
- [x] `VERIFIED` **Tests E2E Playwright intégrés à GitHub Actions** : job `e2e-browser` dans [.github/workflows/ci.yml](.github/workflows/ci.yml) + test responsive mobile (`390x844`) dans [e2e_browser.py](test/e2e_browser.py).
- [x] `VERIFIED` **Persistance rapports, suppression temp image, analyse adaptative, Knowledge + Copilot, mémoire par projet**.
- [x] `VERIFIED` **Recherche Exa live** : déjà vérifiée en production (commit `f1b788f` + confirmation utilisateur).
- [ ] `BLOCKED` **Tests live sans mocks (NVIDIA, Supabase) & analyse Expert sur flyers réels en Preview/Prod** : requiert les secrets de session/environnement en ligne.

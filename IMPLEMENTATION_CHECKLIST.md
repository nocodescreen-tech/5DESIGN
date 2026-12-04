# 5DESIGN V10 — IMPLEMENTATION CHECKLIST

Statuts autorisés : `TODO` | `IN_PROGRESS` | `IMPLEMENTED` | `TESTED` | `VERIFIED` | `BLOCKED`

## Checklist des priorités (Audit & /goal)
- [ ] `BLOCKED` **Intégration permanente des 41 images originales** : `5DEV_Premium_Flyer_System_V4.1_Manuel_Complet.pdf` et `5DESIGN_41_References_V8.json` absents du dépôt et du disque local ; mécanisme d'import permanent (`PUT /api/v10/storage/templates/:id` + `PUT /api/references/:id`) `VERIFIED`.
- [x] `VERIFIED` **Stockage privé Supabase Storage** : route `/api/v10/storage/templates/:id`, client `uploadTemplateBinary` / `downloadTemplateBinary`, migration [003_storage_and_ratelimit.sql](db/migrations/003_storage_and_ratelimit.sql), testé (`AUDIT: Supabase Storage template upload & distributed rate limit`).
- [ ] `BLOCKED` **Validation réelle de la migration SQL en production** : migrations [002_v10_core.sql](db/migrations/002_v10_core.sql) et [003_storage_and_ratelimit.sql](db/migrations/003_storage_and_ratelimit.sql) prêtes et non destructives ; exécution directe sur le projet Supabase de production impossible depuis ce sandbox sans clé `service_role` / accès CLI Supabase.
- [x] `VERIFIED` **Persistance et récupération des rapports** : sauvegarde `PUT /api/v10/visual_reports/:id` (sans Base64), rechargement automatique après reload vérifié en E2E navigateur (`test/e2e_browser.py`).
- [x] `VERIFIED` **Suppression automatique des images temporaires** : révocation `ObjectURL` après sauvegarde réussie tout en conservant le rapport affiché, vérifié en E2E navigateur.
- [x] `VERIFIED` **Validation de l'analyse adaptative** : `planAdaptiveRegions` (`fast`, `detailed`, `expert`), mesures RGBA locales et couverture honnête vérifiés par tests unitaires et E2E navigateur.
- [x] `VERIFIED` **Exécution réelle des agents spécialisés** : `executeOrchestration` (spécialistes parallèles + synthèse séquentielle Creative Director + détection de contradictions) et route `/api/ai/orchestrate` testés.
- [x] `VERIFIED` **Connexion Knowledge Engine, Visual DNA et rapports au Copilot** : injection automatique des fiches `retrieveRelevantKnowledge` côté serveur (`/api/ai/chat`) et du `labReport` dans `chatContext()`.
- [x] `VERIFIED` **Restauration de la mémoire par projet** : persistance `context_summaries` et `conversations` par projet au démarrage et après compression (`compactChat`).
- [x] `VERIFIED` **Protection distribuée des API** : table `v10_rate_limits` + `checkDistributedRateLimit` testée (retourne HTTP 429 si quota dépassé).
- [x] `VERIFIED` **Tests E2E dans le navigateur** : `test/e2e_browser.py` (Chromium Playwright) — 8 scénarios end-to-end passés avec 0 erreur console/page.
- [x] `VERIFIED` **Actualisation de la documentation** : `ROADMAP_V10.md`, `IMPLEMENTATION_CHECKLIST.md`, `TEST_REPORT.md`, `CHANGELOG.md`.
- [ ] `BLOCKED` **Fusion dans `main` et déploiement final** : en attente de la validation Preview Vercel, de l'application des migrations SQL sur Supabase et de l'autorisation de fusion.

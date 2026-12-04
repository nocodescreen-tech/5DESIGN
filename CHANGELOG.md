# CHANGELOG — 5DESIGN V10

## [10.0.0-rc.1] - LOTS 02-12 (2026-12-04)
### Added
- Template Vault (`public/modules/template-vault.mjs`) : enrichissement RGB, 33 familles graphiques, recherche multi-critères, similarité, comparaison.
- Temporary Image Lab (`public/modules/image-lab.mjs`) : validation magic bytes PNG/JPEG/WebP et libération stricte des ObjectURLs.
- Visual Intelligence Engine (`public/modules/visual-intelligence.mjs`) : mesures locales RGBA, découpage adaptatif multi-échelle, audit de couverture.
- Reverse Design & Visual DNA (`public/modules/reverse-design.mjs`, `public/modules/visual-dna.mjs`) : arbre de calques estimés, schéma SVG, export Markdown, extraction et mixage Visual DNA.
- Knowledge Engine (`public/modules/knowledge-base.mjs`) & Orchestrateur 15 agents (`src/services/orchestrator.mjs`).
- Memory Engine (`public/modules/memory-engine.mjs`) : 5 couches mémoire et points de restauration.
- Quality Control, Brand Studio & Campaign Studio (`public/modules/quality-control.mjs`, `public/modules/brand-campaign.mjs`).
- UI/UX V10 (`public/styles/v10.css`, `public/modules/v10-ui.mjs`, `public/index.html`) : mode clair/sombre, navigation étendue, workspaces V10.
- 36/36 tests automatisés passés (`npm test`).

## [10.0.0-alpha.1] - LOT 01 (2026-12-04)
### Added
- Branche `feature/creative-intelligence-os-v10`.
- Documentation et suivi V10 (`ROADMAP_V10.md`, `IMPLEMENTATION_CHECKLIST.md`, `ARCHITECTURE.md`, `SECURITY.md`, `DATABASE_SCHEMA.md`, `AI_MODELS.md`, `TEST_REPORT.md`, `DEPLOYMENT.md`, `CHANGELOG.md`).
- Synchronisation automatisée `public/` -> `src/vercel/assets.mjs` via `scripts/sync-assets.mjs`.

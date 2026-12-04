# 5DESIGN V10 — ARCHITECTURE

## Vue d'ensemble
5DESIGN Creative Intelligence OS V10 est une application web full-stack Node.js 22+ (ESM natif, zéro framework lourd côté serveur) déployée sur Vercel (`api/studio.mjs`) avec Supabase (Auth PKCE + PostgreSQL + RLS + Storage) et les APIs NVIDIA NIM et Exa.

## Problèmes identifiés lors de l'audit (LOT 01)
1. **Duplication `public/` vs `src/vercel/assets.mjs`** : les fichiers frontend étaient dupliqués manuellement dans un bundle JS statique. Solution : `scripts/sync-assets.mjs` génère `src/vercel/assets.mjs` automatiquement à partir de `public/`.
2. **Monolithe `src/vercel/handler.mjs` et `src/vercel/nvidia.mjs`** : séparation insuffisante entre routage, validation, logique métier et appels fournisseurs. Solution : organisation progressive en domaines (`src/domain/`, `src/services/`, `src/repositories/`, `src/validation/`, `src/providers/`).
3. **Limites serverless Vercel (`maxDuration: 60s`)** : les analyses multi-zones complexes ne doivent pas dépendre d'une seule requête longue. Solution : architecture de tâches par étapes (`visual_analysis_jobs`) avec reprise incrémentale côté client et persistance d'état.
4. **Rate limiting en mémoire locale (`Map`)** : insuffisant en environnement distribué ; complété par des garde-fous explicites et budgets par utilisateur.

## Structure cible
- `api/studio.mjs` : Point d'entrée Vercel Serverless.
- `src/vercel/` : Adaptateurs HTTP, authentification Supabase, routeurs par domaine.
- `src/domain/` : Logique métier pure (Visual Intelligence, Reverse Design, Visual DNA, Knowledge, Emotion, Quality, Commandes, Brand, Campaign).
- `src/providers/` : Clients NVIDIA NIM, Exa Research, Supabase REST/Storage.
- `src/validation/` : Schémas et validateurs stricts d'entrées/sorties.
- `public/` : Interface utilisateur modulaire (ESM navigateur, Design System V10, composants et pages).
- `db/` : Schémas et migrations SQL versionnées avec RLS.
- `test/` : Tests unitaires, d'intégration et E2E.

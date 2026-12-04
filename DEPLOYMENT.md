# 5DESIGN V10 — DEPLOYMENT & OBSERVABILITY

## Environnement cible
- **Production** : Vercel (`main` -> `https://5design.vercel.app`)
- **Preview** : Vercel Preview sur la branche `feature/creative-intelligence-os-v10`
- **Base de données & Auth** : Supabase PostgreSQL + Auth + Storage
- **Build command** : `node scripts/build-vercel.mjs`
- **Output directory** : `dist`
- **Max duration serverless** : `60s` (`api/studio.mjs`)

## Variables d'environnement requises (côté Vercel / serveur uniquement)
- `CLE_NVIDIA` (ou `NVIDIA_API_KEY`)
- `BASE_URL` (optionnel, épinglé sur `https://integrate.api.nvidia.com/v1`)
- `EXA_API_KEY` (optionnel, active la recherche Exa)
- `NVIDIA_ALLOWED_EMAILS` (optionnel, liste blanche d'accès IA)

## Stratégie de tâches longues (Vercel 60s limit)
Aucune opération ne doit dépasser 60s dans une seule requête HTTP. Le moteur d'analyse visuelle découpe les analyses complexes en étapes atomiques (mesures locales côté client -> globale -> régions adaptatives -> synthèse -> sauvegarde) reprenables individuellement en cas d'échec partiel.

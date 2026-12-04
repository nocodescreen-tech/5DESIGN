# 5DESIGN V10 — SECURITY & PRIVACY

## Modèle de sécurité
- **Authentification** : Supabase Auth (email/mot de passe + PKCE), jetons stockés exclusivement dans des cookies `__Host-5d_access` et `__Host-5d_refresh` (`HttpOnly; Secure; SameSite=Lax`).
- **Isolation des données** : Row Level Security (RLS) PostgreSQL activée sur toutes les tables utilisateur (`auth.uid() = user_id`). Aucun secret `service_role` n'est utilisé pour les requêtes utilisateur.
- **Protection CSRF / Origine** : Vérification stricte `Origin === url.origin` et rejet de `sec-fetch-site: cross-site` sur toute mutation (`POST`, `PUT`, `DELETE`).
- **Headers de sécurité** : `Content-Security-Policy` stricte (`default-src 'self'; script-src 'self'; object-src 'none'; frame-ancestors 'none'`), `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, `Cache-Control: no-store`.
- **Anti-Injection IA** : Tous les briefs, contenus web Exa et textes extraits d'images sont encapsulés comme des données non fiables et ne peuvent jamais modifier les instructions système ou schémas JSON.
- **Validation des fichiers** : Vérification des magic bytes réels (PNG, JPEG, WebP), taille maximale bornée, aucune exécution SVG côté serveur.
- **Confidentialité des images temporaires** : Les images du Temporary Image Lab ne sont jamais stockées en Base64 dans PostgreSQL ni ajoutées automatiquement au Template Vault. Elles sont libérées après confirmation de sauvegarde du rapport.
- **Secrets** : `CLE_NVIDIA` / `NVIDIA_API_KEY` et `EXA_API_KEY` restent exclusivement côté serveur et ne sont jamais journalisés ni exposés dans les réponses API.

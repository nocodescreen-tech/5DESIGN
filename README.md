# 5DESIGN — Creative Studio V1.0

41 références techniques, 20 catégories, 32 commandes et alias. Générateur de briefs, bibliothèque, projets, favoris, import de visuels autorisés et export TXT/JSON.

## Démarrage local
Node.js 22 ou ultérieur.
```sh
npm install
npm test
npm start
```
Ouvrir http://127.0.0.1:3000. En local, le stockage est sur disque si DATABASE_URL est absente.

## Déploiement permanent + Neon
Utiliser Railway Hobby (Serverless désactivé) ou un VPS Docker. Connecter le dépôt GitHub, conserver la base Neon existante. Configurer NODE_ENV=production, HOST=0.0.0.0, DATABASE_URL et APP_PASSWORD (16 caractères minimum) comme secrets dans l’hébergeur, jamais dans GitHub. Le port est injecté par Railway. Le Dockerfile fournit un runtime Node 22 non-root. Configurer le healthcheck /health et vérifier storage=postgresql. L’identifiant HTTP Basic est studio. Utiliser HTTPS. Aucun hébergeur n’a été activé ni abonnement souscrit.

## Références
Les 41 fiches sont dans public/catalog.json et initialisées dans Neon. Les visuels Pinterest originaux ne sont pas publiés : importer les images autorisées via la bibliothèque privée. Les polices et effets sont des estimations. Les commandes sont des instructions pour un moteur de génération, pas un générateur d'images autonome.

## Sécurité
Ne jamais publier .env, DATABASE_URL, APP_PASSWORD ou images privées. Le mode actuel est mono-utilisateur. Pour plusieurs comptes, prévoir authentification et isolation des données.

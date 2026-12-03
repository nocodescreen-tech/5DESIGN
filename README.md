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

## Déploiement Render + Neon
Le fichier render.yaml définit un service Node.js Free, sans créer de nouvelle base. Connecter ce dépôt à Render via New > Blueprint. Saisir les deux secrets dans le tableau de bord, jamais dans GitHub :
- DATABASE_URL : chaîne PostgreSQL Neon du projet 5DESIGN, base fivedesign (SSL requis).
- APP_PASSWORD : mot de passe privé aléatoire de 16 caractères minimum.

Identifiant HTTP Basic : studio. Déployer uniquement derrière HTTPS. Le serveur refuse de démarrer en production sans DATABASE_URL, ou en écoute publique sans mot de passe suffisamment long. Vérifier /health : {"ok":true,"storage":"postgresql"}. Puis tester création d'un projet, rechargement et persistance après redéploiement. Le plan gratuit Render peut se mettre en veille.

## Références
Les 41 fiches sont dans public/catalog.json et initialisées dans Neon. Les visuels Pinterest originaux ne sont pas publiés : importer les images autorisées via la bibliothèque privée. Les polices et effets sont des estimations. Les commandes sont des instructions pour un moteur de génération, pas un générateur d'images autonome.

## Sécurité
Ne jamais publier .env, DATABASE_URL, APP_PASSWORD ou images privées. Le mode actuel est mono-utilisateur. Pour plusieurs comptes, prévoir authentification et isolation des données.

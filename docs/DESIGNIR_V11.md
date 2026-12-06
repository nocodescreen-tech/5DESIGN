# 5DESIGN V11 · Socle de direction artistique structurée

## Audit de V10

- `public/engine.mjs`: le générateur V5.1 concatène paramètres, descriptions du catalogue, remarques et préréglages. Une référence ou une note peut introduire une autre intention sans que le moteur l’arbitre. Les recouvrements, les tailles et les calques n’ont pas de représentation machine.
- `public/app.mjs`: les directions NVIDIA peuvent composer à nouveau la sortie textuelle. En mode V11, elles sont des suggestions distinctes et ne remplacent pas la commande validée.
- `src/vercel/nvidia.mjs`: la validation historique du Lab exigeait 12 chaînes valides dans la même réponse, rejetant les rubriques intactes à cause d’une seule rubrique invalide.

## Contrat

Le schéma JSON Draft 2020-12 canonique est [DesignIR 1.0.0](design-ir-v1.schema.json) ; `public/modules/design-ir-schema.mjs` est sa définition exécutable partagée (front et backend Vercel). Le test d’égalité empêche une dérive des deux représentations.

- Les coordonnées sont normalisées depuis le haut gauche. Multiplier x/largeur par la largeur du canevas et y/hauteur par sa hauteur pour obtenir les pixels. La taille typographique est une estimation sans métriques de police ; l’aperçu SVG n’est pas un montage photo.
- L’ordre des calques croît d’arrière en avant. Les dépendances pointent vers les calques inférieurs. Les occultations déclarent une paire avant/arrière, un masque, une zone et une couverture maximale.
- Les données explicites priment sur les estimations et le style de référence. Le choix « reproduction autorisée » réclame une confirmation explicite. Ce choix ne prétend ni restituer des pixels identiques ni identifier des calques ou polices à partir d’une image aplatie.
- Le Lab conserve les rubriques valides et effectue au plus une requête de réparation ciblée par appel. Des tentatives ultérieures sont manuelles ; les rubriques validées ne sont pas écrasées. En appliquant un rapport, les dimensions et couleurs échantillonnées sont transmises comme mesures ; la palette mesurée n’est choisie qu’en mode palette de référence.
- Avertissements et défauts bloquants ont un code et une rubrique. La critique NVIDIA est facultative, distincte de la validation déterministe, sans note arbitraire et sans modification automatique. Une validation de commande n’est pas une validation du rendu.
- À l’export : commande 5DESIGN, prompt naturel, brief, recette Photoshop, JSON ou SVG. `--engine design-ir-1.0.0` indique la version ; le format, la langue, la qualité, l’intention, le style, le support, la référence, la palette et les effets proviennent des champs homonymes canoniques. Les exportations ne nécessitent pas de service IA.

## Compatibilité et données

Les nouveaux projets utilisent DesignIR par défaut. Les projets existants sans IR restent en V10 et peuvent conserver leur ancienne commande. Sélectionner V11 dans le Studio les reconstruit depuis leurs champs ; vérifier l’aperçu avant d’enregistrer. Le champ facultatif `state.designIR` est stocké dans le même document projet JSON ; aucune migration SQL ni modification des enregistrements existants n’est nécessaire. Sur Vercel, l’enregistrement revalide DesignIR et compile la commande côté serveur.

## Vérification

```sh
npm run build
npm run check
npm test
python test/e2e_browser.py
```

Le cas Bon week-end couvre le ratio cible 9:16 face à 1382 × 1536, l’adaptation et la reproduction autorisée, la palette et ses poids, le texte exact, l’absence de CTA inventé, le calque cheveux/titre et le flou de premier plan. D’autres catégories du catalogue couvrent la généralisation. Le serveur de test navigateur simule les fournisseurs ; il ne certifie pas un appel NVIDIA réel.

## Limites et fin de recette

La validation d’une commande et la validation du rendu restent séparées. L’acceptation pour NVIDIA exige une confirmation réelle, pas seulement des doubles de test. Pour accepter la production, reproduire le parcours connecté ci-dessous.

## Conversion Lab → DesignIR

Le Lab peut demander, dans l’appel d’analyse existant, une structure facultative : rôles géométriques, cadres relatifs, ordre approximatif et occultations visibles. Les rubriques anciennes restent compatibles ; l’absence de structure n’exige pas une requête supplémentaire. Les rapports précédents restent lisibles et ne produisent pas artificiellement de géométrie.

« Appliquer à DesignIR » convertit les cadres de région en coordonnées globales, ignore les observations peu fiables ou rognées, élimine les doublons et adapte les cadres aux marges du format cible. Seules les zones textuelles déjà présentes dans le projet sont déplacées ; le texte, la langue, la palette et le format utilisateur ne sont pas remplacés. Un masque sujet/titre est accepté seulement si le recouvrement est observé et valide. Les positions ou calques incompatibles sont écartés. Les changements restent en brouillon jusqu’à l’enregistrement du projet.

Les coordonnées et occultations sont des estimations, pas une extraction Photoshop ou un masque de pixels. La recette automatisée utilise un fournisseur simulé ; vérifier une affiche complexe avec NVIDIA réel avant de généraliser.

## Recette de finalisation

1. Ouvrir le Studio avec un compte 5DESIGN existant. Choisir « Bon week-end » et fournir un format ainsi qu’un texte exact. Une note contredisant un champ explicite doit signaler le conflit sans modifier ce champ. Les consignes françaises non interprétées restent signalées et ne deviennent pas des instructions canoniques.
2. Dans le Lab, analyser l’affiche puis appliquer à DesignIR. Vérifier que les curseurs de fidélité ont un effet indépendant quand une technique a été observée. Un curseur à zéro ne reprend pas cette technique. Les textes de référence ne sont pas importés. Une modification de fidélité recalcule la proposition issue de l’analyse initiale : sauvegarder les réglages libres une fois le niveau décidé.
3. Dans l’inspecteur, tester une famille de police disponible, le crénage et un texte long. La mesure Canvas distingue la police chargée du repli générique et reste indicative pour les césures. Les profils photo/matières varient selon le type de projet ; le mode photo fournie préserve le sujet et réserve les réglages lumineux au décor.
4. Dans « Contrôler une image générée », joindre un JPEG, PNG ou WebP. La résolution et la palette sont séparées des observations visuelles NVIDIA ; aucun score global n’est attribué. Une copie réduite est transmise à NVIDIA sur cette action, et n’est pas enregistrée par 5DESIGN.
5. Enregistrer, rouvrir le projet, exporter JSON et SVG. Vérifier le résultat en mode mobile.

Le build Vercel peut exécuter un essai fournisseur avec une affiche de test sans données d’utilisateur. Les logs `5DESIGN_LIVE_SMOKE` indiquent séparément le statut de la conversion et de la critique visuelle. Un statut `skipped`, `partial` ou `fail` ne confirme jamais le fournisseur. L’essai au build ne remplace pas une recette authentifiée.

## Titres en blocs et occultations d’objets

L’extraction peut retourner la disposition réelle du titre : ses lignes, leur zone si visible, et les objets distincts (stylet, téléphone ou bande d’interface). La conversion ne prend les lignes que si elles concordent avec le texte exact du projet. DesignIR conserve le titre intact et enregistre séparément les positions UTF-16 des sauts visuels. L’inspecteur expert permet aussi de régler ces sauts sans modifier le titre, même depuis un ancien rapport. Les métriques de police, le SVG et les sorties texte suivent la disposition.

Un objet de premier plan peut passer devant un titre uniquement si un masque local le relie à celui-ci. Le moteur vérifie l’intersection, l’ordre, la ligne si connue et la couverture cumulée maximale du titre. Un cadre superposé n’est pas, à lui seul, un masque. Si un objet ou son masque n’est pas suffisamment établi, son absence est préférable à une occultation inventée. Les sources de référence et leurs coordonnées commerciales ne sont pas insérées dans la commande.

Le test de régression `test/designer-occlusion.test.mjs` exige un « DESIGNER » exact, les trois lignes DE / SIG / NER, un stylet séparé, et son masque sur la deuxième ligne, tout en conservant le format carré.

Si le fournisseur lit mal le titre ou inverse des objets, le Lab propose « Corriger les observations du Lab ». Un plan de référence JSON v1 relu est validé et appliqué au brouillon sans remplacer le rapport NVIDIA et sans renvoyer l’image. Le plan doit reconstituer les caractères exacts du titre ; les masques restent soumis au contrôle des intersections et de couverture. Les coordonnées sont annotées, pas des pixels extraits.


### Du Labo au brief

Dans **Studio · Copilote · Labo**, lancer une analyse en mode **Détaillé** ou ouvrir un rapport sauvegardé. **Envoyer au brief** reconstruit le brouillon V11, montre l’inspecteur et sélectionne **Brief professionnel** pour l’export. Le format, les textes et la palette explicite du projet ne sont pas remplacés. Les changements de champs dans le brouillon réappliquent la référence ; **Retirer la référence du brief** la désactive. Rien n’est enregistré automatiquement.

Les marques, les fragments lus dans les recadrages et le contenu de la référence ne sont pas imprimés. Dans un rapport ancien, une observation explicitement identifiée comme `controller` / `manette` n’est plus traitée comme un stylet. Le modèle distingue aussi le premier plan `game-controller`, `hand` et un panneau `ledge`. Vérifier les observations ignorées dans l’inspecteur et, si nécessaire, utiliser **Corriger les observations du Lab**. Une composition et une géométrie estimées ne permettent pas une reproduction pixel par pixel : joindre l’image source autorisée au générateur pour une adaptation visuelle rapprochée.

### Transfert original à l’identique

Après analyse, **Envoyer l’original au brief** ouvre un brief séparé dans le Studio. Le fichier est placé à x=0 / y=0, à 100 % dans un canevas à ses dimensions natives, en un seul calque. Le contrôle DesignIR interdit les retouches, les masques recréés et le recadrage dans ce mode. Le bouton **Télécharger l’original** renvoie les octets intacts ; le JSON DesignIR référence le fichier par son nom et son SHA-256, sans l’embarquer. Le rapport lié reste exportable séparément. Il ne s’agit ni d’un PSD récupéré ni d’une transcription OCR.

Par défaut le Labo libère toujours l’image temporaire après l’analyse. Pour transférer en un clic, cocher **Garder l’original le temps de l’envoyer au brief** avant l’analyse ; le fichier reste en mémoire locale et n’est pas ajouté au rapport ni envoyé au stockage des projets. Pour un ancien rapport, le bouton demande de choisir le fichier original. L’app vérifie son empreinte quand elle est disponible, ou seulement les dimensions pour un rapport ancien. Fermer le brief révoque son URL locale. **Envoyer au brief** reste le mode d’adaptation, qui garde les données du brouillon.

### Reconstruction source seule, distincte de l’adaptation

**Envoyer l’analyse au brief** fait une lecture visuelle dédiée de l’image exacte associée au rapport et place ses données dans un brief séparé. Aucun champ du projet courant, titre prédéfini, texte d’une autre affiche ni palette du modèle n’est envoyé au fournisseur ou repris dans ce brief. Le nouveau bloc canonique `sourceReconstruction` de DesignIR décrit les blocs, leurs cadres relatifs, leur ordre, les relations et les textes visibles. Les couleurs viennent d’un échantillonnage de cette image, le canevas de ses pixels décodés. Tout texte incertain doit être vérifié sur la source ; un échec complet ne produit jamais un brief de remplacement. Le fichier reste nécessaire à une régénération visuelle fidèle.

**Adapter au projet** garde le parcours d’inspiration existant. **Envoyer l’original au brief** reste la copie exacte, sans régénération.

**Envoyer l’analyse au brief** transfère directement les rubriques du rapport ouvert, sans nouvel appel IA ni fichier à joindre. Les mesures, zones, valeurs, géométries et incertitudes sont organisées en texte et exportables en JSON `5design.source-report-brief/1`. Cette opération ne réécrit ni ne vérifie les observations. Le contrôle visuel supplémentaire décrit plus haut porte le nom **Vérifier sur l’image originale**.

Dans le brief issu du rapport, **Relire et corriger le brief** permet de choisir une zone puis une rubrique. **Appliquer cette correction** met à jour le texte et le JSON du brief uniquement. **Rétablir cette rubrique** annule la modification. Les corrections restent en mémoire temporaire dans cet onglet ; l’export JSON indique les rubriques corrigées. Le rapport lié s’exporte toujours dans son état d’origine. Un avertissement indique les divergences explicites entre les recouvrements globaux et régionaux ainsi que les zones manquantes, sans jamais réécrire l’analyse.

### Vérification des petits textes et comparaison du rendu

Dans un brief d’analyse déjà ouvert, **Vérifier les textes et le rendu** accepte l’image originale et, pour la comparaison, le rendu. Le fichier source est vérifié par empreinte si le rapport en possède une, ou par dimensions dans un rapport ancien. Les recadrages réduits sont transmis à NVIDIA seulement sur action ; ni les images ni les résultats de cette vérification ne sont enregistrés.

**Vérifier les petits textes** relit la zone choisie en deux variantes (couleur et contraste différent). Seules les lignes qui concordent sont proposées à la copie ; un fragment ou un caractère litigieux n’entre pas dans le brief. Deux lectures concordantes ne sont pas une preuve d’exactitude. **Comparer le rendu à l’original et au brief** mesure le rapport largeur/hauteur sur les fichiers décodés, puis donne les manques, ajouts, déplacements, variations de texte et de couleur observés à partir d’une planche comparative et du brief relu. Si le modèle ne répond pas, les dimensions restent disponibles. Ce contrôle ne prouve pas une égalité pixel par pixel.

### Édition en direct

Le canevas de l’inspecteur est interactif : déplacer un élément à la souris ou au toucher, ou le sélectionner puis utiliser les flèches (`Maj` = pas plus grand). Les déplacements restent bornés et sont validés avant inscription dans le brouillon ; les masques liés sont recadrés ou retirés s’il n’y a plus de recouvrement. Annuler et Rétablir sont accessibles sans passer en mode expert. Les valeurs numériques valides et les couleurs mettent à jour la maquette pendant l’édition, avec une seule étape d’historique pour chaque saisie. Une modification d’un texte existant conserve la géométrie manuelle si la structure reste compatible. La maquette reste schématique.

Dans le brief d’analyse, les corrections se répercutent pendant la frappe dans le texte et le JSON dérivés, sans écrire dans le rapport. Modèles, Marques clients et Campagnes utilisent des formulaires intégrés avec aperçu immédiat, Annuler et enregistrement explicite. Aucun modèle système ni visuel d’origine n’est remplacé par une simple prévisualisation.

### Édition des rapports, projets et identités

- Le nom d’affichage d’un rapport du Labo est éditable sans changer le nom du fichier source, les mesures ou les rubriques. Un projet peut être renommé depuis sa fiche sans remplacer son brief ni sa maquette.
- Les fiches ADN sont modifiables avec aperçu et palette HEX. Pour une analyse, utilise **Préparer l’ADN depuis ce rapport** puis **Extraire** ; la fiche ne tire plus sa palette d’une autre image ouverte auparavant.
- **Ouvrir ce rapport en rétro-conception** utilise les éléments structurés de ce rapport dans le format natif. Sans éléments observés, il ne substitue pas un plan générique. Les cadres peuvent être édités, validés et exportés en JSON, SVG ou Markdown.
- Dans **Envoyer l’original au brief → Retoucher une copie en direct**, superpose texte ou rectangles et modifie leur position, couleur, dimensions ou opacité. Annuler/Rétablir et changer l’ordre n’affectent que ces nouveaux calques. L’export PNG conserve le cadrage et la résolution natifs (jusqu’à 16 Mpx et 8192 px par côté). **Télécharger l’original** restitue toujours les octets d’origine, et aucune retouche n’est envoyée au serveur. Les éléments intégrés à un JPEG ne deviennent pas séparément modifiables.

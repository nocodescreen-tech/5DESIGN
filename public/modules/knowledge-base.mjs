/**
 * 5DESIGN V10 — Knowledge Engine (LOT 06)
 * Structured, indexed graphic design encyclopedia across 9 domains + 5DEV system.
 * Supports targeted retrieval so AI prompts receive only relevant knowledge.
 */

export const KNOWLEDGE_STATUSES = [
  'Observed',
  'Inferred',
  'User validated',
  'Source verified',
  'Experimental',
  'Deprecated',
];

export const KNOWLEDGE_DOMAINS = [
  'direction-artistique',
  'composition',
  'typographie',
  'photoshop',
  'illustrator',
  'photographie',
  'couleurs',
  'emotions-perception',
  'impression-export',
  '5dev-system',
];

export const CORE_KNOWLEDGE_CARDS = [
  {
    id: 'kb-da-concept',
    domain: 'direction-artistique',
    title: 'Concept avant décoration',
    definition: 'Toute affiche professionnelle repose sur une idée visuelle centrale (métaphore, contraste ou narration) avant l’ajout d’effets.',
    useCases: ['Campagnes', 'Événements', 'Lancements produits'],
    steps: ['Identifier le message unique', 'Choisir un point focal fort', 'Subordonner les effets à l’intention'],
    parameters: '1 point focal principal, max 3 niveaux hiérarchiques',
    commonErrors: ['Empiler prismes et dorures sans concept', 'Surcharger les coins'],
    alternatives: ['Minimalisme typographique', 'Photographie narrative'],
    compatibility: ['Tous formats'],
    provenance: '5DEV Premium Flyer System V4.1',
    status: 'Source verified',
  },
  {
    id: 'kb-comp-plans',
    domain: 'composition',
    title: 'Profondeur en 3 plans & interaction texte-sujet',
    definition: 'Séparer visuellement arrière-plan, sujet principal et premier plan (avec superposition contrôlée du titre et du sujet).',
    useCases: ['Flyers événementiels', 'Affiches concert/église', 'Éditorial'],
    steps: ['Poser l’arrière-plan et sa vignette', 'Placer la typographie', 'Détourer le sujet et masquer sélectivement une lettre sans nuire à la lisibilité'],
    parameters: 'Marges de sécurité >= 6-8% du bord, grille 12 colonnes',
    commonErrors: ['Texte collé aux bords', 'Sujet flottant sans ombre de contact'],
    alternatives: ['Grille suisse modulaire', 'Symétrie monumentale'],
    compatibility: ['9:16', '4:5', '1:1', 'A4', 'A3'],
    provenance: '5DEV Premium Flyer System V4.1',
    status: 'Source verified',
  },
  {
    id: 'kb-typo-droite',
    domain: 'typographie',
    title: 'Titres droits & contraste typographique',
    definition: 'Privilégier des titres droits (sans italique automatique), un crénage optique soigné et un contraste net entre titre display et texte courant.',
    useCases: ['Titres principaux', 'Sous-titres', 'Mentions légales'],
    steps: ['Associer 1 Display (Extra-wide, Ultra-condensée ou Serif) + 1 Sans-serif lisible', 'Régler l’interlignage serré sur les grands titres (-2% à 0%)', 'Vérifier la lisibilité à 25% de zoom'],
    parameters: 'Ratio taille titre / corps >= 2.5x, contraste WCAG >= 4.5:1',
    commonErrors: ['Italique systématique', 'Plus de 3 familles de polices', 'Crénage par défaut sur capitales'],
    alternatives: ['Lettering vectoriel personnalisé'],
    compatibility: ['Numérique', 'Print'],
    provenance: '5DEV Premium Flyer System V4.1',
    status: 'Source verified',
  },
  {
    id: 'kb-ps-nondestructif',
    domain: 'photoshop',
    title: 'Retouche non destructive & intégration photomontage',
    definition: 'Travailler avec Objets Dynamiques, Masques de fusion, calques de réglage (Courbes, Balance des couleurs, Gradient Map) et harmonisation du bruit.',
    useCases: ['Photomontage multi-personnes', 'Détourage portrait', 'Color grading'],
    steps: ['Convertir les sujets en Objets Dynamiques', 'Détourer via Sélection sujet + Améliorer le contour', 'Harmoniser lumière (Rim light), ombres de contact (Produit 60%) et grain global'],
    parameters: 'Passe-haut 1.0-1.5 px en Incrustation 30-40%, grain final 3-6%',
    commonErrors: ['Gomme destructive', 'Halo blanc autour du détourage', 'Absence d’ombre de contact'],
    alternatives: ['Camera Raw smart filter'],
    compatibility: ['Photoshop CC'],
    provenance: '5DESIGN Knowledge Base',
    status: 'Source verified',
  },
  {
    id: 'kb-ai-vector',
    domain: 'illustrator',
    title: 'Construction vectorielle & préparation impression',
    definition: 'Utilisation des courbes de Bézier, Pathfinder, Shape Builder et vectorisation des logos pour une netteté infinie.',
    useCases: ['Logos', 'Icônes', 'Motifs géométriques', 'Mise en page print'],
    steps: ['Travailler sur grille stricte', 'Convertir les textes finaux en contours pour le print si demandé', 'Exporter en PDF/X-1a ou SVG propre'],
    parameters: 'Fonds perdus 3 mm, résolution images liées 300 DPI',
    commonErrors: ['Images matricielles basse résolution dans un logo', 'Oubli des fonds perdus'],
    alternatives: ['Objets dynamiques vectoriels vers Photoshop'],
    compatibility: ['Illustrator CC', 'Print'],
    provenance: '5DESIGN Knowledge Base',
    status: 'Source verified',
  },
  {
    id: 'kb-photo-sharp',
    domain: 'photographie',
    title: 'Direction photographique & cohérence de lumière',
    definition: 'Assurer la cohérence d’angle de caméra, de focale apparente, de direction lumineuse et de texture de peau naturelle.',
    useCases: ['Portraits', 'Produits', 'Scènes lifestyle'],
    steps: ['Identifier la source lumineuse principale', 'Aligner les ombres projetées et rim lights', 'Préserver le grain naturel de la peau sans lissage plastique'],
    parameters: 'Focale portrait 50-85mm équivalent, netteté yeux prioritaire',
    commonErrors: ['Lissage plastique artificiel', 'Sujets éclairés depuis des directions opposées'],
    alternatives: ['Photographie en silhouette / contre-jour'],
    compatibility: ['Studio', 'Lifestyle'],
    provenance: '5DESIGN Knowledge Base',
    status: 'Source verified',
  },
  {
    id: 'kb-color-harmony',
    domain: 'couleurs',
    title: 'Harmonie colorimétrique & accessibilité',
    definition: 'Équilibrer couleur dominante (60%), secondaire (30%) et accent (10%) avec vérification du contraste texte/fond.',
    useCases: ['Palettes de marque', 'Affiches', 'UI/UX'],
    steps: ['Définir la valeur (luminosité) avant la teinte', 'Tester en niveaux de gris pour valider le contraste', 'Exporter sRGB pour écran, CMJN selon profil imprimeur'],
    parameters: 'Règle 60/30/10, contraste texte >= 4.5:1',
    commonErrors: ['Couleurs saturées concurrentes sans hiérarchie', 'Texte illisible sur fond texturé'],
    alternatives: ['Monochrome + 1 accent vif'],
    compatibility: ['sRGB', 'CMJN'],
    provenance: '5DESIGN Knowledge Base',
    status: 'Source verified',
  },
  {
    id: 'kb-emotion-system',
    domain: 'emotions-perception',
    title: 'Emotional Visual System — Intention incarnée',
    definition: 'Traduire une émotion (joie, prestige, urgence, sérénité, spiritualité) par des choix concrets de cadrage, lumière et matière, sans clichés.',
    useCases: ['Tous visuels, y compris salutations simples'],
    steps: ['Choisir l’émotion dominante adaptée au contexte culturel', 'Associer lumière, contraste et rythme typographique', 'Éviter la dorure ou les effets gratuits'],
    parameters: '2 à 3 effets motivés maximum',
    commonErrors: ['Associer mécaniquement une couleur à une émotion sans contexte', 'Surcharge décorative'],
    alternatives: ['Contraste calme / espace négatif généreux'],
    compatibility: ['Tous supports'],
    provenance: 'EMOTIONAL_VISUAL_SYSTEM.md',
    status: 'Source verified',
  },
  {
    id: 'kb-print-export',
    domain: 'impression-export',
    title: 'Contrôle pré-export numérique & impression',
    definition: 'Vérifier résolution, profil colorimétrique, marges de sécurité, orthographe et lisibilité miniature avant livraison.',
    useCases: ['Livraison client', 'Impression A4/A3', 'Réseaux sociaux'],
    steps: ['Contrôler à 100% et à 20% (aperçu mobile)', 'Vérifier sRGB (web) ou CMJN + 300 DPI + 3 mm bleed (print)', 'Valider toutes les informations utilisateur exactes'],
    parameters: '300 DPI print, 72-150 PPI web/social, WebP/PNG/PDF',
    commonErrors: ['Export RVB non converti pour imprimeur', 'Texte coupé par les bords 9:16'],
    alternatives: ['Déclinaison adaptative par ratio'],
    compatibility: ['Print', 'Digital'],
    provenance: '5DESIGN Knowledge Base',
    status: 'Source verified',
  },
  {
    id: 'kb-5dev-identity',
    domain: '5dev-system',
    title: 'Identité & Workflow 5DEV',
    definition: 'Charte 5DEV (Orange, Blanc, Noir, typographie droite premium) appliquée uniquement aux projets 5DEV, jamais imposée aux clients externes.',
    useCases: ['Publications 5DEV', 'Templates 5DEV'],
    steps: ['Utiliser Orange/Blanc/Noir uniquement pour 5DEV', 'Ne jamais utiliser les photos personnelles du propriétaire sans demande explicite', 'Structurer les posts 5DEV : Accroche + Description + CTA + 9 hashtags dont #fyp'],
    parameters: '9 hashtags dont #fyp pour publications sociales 5DEV',
    commonErrors: ['Imposer la palette orange 5DEV à un client externe'],
    alternatives: ['Brand Studio dédié par client'],
    compatibility: ['5DEV'],
    provenance: '5DEV Premium Flyer System V4.1',
    status: 'Source verified',
  },
];

export function retrieveRelevantKnowledge(query = '', domain = 'all', customCards = [], limit = 4) {
  const all = [...CORE_KNOWLEDGE_CARDS, ...customCards].filter((c) => c.status !== 'Deprecated');
  const q = String(query || '').trim().toLowerCase();
  const tokens = q.split(/\s+/).filter((t) => t.length >= 3);

  const scored = all
    .filter((c) => domain === 'all' || c.domain === domain)
    .map((card) => {
      let score = 0;
      const hay = `${card.domain} ${card.title} ${card.definition} ${(card.useCases || []).join(' ')} ${(card.steps || []).join(' ')}`.toLowerCase();
      if (domain !== 'all' && card.domain === domain) score += 20;
      for (const tok of tokens) {
        if (hay.includes(tok)) score += 10;
        if (card.title.toLowerCase().includes(tok)) score += 8;
      }
      if (card.status === 'Source verified' || card.status === 'User validated') score += 3;
      return { card, score };
    })
    .sort((a, b) => b.score - a.score);

  return scored.slice(0, limit).map((x) => x.card);
}

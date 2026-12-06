/**
 * 5DESIGN V10 — Reverse Design Engine (LOT 05)
 * Transforms visual analysis or template metadata into a structured reconstruction recipe.
 * Never claims to reconstruct an original PSD file.
 */

export const REVERSE_MODES = {
  faithful_reproduction: 'Reproduction fidèle d’un visuel autorisé',
  content_adaptation: 'Adaptation à un nouveau contenu',
  original_reinterpretation: 'Réinterprétation originale',
};

export function buildEstimatedLayerTree(report = {}, mode = 'content_adaptation') {
  const w = report.localMetrics?.width || report.dimensions?.[0] || 1080;
  const h = report.localMetrics?.height || report.dimensions?.[1] || 1350;
  const sections = report.globalSections || report.sections || {};
  const hasPortrait = /portrait|personne|sujet|visage|artiste|orateur/i.test(
    `${sections.inventory || ''} ${sections.photography || ''} ${report.comp || ''}`
  );
  const hasEffects = /prism|flare|grain|papier|smoke|lumière|glow|bokeh|halftone/i.test(
    `${sections.effects || ''} ${report.effects || ''}`
  );

  const layers = [
    {
      order: 1,
      name: '01 — Fond & atmosphère',
      role: 'Fond principal et atmosphère de base',
      position: { x: 0, y: 0 },
      dimensions: { w, h },
      opacity: 100,
      blendMode: 'Normal',
      mask: null,
      effects: [],
      adjustments: ['Remplissage uni ou dégradé radial selon la palette dominante'],
      uncertainty: 'Estimation structurelle',
    },
    {
      order: 2,
      name: '02 — Ajustement du fond',
      role: 'Correction tonale et vignette de profondeur',
      position: { x: 0, y: 0 },
      dimensions: { w, h },
      opacity: 75,
      blendMode: 'Soft Light',
      mask: 'Dégradé radial centré sur le point focal',
      effects: [],
      adjustments: ['Courbes (léger S)', 'Teinte/Saturation ciblée'],
      uncertainty: 'Plages indicatives',
    },
    {
      order: 3,
      name: '03 — Textures & papier',
      role: 'Matière de fond (grain, papier ou trame)',
      position: { x: 0, y: 0 },
      dimensions: { w, h },
      opacity: hasEffects ? 28 : 12,
      blendMode: 'Overlay',
      mask: 'Masque progressif sur les zones claires',
      effects: ['Grain fin', 'Texture papier'],
      adjustments: ['Désaturation complète de la texture'],
      uncertainty: 'Opacité à ajuster selon le rendu final',
    },
  ];

  let nextOrder = 4;
  if (hasPortrait) {
    layers.push(
      {
        order: nextOrder++,
        name: '04 — Sujet principal',
        role: 'Sujet photographique principal détouré',
        position: { x: Math.round(w * 0.15), y: Math.round(h * 0.18) },
        dimensions: { w: Math.round(w * 0.7), h: Math.round(h * 0.65) },
        opacity: 100,
        blendMode: 'Normal',
        mask: 'Masque de fusion (Sélection sujet + Améliorer le contour)',
        effects: ['Rim light directionnelle'],
        adjustments: ['Camera Raw (clarté sélective, balance des blancs)'],
        uncertainty: 'Position et cadrage estimés',
      },
      {
        order: nextOrder++,
        name: '05 — Ombres de contact',
        role: 'Ombres de contact et ancrage au sol/fond',
        position: { x: Math.round(w * 0.2), y: Math.round(h * 0.75) },
        dimensions: { w: Math.round(w * 0.6), h: Math.round(h * 0.12) },
        opacity: 65,
        blendMode: 'Multiply',
        mask: 'Pinceau doux noir opacité 15-30%',
        effects: ['Flou gaussien 25-45 px'],
        adjustments: [],
        uncertainty: 'Intensité selon la lumière principale',
      }
    );
  }

  layers.push(
    {
      order: nextOrder++,
      name: `0${nextOrder - 1} — Typographie principale`,
      role: 'Titre principal et hiérarchie d’accroche',
      position: { x: Math.round(w * 0.08), y: Math.round(h * 0.08) },
      dimensions: { w: Math.round(w * 0.84), h: Math.round(h * 0.2) },
      opacity: 100,
      blendMode: 'Normal',
      mask: mode === 'original_reinterpretation' ? 'Interaction texte-sujet par masque sélectif' : null,
      effects: ['Contraste valeur titre/fond >= 4.5:1'],
      adjustments: ['Crénage optique', 'Interlignage serré (-2% à 0%)'],
      uncertainty: 'Famille typographique candidate uniquement',
    },
    {
      order: nextOrder++,
      name: `0${nextOrder - 1} — Typographie secondaire`,
      role: 'Sous-titre, programme, date/lieu ou mentions',
      position: { x: Math.round(w * 0.08), y: Math.round(h * 0.78) },
      dimensions: { w: Math.round(w * 0.84), h: Math.round(h * 0.14) },
      opacity: 95,
      blendMode: 'Normal',
      mask: null,
      effects: [],
      adjustments: ['Alignement sur grille', 'Lisibilité mobile vérifiée'],
      uncertainty: 'Hiérarchie estimée',
    }
  );

  if (hasEffects) {
    layers.push({
      order: nextOrder++,
      name: `0${nextOrder - 1} — Éclairage & effets optiques`,
      role: 'Lueurs localisées, prisme ou flare directionnel',
      position: { x: Math.round(w * 0.1), y: Math.round(h * 0.1) },
      dimensions: { w: Math.round(w * 0.8), h: Math.round(h * 0.8) },
      opacity: 45,
      blendMode: 'Screen',
      mask: 'Masque doux pour éviter toute surcharge sur le texte',
      effects: [sections.effects || report.effects || 'Lumière directionnelle'].slice(0, 120),
      adjustments: ['Flou gaussien progressif'],
      uncertainty: 'Intensité estimée',
    });
  }

  layers.push(
    {
      order: nextOrder++,
      name: `${String(nextOrder - 1).padStart(2, '0')} — Étalonnage colorimétrique`,
      role: 'Harmonie colorimétrique globale (Courbes / Gradient Map)',
      position: { x: 0, y: 0 },
      dimensions: { w, h },
      opacity: 22,
      blendMode: 'Soft Light',
      mask: null,
      effects: [],
      adjustments: ['Balance des couleurs', 'Correspondance du bruit (Noise matching)'],
      uncertainty: 'Réglage final non destructif',
    },
    {
      order: nextOrder++,
      name: `${String(nextOrder - 1).padStart(2, '0')} — Accentuation & export final`,
      role: 'Accentuation passe-haut subtile et profil d’export',
      position: { x: 0, y: 0 },
      dimensions: { w, h },
      opacity: 35,
      blendMode: 'Overlay',
      mask: 'Masque sur les contours nets uniquement',
      effects: ['Passe-haut 1.2 px'],
      adjustments: ['Export sRGB PNG/WebP (numérique) ou CMJN avec fonds perdus 3 mm (print)'],
      uncertainty: 'Paramètre de sortie dépendant du support',
    }
  );

  return {
    mode,
    modeLabel: REVERSE_MODES[mode] || REVERSE_MODES.content_adaptation,
    document: { width: w, height: h, marginsPercent: 7, grid: '12 colonnes / marges 7%' },
    layers,
    limitationNotice: 'Une image aplatie ne permet pas de retrouver les calques, polices exactes ou réglages originaux d’un fichier PSD. Cet arbre est une estimation structurée pour la reconstruction.',
  };
}

export function generateSchematicSvg(reverseDesign) {
  const { width: w, height: h } = reverseDesign.document;
  const colors = ['#1e293b', '#334155', '#475569', '#e65b20', '#0f172a', '#f8fafc', '#cbd5e1', '#ff7900', '#64748b'];
  const rects = reverseDesign.layers.map((layer, idx) => {
    const color = colors[idx % colors.length];
    return `<g data-layer="${layer.order}">
  <rect x="${layer.position.x}" y="${layer.position.y}" width="${layer.dimensions.w}" height="${layer.dimensions.h}" fill="none" stroke="${color}" stroke-width="4" stroke-dasharray="${idx % 2 === 0 ? 'none' : '10 6'}" opacity="${Math.max(0,Math.min(1,layer.opacity/100))}"/>
  <text x="${layer.position.x + 14}" y="${layer.position.y + 32}" fill="${color}" font-family="sans-serif" font-size="24" font-weight="bold">${layer.name.replace(/[<>&]/g, '')}</text>
</g>`;
  }).join('\n');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
  <rect width="${w}" height="${h}" fill="#f6f7f9"/>
  ${rects}
</svg>`;
}

export function exportReverseDesignMarkdown(reverseDesign, title = 'Reconstruction 5DESIGN V10') {
  const lines = [
    `# ${title}`,
    `- **Mode** : ${reverseDesign.modeLabel}`,
    `- **Document** : ${reverseDesign.document.width} × ${reverseDesign.document.height} px (${reverseDesign.document.grid})`,
    `- **Limite** : ${reverseDesign.limitationNotice}`,
    '',
    '## Arbre de calques estimés',
    ...reverseDesign.layers.map((l) =>
      `### ${l.name}\n- **Rôle** : ${l.role}\n- **Position / Taille** : (${l.position.x}, ${l.position.y}) — ${l.dimensions.w}×${l.dimensions.h} px\n- **Fusion / Opacité** : ${l.blendMode} (${l.opacity}%)\n- **Masque** : ${l.mask || 'Aucun'}\n- **Réglages** : ${l.adjustments.join(', ') || 'Aucun'}\n- **Incertitude** : ${l.uncertainty}`
    ),
  ];
  return lines.join('\n');
}

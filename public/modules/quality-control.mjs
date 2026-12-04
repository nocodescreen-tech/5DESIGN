/**
 * 5DESIGN V10 — Creative Quality Control (LOT 09)
 * Strictly distinguishes brief/command evaluation from real pixel image evaluation.
 */

export const PRE_EXPORT_CHECKLIST = [
  { id: 'exact_info', label: 'Informations utilisateur exactes (dates, noms, textes)', required: true },
  { id: 'mobile_legibility', label: 'Lisibilité vérifiée à petite taille (aperçu mobile 20%)', required: true },
  { id: 'spelling', label: 'Orthographe et ponctuation contrôlées', required: true },
  { id: 'margins', label: 'Marges de sécurité respectées (>= 6%)', required: true },
  { id: 'alignment', label: 'Alignements et grille cohérents', required: true },
  { id: 'cutout', label: 'Détourage propre sans halo', required: false },
  { id: 'sharpness', label: 'Netteté du sujet et des textes', required: true },
  { id: 'shadows', label: 'Cohérence des ombres de contact et direction lumineuse', required: false },
  { id: 'colors', label: 'Contraste et harmonie colorimétrique vérifiés', required: true },
  { id: 'format_export', label: 'Format, résolution (sRGB / CMJN 300 DPI) et export conformes', required: true },
];

export function evaluateBriefLocally({ originalBrief = '', commandText = '', kind = 'auto', brandProfile = null }) {
  const issues = [];
  let heuristicScore = 100;

  if (!commandText || commandText.trim().length < 40) {
    issues.push({ priority: 'high', area: 'complétude', message: 'La commande générée est trop courte pour guider une direction artistique.' });
    heuristicScore -= 30;
  }

  if (kind === 'greeting' && /https?:\/\/|www\.|réservez|achetez|\b\d+\s*(?:€|\$|FC|USD)/i.test(commandText)) {
    issues.push({ priority: 'high', area: 'fidélité', message: 'Une salutation ne doit pas contenir de lien, prix ou appel commercial inventé.' });
    heuristicScore -= 25;
  }

  if (!/émotion|joie|prestige|sérénité|énergie|spiritualité|luxe|confiance|urgence|élégance/i.test(commandText)) {
    issues.push({ priority: 'medium', area: 'émotion', message: 'Aucune intention émotionnelle explicite détectée dans la commande.' });
    heuristicScore -= 15;
  }

  if (brandProfile?.primaryPalette?.length && !brandProfile.primaryPalette.some((hex) => commandText.toUpperCase().includes(hex.toUpperCase()))) {
    issues.push({ priority: 'medium', area: 'marque', message: `La palette de marque (${brandProfile.name}) n’apparaît pas dans la commande.` });
    heuristicScore -= 10;
  }

  if (originalBrief && originalBrief.length > 10 && !commandText.toLowerCase().includes(originalBrief.slice(0, 12).toLowerCase()) && issues.length === 0) {
    // Soft check only
  }

  return {
    evaluationType: 'brief_heuristic',
    disclaimer: 'Score heuristique évaluant la structure du brief/commande, pas un visuel final.',
    score: Math.max(0, Math.min(100, heuristicScore)),
    issues,
    checklist: PRE_EXPORT_CHECKLIST,
  };
}

export function compareMetricsBeforeAfter(beforeMetrics, afterMetrics) {
  if (!beforeMetrics || !afterMetrics) return null;
  return {
    evaluationType: 'measured_pixel_comparison',
    luminanceDelta: Number((afterMetrics.meanLuminance - beforeMetrics.meanLuminance).toFixed(1)),
    contrastDelta: Number((afterMetrics.contrastIndex - beforeMetrics.contrastIndex).toFixed(1)),
    saturationDelta: Number((afterMetrics.meanSaturation - beforeMetrics.meanSaturation).toFixed(1)),
    edgeDensityDelta: Number((afterMetrics.edgeDensityIndex - beforeMetrics.edgeDensityIndex).toFixed(1)),
  };
}

/**
 * 5DESIGN V10 — Visual DNA Engine (LOT 05)
 * Structured, reusable visual identity cards separated from full forensic reports.
 */

export function extractVisualDna(source, sourceKind = 'template') {
  const isReport = sourceKind === 'report';
  const palette = isReport
    ? (source.localMetrics?.dominantPalette || []).map((p) => p.hex)
    : (source.paletteHex || source.palette || []);

  return {
    id: `dna_${source.id || Date.now().toString(36)}`,
    sourceId: source.id || null,
    sourceKind,
    styleIdentity: source.style || source.globalSections?.style || 'editorial',
    category: source.cmd || source.category || 'custom',
    subCategory: source.family || source.subCategory || 'general',
    colorSignature: {
      palette,
      meanLuminance: source.localMetrics?.meanLuminance ?? null,
      contrastIndex: source.localMetrics?.contrastIndex ?? null,
    },
    composition: source.comp || source.globalSections?.composition || 'Composition structurée par plans',
    density: source.localMetrics?.edgeDensityIndex != null
      ? (source.localMetrics.edgeDensityIndex > 25 ? 'dense' : source.localMetrics.edgeDensityIndex > 12 ? 'balanced' : 'minimal')
      : 'balanced',
    hierarchy: source.globalSections?.hierarchy || 'Titre dominant -> Sujet -> Informations secondaires',
    typography: source.font || source.globalSections?.typography || 'Typographie droite contrastée',
    photography: source.photographicDirection || source.globalSections?.photography || 'Photographie nette intégrée',
    lighting: source.globalSections?.lighting || 'Lumière directionnelle cohérente',
    materials: source.globalSections?.materials || 'Papier / grain léger',
    effects: source.effectsList || (typeof source.effects === 'string' ? source.effects.split(/[,;]+/).map((s) => s.trim()).filter(Boolean) : []),
    emotion: source.emotion || 'prestige',
    photoshopTechniques: source.photoshopTechniques || source.tip || '',
    reusablePrinciples: [
      source.tip || 'Respecter la hiérarchie et les marges de sécurité',
      'Distinguer premier plan, sujet et arrière-plan',
    ].filter(Boolean),
    provenance: source.provenance || (isReport ? 'Analyse Visual Intelligence Lab' : 'Template Vault'),
    version: '10.0',
    validationStatus: isReport ? 'inferred_from_report' : 'source_verified_metadata',
    uncertainties: ['Polices exactes et réglages PSD internes non observables depuis une image aplatie'],
    createdAt: new Date().toISOString(),
  };
}

export function searchVisualDna(dnaList, criteria = {}) {
  const q = String(criteria.query || '').trim().toLowerCase();
  const emotion = criteria.emotion && criteria.emotion !== 'all' ? criteria.emotion.toLowerCase() : null;
  const style = criteria.style && criteria.style !== 'all' ? criteria.style.toLowerCase() : null;
  const category = criteria.category && criteria.category !== 'all' ? criteria.category.toLowerCase() : null;

  return dnaList.filter((d) => {
    if (emotion && String(d.emotion).toLowerCase() !== emotion) return false;
    if (style && !String(d.styleIdentity).toLowerCase().includes(style)) return false;
    if (category && String(d.category).toLowerCase() !== category) return false;
    if (q) {
      const hay = [d.styleIdentity, d.category, d.composition, d.typography, d.emotion, ...(d.effects || [])].join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export function mixVisualDna({ compositionSource, paletteSource, typographySource, emotionSource, effectsSource }) {
  const sources = [compositionSource, paletteSource, typographySource, emotionSource, effectsSource].filter(Boolean);
  if (sources.length < 2) throw Error('MIX_REQUIRES_AT_LEAST_TWO_SOURCES');

  return {
    id: `dna_mix_${Date.now().toString(36)}`,
    sourceKind: 'hybrid_mix',
    influences: {
      compositionFrom: compositionSource?.id || null,
      paletteFrom: paletteSource?.id || null,
      typographyFrom: typographySource?.id || null,
      emotionFrom: emotionSource?.id || null,
      effectsFrom: effectsSource?.id || null,
    },
    composition: compositionSource?.composition || sources[0].composition,
    colorSignature: paletteSource?.colorSignature || sources[0].colorSignature,
    typography: typographySource?.typography || sources[0].typography,
    emotion: emotionSource?.emotion || sources[0].emotion,
    effects: effectsSource?.effects || sources[0].effects || [],
    synthesisBrief: [
      `Composition inspirée de ${compositionSource?.sourceId || 'source A'} (${compositionSource?.composition || ''})`,
      `Palette issue de ${paletteSource?.sourceId || 'source B'} (${(paletteSource?.colorSignature?.palette || []).join(', ')})`,
      `Typographie inspirée de ${typographySource?.sourceId || 'source C'} (${typographySource?.typography || ''})`,
      `Émotion cible : ${emotionSource?.emotion || sources[0].emotion}`,
    ].join(' | '),
    validationStatus: 'experimental_mix',
    createdAt: new Date().toISOString(),
  };
}

/**
 * 5DESIGN V10 — Template Vault Domain Module
 * Pure ESM (browser + Node.js compatible)
 */

export const GRAPHIC_FAMILIES = [
  'church', 'sermon', 'nightclub', 'concert', 'graduation', 'birthday',
  'wedding', 'business', 'corporate', 'restaurant', 'food', 'product',
  'beauty', 'fashion', 'sport', 'gaming', 'education', 'formation',
  'awards-and-gala', 'event', 'registration', 'tickets', 'countdown',
  'discount', 'branding', 'technology', 'streetwear', 'editorial',
  'weekend', 'greeting', 'new-year', 'campaign', 'custom',
];

export function hexToRgb(hex) {
  const m = String(hex || '').trim().match(/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
  if (!m) return null;
  return {
    r: parseInt(m[1], 16),
    g: parseInt(m[2], 16),
    b: parseInt(m[3], 16),
  };
}

export function colorDistance(hexA, hexB) {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  if (!a || !b) return 999;
  return Math.sqrt((a.r - b.r) ** 2 + (a.g - b.g) ** 2 + (a.b - b.b) ** 2);
}

const CMD_TO_FAMILY = {
  churcheventflyer: 'church',
  sermonflyer: 'sermon',
  nightclubflyer: 'nightclub',
  concertflyer: 'concert',
  graduationflyer: 'graduation',
  happybirthdayeventflyer: 'birthday',
  weddingflyer: 'wedding',
  businessflyer: 'business',
  corporateflyer: 'corporate',
  restaurantflyer: 'restaurant',
  foodflyer: 'food',
  productflyer: 'product',
  beautyflyer: 'beauty',
  fashionflyer: 'fashion',
  sportflyer: 'sport',
  gamingflyer: 'gaming',
  educationflyer: 'education',
  formationflyer: 'formation',
  awardsgalaflyer: 'awards-and-gala',
  eventflyer: 'event',
  registrationflyer: 'registration',
  ticketsflyer: 'tickets',
  countdownflyer: 'countdown',
  discountflyer: 'discount',
  brandingflyer: 'branding',
  technologyflyer: 'technology',
  streetwearflyer: 'streetwear',
  editorialflyer: 'editorial',
  weekendflyer: 'weekend',
  greetingflyer: 'greeting',
  newyearflyer: 'new-year',
  campaignflyer: 'campaign',
};

const CMD_EMOTION = {
  churcheventflyer: 'spiritualite',
  nightclubflyer: 'energie',
  concertflyer: 'energie',
  happybirthdayeventflyer: 'joie',
  discountflyer: 'urgence',
  editorialflyer: 'elegance',
  weekendflyer: 'serenite',
  newyearflyer: 'esperance',
  beautyflyer: 'luxe',
  productflyer: 'desir',
  corporateflyer: 'confiance',
  businessflyer: 'confiance',
};

export function enrichTemplate(ref, customOverride = null) {
  const merged = customOverride ? { ...ref, ...customOverride } : { ...ref };
  const paletteHex = Array.isArray(merged.palette) ? merged.palette : [];
  const paletteRgb = paletteHex.map((hex) => ({ hex, rgb: hexToRgb(hex) })).filter((x) => x.rgb);
  const effectsList = typeof merged.effects === 'string'
    ? merged.effects.split(/[,;]+/).map((s) => s.trim()).filter(Boolean)
    : Array.isArray(merged.effectsList) ? merged.effectsList : [];
  const hasPersistedDataImage = typeof merged.image === 'string' && merged.image.startsWith('data:image/');
  const family = merged.family || CMD_TO_FAMILY[merged.cmd] || 'custom';

  return {
    ...merged,
    family,
    subCategory: merged.type || merged.style || 'general',
    paletteHex,
    paletteRgb,
    effectsList,
    emotion: merged.emotion || CMD_EMOTION[merged.cmd] || 'prestige',
    photographicDirection: merged.photoDirection || (merged.comp?.toLowerCase().includes('portrait') ? 'Portrait studio / éditorial' : 'Composition graphique & sujet'),
    photoshopTechniques: merged.photoshopTechniques || merged.tip || '',
    provenance: merged.provenance || (customOverride ? 'Import utilisateur permanent' : '5DEV Premium Flyer System V4.1'),
    version: merged.version || '4.1',
    validationStatus: hasPersistedDataImage ? 'verified_with_image' : 'metadata_only_image_pending',
    hasImage: hasPersistedDataImage,
  };
}

export function searchTemplates(templates, filters = {}) {
  const q = String(filters.query || '').trim().toLowerCase();
  const category = filters.category && filters.category !== 'all' ? filters.category : null;
  const family = filters.family && filters.family !== 'all' ? filters.family : null;
  const style = filters.style && filters.style !== 'all' ? filters.style.toLowerCase() : null;
  const emotion = filters.emotion && filters.emotion !== 'all' ? filters.emotion.toLowerCase() : null;
  const effect = filters.effect ? filters.effect.trim().toLowerCase() : null;
  const composition = filters.composition ? filters.composition.trim().toLowerCase() : null;
  const paletteHex = filters.paletteHex && hexToRgb(filters.paletteHex) ? filters.paletteHex : null;
  const favoritesSet = filters.favoritesOnly && filters.favorites ? filters.favorites : null;

  let results = templates.filter((t) => {
    if (favoritesSet && !favoritesSet.has(t.id)) return false;
    if (category && t.cmd !== category) return false;
    if (family && t.family !== family) return false;
    if (style && String(t.style || '').toLowerCase() !== style) return false;
    if (emotion && String(t.emotion || '').toLowerCase() !== emotion) return false;
    if (effect && !String(t.effects || '').toLowerCase().includes(effect)) return false;
    if (composition && !String(t.comp || '').toLowerCase().includes(composition)) return false;
    if (q) {
      const haystack = [t.id, t.name, t.cmd, t.family, t.style, t.type, t.comp, t.font, t.effects, t.tip, t.emotion].join(' ').toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    if (paletteHex) {
      const minDist = Math.min(...(t.paletteHex || []).map((c) => colorDistance(c, paletteHex)), 999);
      if (minDist > 110) return false;
    }
    return true;
  });

  if (paletteHex) {
    results = [...results].sort((a, b) => {
      const da = Math.min(...(a.paletteHex || []).map((c) => colorDistance(c, paletteHex)), 999);
      const db = Math.min(...(b.paletteHex || []).map((c) => colorDistance(c, paletteHex)), 999);
      return da - db;
    });
  }
  return results;
}

export function findSimilarTemplates(target, templates, limit = 5) {
  if (!target) return [];
  return templates
    .filter((t) => t.id !== target.id)
    .map((t) => {
      let score = 0;
      if (t.cmd === target.cmd) score += 35;
      if (t.family === target.family) score += 20;
      if (t.style === target.style) score += 20;
      if (t.emotion === target.emotion) score += 10;
      const sharedEffects = (t.effectsList || []).filter((e) => (target.effectsList || []).includes(e)).length;
      score += Math.min(15, sharedEffects * 5);
      return { template: t, similarity: Math.min(100, score) };
    })
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, limit);
}

export function compareTemplates(a, b) {
  if (!a || !b) return null;
  const sharedEffects = (a.effectsList || []).filter((e) => (b.effectsList || []).includes(e));
  return {
    ids: [a.id, b.id],
    sameCategory: a.cmd === b.cmd,
    sameStyle: a.style === b.style,
    sameEmotion: a.emotion === b.emotion,
    sharedEffects,
    dimensions: [a.dimensions || null, b.dimensions || null],
    palettes: [a.paletteHex || [], b.paletteHex || []],
  };
}

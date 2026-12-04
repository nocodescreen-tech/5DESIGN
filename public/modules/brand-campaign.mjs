/**
 * 5DESIGN V10 — Brand Studio & Campaign Studio (LOT 11)
 */

export const FIVE_DEV_BRAND_PRESET = {
  id: 'brand_5dev',
  name: '5DEV',
  primaryPalette: ['#FF7900', '#FFFFFF', '#161A21'],
  secondaryPalette: ['#F6F7F9', '#69717E'],
  typography: 'Display géométrique droite + Sans-serif moderne (Inter / Space Grotesk)',
  photographicRules: 'Sujets nets (sharp), éclairage studio contrasté. Ne jamais utiliser de photos personnelles du propriétaire sans demande explicite.',
  artDirection: 'Finition premium maîtrisée, espace négatif, jamais de surcharge.',
  editorialTone: 'Professionnel, direct, orienté valeur',
  isInternal5Dev: true,
};

export const CAMPAIGN_DELIVERABLE_TYPES = [
  'main-flyer', 'teaser', 'announcement', 'guest-reveal',
  'registration', 'ticket', 'countdown', 'today-flyer',
  'reminder', 'thank-you', 'social-post', 'banner',
];

export const FORMAT_SPECS = {
  '9:16': { width: 1080, height: 1920, marginPercent: 8, layoutHint: 'Vertical Story/Reels : titre en tiers supérieur, zone basse dégagée (15%) pour UI.' },
  '4:5': { width: 1080, height: 1350, marginPercent: 7, layoutHint: 'Portrait Feed : point focal central, hiérarchie compacte.' },
  '1:1': { width: 1080, height: 1080, marginPercent: 7, layoutHint: 'Carré équilibré : symétrie ou diagonale nette.' },
  '16:9': { width: 1920, height: 1080, marginPercent: 7, layoutHint: 'Paysage : grille 2 colonnes (sujet à gauche/droite, texte opposé).' },
  '3:4': { width: 1200, height: 1600, marginPercent: 7, layoutHint: 'Affiche éditoriale classique.' },
  'A4': { width: 2480, height: 3508, marginPercent: 6, layoutHint: 'Print A4 300 DPI + fonds perdus 3 mm, profil CMJN.' },
  'A3': { width: 3508, height: 4961, marginPercent: 6, layoutHint: 'Print A3 300 DPI + fonds perdus 3 mm, profil CMJN.' },
};

export function checkBrandConsistency(brand, projectBrief = {}) {
  if (!brand) return { ok: true, warnings: [] };
  const warnings = [];
  if (brand.id !== 'brand_5dev' && Array.isArray(projectBrief.palette)) {
    const uses5DevOrange = projectBrief.palette.some((c) => c.toUpperCase() === '#FF7900' || c.toUpperCase() === '#E65B20');
    if (uses5DevOrange && !brand.primaryPalette?.some((c) => ['#FF7900', '#E65B20'].includes(c.toUpperCase()))) {
      warnings.push(`Attention : la palette orange 5DEV ne doit pas être imposée au client « ${brand.name} ».`);
    }
  }
  return { ok: warnings.length === 0, warnings };
}

export function adaptCampaignDeliverable(campaign, deliverableType, format = '4:5') {
  const spec = FORMAT_SPECS[format] || FORMAT_SPECS['4:5'];
  return {
    id: `${campaign.id || 'camp'}_${deliverableType}_${format.replace(':', 'x')}`,
    campaignId: campaign.id || null,
    deliverableType,
    format,
    dimensions: { width: spec.width, height: spec.height },
    marginsPercent: spec.marginPercent,
    layoutAdaptation: spec.layoutHint,
    sharedIdentity: {
      palette: campaign.palette || [],
      typography: campaign.typography || 'Typographie droite cohérente',
      emotion: campaign.emotion || 'prestige',
      brandId: campaign.brandId || null,
    },
    socialCopy5Dev: campaign.brandId === 'brand_5dev' ? {
      hook: campaign.title || 'Nouvelle création 5DEV',
      description: campaign.description || 'Direction artistique et finition professionnelle.',
      cta: campaign.cta || 'Découvrez le projet.',
      hashtags: ['#5DEV', '#5DESIGN', '#GraphicDesign', '#DirectionArtistique', '#FlyerDesign', '#Photoshop', '#Branding', '#DesignStudio', '#fyp'],
    } : null,
    autoPublishAllowed: false, // Never auto-publish without explicit authorization
  };
}

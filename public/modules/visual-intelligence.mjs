/**
 * 5DESIGN V10 — Visual Intelligence Engine (LOT 04)
 * Combines objective local pixel measurements with adaptive multi-scale AI region analysis.
 */

export const ANALYSIS_MODES = {
  fast: { label: 'Rapide', maxRegions: 1, overlap: 0, description: 'Mesures locales + vue globale' },
  detailed: { label: 'Détaillé', maxRegions: 5, overlap: 0.12, description: 'Mesures locales + globale + 4 quadrants' },
  expert: { label: 'Expert', maxRegions: 9, overlap: 0.15, description: 'Globale + quadrants + zones de haute densité' },
  targeted: { label: 'Approfondissement ciblé', maxRegions: 2, overlap: 0.1, description: 'Zone spécifique sélectionnée' },
};

export const VISUAL_EFFECTS_TAXONOMY = [
  'lens-flare', 'light-leaks', 'prism', 'refraction', 'chromatic-aberration',
  'film-grain', 'paper-texture', 'torn-paper', 'halftone', 'dust', 'smoke',
  'fog', 'mist', 'bloom', 'glow', 'radial-rays', 'volumetric-light', 'bokeh',
  'motion-blur', 'gaussian-blur', 'glass-effects', 'metallic-effects', 'gold-foil',
  'silver-foil', 'holographic-effects', 'distortion', 'displacement', 'emboss',
  'bevel', 'extrusion', 'double-exposure', 'collage', 'glitch', 'gradient-mesh',
  'liquid-splash', 'water-droplets', 'shadows', 'reflections', 'noise',
  'ambient-occlusion', 'typography-masking', 'foreground-blur',
];

export const EMOTION_TAXONOMY = [
  'joie', 'prestige', 'energie', 'serenite', 'curiosite', 'desir',
  'mystere', 'esperance', 'confiance', 'nostalgie', 'tension', 'urgence',
  'elegance', 'spiritualite', 'modernite', 'luxe', 'authenticite', 'dynamisme',
];

function toHex(r, g, b) {
  return '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('').toUpperCase();
}

/**
 * Step A: Objective local measurements from RGBA pixel buffer.
 * Distinguishes strictly between measured values and AI estimates.
 */
export function measureImagePixels(rgba, width, height, fileSize = 0, format = 'unknown') {
  if (!rgba || !width || !height || rgba.length < width * height * 4) {
    throw Error('INVALID_PIXEL_BUFFER');
  }

  const totalPixels = width * height;
  const stride = Math.max(1, Math.floor(totalPixels / 20000)); // Sample up to ~20k pixels for fast local metrics
  let sumLum = 0;
  let sumLumSq = 0;
  let sumSat = 0;
  let highlights = 0;
  let shadows = 0;
  let hasAlpha = false;
  let samples = 0;
  const buckets = new Map();

  for (let i = 0; i < totalPixels; i += stride) {
    const idx = i * 4;
    const r = rgba[idx], g = rgba[idx + 1], b = rgba[idx + 2], a = rgba[idx + 3];
    if (a < 250) hasAlpha = true;
    const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    sumLum += lum;
    sumLumSq += lum * lum;
    if (lum > 240) highlights++;
    if (lum < 15) shadows++;

    const maxC = Math.max(r, g, b), minC = Math.min(r, g, b);
    const sat = maxC === 0 ? 0 : (maxC - minC) / maxC;
    sumSat += sat;

    // 24-level quantized color bucket
    const qr = Math.round(r / 32) * 32;
    const qg = Math.round(g / 32) * 32;
    const qb = Math.round(b / 32) * 32;
    const key = `${qr},${qg},${qb}`;
    const entry = buckets.get(key) || { count: 0, r: 0, g: 0, b: 0 };
    entry.count++;
    entry.r += r;
    entry.g += g;
    entry.b += b;
    buckets.set(key, entry);
    samples++;
  }

  // Approximate edge sharpness / visual density via horizontal gradient on sampled rows
  let edgeEnergy = 0;
  let edgeSamples = 0;
  const rowStep = Math.max(1, Math.floor(height / 64));
  const colStep = Math.max(1, Math.floor(width / 64));
  for (let y = 0; y < height; y += rowStep) {
    for (let x = colStep; x < width; x += colStep) {
      const i1 = (y * width + x) * 4;
      const i0 = (y * width + (x - colStep)) * 4;
      const l1 = 0.2126 * rgba[i1] + 0.7152 * rgba[i1 + 1] + 0.0722 * rgba[i1 + 2];
      const l0 = 0.2126 * rgba[i0] + 0.7152 * rgba[i0 + 1] + 0.0722 * rgba[i0 + 2];
      edgeEnergy += Math.abs(l1 - l0);
      edgeSamples++;
    }
  }

  const meanLum = sumLum / samples;
  const variance = Math.max(0, sumLumSq / samples - meanLum * meanLum);
  const contrastStd = Math.sqrt(variance);

  const dominantPalette = [...buckets.values()]
    .sort((a, b) => b.count - a.count)
    .slice(0, 6)
    .map((b) => ({
      hex: toHex(b.r / b.count, b.g / b.count, b.b / b.count),
      frequencyPercent: Number(((b.count / samples) * 100).toFixed(1)),
    }));

  const gcd = (a, b) => (b === 0 ? a : gcd(b, a % b));
  const d = gcd(width, height);

  return {
    provenance: 'measured_local',
    width,
    height,
    aspectRatio: `${width / d}:${height / d}`,
    orientation: width > height ? 'landscape' : width < height ? 'portrait' : 'square',
    format,
    fileSize,
    hasAlpha,
    meanLuminance: Number(meanLum.toFixed(1)),
    contrastIndex: Number(contrastStd.toFixed(1)),
    meanSaturation: Number(((sumSat / samples) * 100).toFixed(1)),
    highlightRatioPercent: Number(((highlights / samples) * 100).toFixed(1)),
    shadowRatioPercent: Number(((shadows / samples) * 100).toFixed(1)),
    edgeDensityIndex: Number((edgeSamples ? edgeEnergy / edgeSamples : 0).toFixed(1)),
    dominantPalette,
  };
}

/**
 * Step C: Adaptive region planner based on mode & visual complexity.
 */
export function planAdaptiveRegions(width, height, mode = 'detailed', edgeDensity = 20) {
  const cfg = ANALYSIS_MODES[mode] || ANALYSIS_MODES.detailed;
  const regions = [
    { id: 'global', label: 'Vue globale', x: 0, y: 0, w: width, h: height, normX: 0, normY: 0, normW: 1, normH: 1 },
  ];
  if (cfg.maxRegions <= 1) return regions;

  const ov = cfg.overlap;
  const halfW = Math.round(width * (0.5 + ov));
  const halfH = Math.round(height * (0.5 + ov));
  const rightX = Math.max(0, width - halfW);
  const bottomY = Math.max(0, height - halfH);

  regions.push(
    { id: 'top-left', label: 'Quadrant Haut-Gauche', x: 0, y: 0, w: halfW, h: halfH, normX: 0, normY: 0, normW: halfW / width, normH: halfH / height },
    { id: 'top-right', label: 'Quadrant Haut-Droite', x: rightX, y: 0, w: halfW, h: halfH, normX: rightX / width, normY: 0, normW: halfW / width, normH: halfH / height },
    { id: 'bottom-left', label: 'Quadrant Bas-Gauche', x: 0, y: bottomY, w: halfW, h: halfH, normX: 0, normY: bottomY / height, normW: halfW / width, normH: halfH / height },
    { id: 'bottom-right', label: 'Quadrant Bas-Droite', x: rightX, y: bottomY, w: halfW, h: halfH, normX: rightX / width, normY: bottomY / height, normW: halfW / width, normH: halfH / height },
  );

  // In expert mode on dense/complex posters, add center focal & footer/header detail strips
  if (mode === 'expert' && edgeDensity >= 12) {
    const cw = Math.round(width * 0.5);
    const ch = Math.round(height * 0.5);
    regions.push(
      { id: 'center-focal', label: 'Point focal central', x: Math.round(width * 0.25), y: Math.round(height * 0.25), w: cw, h: ch, normX: 0.25, normY: 0.25, normW: 0.5, normH: 0.5 },
      { id: 'header-band', label: 'Bandeau supérieur (titres)', x: 0, y: 0, w: width, h: Math.round(height * 0.28), normX: 0, normY: 0, normW: 1, normH: 0.28 },
      { id: 'footer-band', label: 'Bandeau inférieur (infos)', x: 0, y: Math.round(height * 0.72), w: width, h: Math.round(height * 0.28), normX: 0, normY: 0.72, normW: 1, normH: 0.28 },
    );
  }
  return regions.slice(0, cfg.maxRegions);
}

/**
 * Step I: Coverage & honesty audit — never claims exhaustive if any zone failed.
 */
export function buildCoverageReport(plannedRegions, completedResults, failedRegions = []) {
  const plannedIds = new Set(plannedRegions.map((r) => r.id));
  const resolved = new Map(completedResults.filter((r) => plannedIds.has(r.zone)).map((r) => [r.zone, r]));
  const completedIds = new Set([...resolved].filter(([, r]) => !r.missingSections?.length).map(([id]) => id));
  const partialZones = [...resolved].filter(([, r]) => r.missingSections?.length)
    .map(([zone, r]) => ({ zone, missingSections: r.missingSections }));
  const failedZones = failedRegions.filter((r) => plannedIds.has(r.zone) && !completedIds.has(r.zone));
  const failedIds = new Set(failedZones.map((r) => r.zone));
  const missingIds = [...plannedIds].filter((id) => !completedIds.has(id));
  const coveragePercent = plannedIds.size
    ? Math.round((completedIds.size / plannedIds.size) * 100)
    : 0;
  const isExhaustive = missingIds.length === 0;

  return {
    totalPlanned: plannedIds.size,
    completedCount: completedIds.size,
    failedCount: failedIds.size,
    missingZones: missingIds,
    failedZones,
    partialZones,
    coveragePercent,
    isExhaustive,
    disclaimer: !isExhaustive
      ? 'Analyse partielle : certaines régions ou rubriques restent à inspecter. Les observations valides sont conservées.'
      : 'Toutes les régions planifiées ont été inspectées. Les identifications de polices, calques et réglages restent des estimations.',
  };
}

/** Resume at rubric level; never overwrite usable observations from an earlier run. */
export function mergeLabRegion(previous, result, bounds) {
  const sections = { ...result.sections, ...previous?.sections };
  const missingSections = [...new Set([...(previous?.missingSections || []), ...(result.missingSections || [])])]
    .filter((key) => !Object.hasOwn(sections, key));
  const observations = new Map((result.observations || []).map((x) => [x.section, x]));
  for (const item of previous?.observations || []) observations.set(item.section, item);
  // Cap diagnostic history across repeated deliberate resumes.
  const diagnostics = [...(previous?.diagnostics || []), ...(result.diagnostics || [])].slice(-40);
  const structure=previous?.structure??result.structure;
  return { ...result, bounds, sections, missingSections, observations: [...observations.values()], diagnostics, ...(structure?{structure}:{}) };
}

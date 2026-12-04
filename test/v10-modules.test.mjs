import test from 'node:test';
import assert from 'node:assert/strict';
import { validateTempImageFile, createTempLabSession, releaseTempLabResources } from '../public/modules/image-lab.mjs';
import { measureImagePixels, planAdaptiveRegions, buildCoverageReport } from '../public/modules/visual-intelligence.mjs';
import { buildEstimatedLayerTree, generateSchematicSvg, exportReverseDesignMarkdown } from '../public/modules/reverse-design.mjs';
import { extractVisualDna, searchVisualDna, mixVisualDna } from '../public/modules/visual-dna.mjs';
import { retrieveRelevantKnowledge, CORE_KNOWLEDGE_CARDS } from '../public/modules/knowledge-base.mjs';
import { createMemoryState, needsCompression, applyCompressionResult, restoreMemoryPoint } from '../public/modules/memory-engine.mjs';
import { planOrchestration, LOGICAL_AGENTS } from '../src/services/orchestrator.mjs';
import { evaluateBriefLocally, PRE_EXPORT_CHECKLIST } from '../public/modules/quality-control.mjs';
import { FIVE_DEV_BRAND_PRESET, checkBrandConsistency, adaptCampaignDeliverable } from '../public/modules/brand-campaign.mjs';

test('LOT 03: Temporary Image Lab validates magic bytes and releases ObjectURL', () => {
  const pngHeader = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
  assert.equal(validateTempImageFile({ size: 1024, type: 'image/png' }, pngHeader).ok, true);
  assert.equal(validateTempImageFile({ size: 1024, type: 'image/jpeg' }, pngHeader).ok, false);

  let revoked = null;
  let session = createTempLabSession();
  session.objectUrl = 'blob:https://5design.vercel.app/123';
  session.reportSaved = true;
  session = releaseTempLabResources(session, (u) => { revoked = u; });
  assert.equal(revoked, 'blob:https://5design.vercel.app/123');
  assert.equal(session.objectUrl, null);
  assert.equal(session.status, 'saved_and_released');
});

test('LOT 04: Visual Intelligence measures pixels locally and plans adaptive regions', () => {
  const w = 100, h = 150;
  const rgba = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    rgba[i * 4] = 255;
    rgba[i * 4 + 1] = 121;
    rgba[i * 4 + 2] = 0;
    rgba[i * 4 + 3] = 255;
  }
  const metrics = measureImagePixels(rgba, w, h, 4096, 'image/png');
  assert.equal(metrics.provenance, 'measured_local');
  assert.equal(metrics.width, 100);
  assert.equal(metrics.height, 150);
  assert.equal(metrics.orientation, 'portrait');
  assert.equal(metrics.dominantPalette[0].hex, '#FF7900');

  const expertRegions = planAdaptiveRegions(1080, 1350, 'expert', 25);
  assert.ok(expertRegions.length >= 7);
  const partialCoverage = buildCoverageReport(expertRegions, [{ zone: 'global' }], [{ zone: 'top-left', error: 'timeout' }]);
  assert.equal(partialCoverage.isExhaustive, false);
  assert.ok(partialCoverage.missingZones.includes('top-left'));
});

test('LOT 05: Reverse Design layer tree, SVG schematic & Visual DNA mix', () => {
  const rd = buildEstimatedLayerTree({ dimensions: [1080, 1350], comp: 'Portrait éditorial', effects: 'prism, grain' }, 'content_adaptation');
  assert.ok(rd.layers.length >= 6);
  const svg = generateSchematicSvg(rd);
  assert.match(svg, /<svg/);
  const md = exportReverseDesignMarkdown(rd);
  assert.match(md, /Arbre de calques estimés/);

  const dnaA = extractVisualDna({ id: 'A', style: 'editorial', palette: ['#111111'], comp: 'Grille 12 col', emotion: 'prestige' });
  const dnaB = extractVisualDna({ id: 'B', style: 'luxury', palette: ['#FF7900'], font: 'Serif droite', emotion: 'luxe' });
  assert.equal(searchVisualDna([dnaA, dnaB], { emotion: 'luxe' }).length, 1);
  const mixed = mixVisualDna({ compositionSource: dnaA, paletteSource: dnaB, typographySource: dnaB, emotionSource: dnaA });
  assert.equal(mixed.sourceKind, 'hybrid_mix');
  assert.deepEqual(mixed.colorSignature.palette, ['#FF7900']);
});

test('LOT 06 & 07: Knowledge Engine targeted retrieval & 15-agent Orchestrator', () => {
  assert.equal(CORE_KNOWLEDGE_CARDS.length, 10);
  const psCards = retrieveRelevantKnowledge('détourage ombre masque photoshop', 'photoshop', [], 2);
  assert.equal(psCards[0].domain, 'photoshop');
  assert.equal(LOGICAL_AGENTS.length, 15);
  const plan = planOrchestration('reverse_design', { query: 'calques masque' }, 'expert');
  assert.ok(plan.selectedAgents.some((a) => a.id === 'reconstruction_expert'));
});

test('LOT 08: Memory Engine compression preserves restore point', () => {
  let mem = createMemoryState('proj-1');
  mem.immediateMessages = Array.from({ length: 12 }, (_, i) => ({ role: i % 2 ? 'assistant' : 'user', content: `Message ${i} important` }));
  assert.equal(needsCompression(mem).shouldCompress, true);
  const compressed = applyCompressionResult(mem, 'Décisions : fond clair, titre droit.', 4);
  assert.equal(compressed.immediateMessages.length, 4);
  assert.equal(compressed.restorePoints.length, 1);
  const restored = restoreMemoryPoint(compressed, compressed.restorePoints[0].id);
  assert.equal(restored.immediateMessages.length, 12);
});

test('LOT 09 & 11: Quality Control, Brand Consistency & Campaign Adaptation', () => {
  assert.equal(PRE_EXPORT_CHECKLIST.length, 10);
  const qc = evaluateBriefLocally({
    kind: 'greeting',
    commandText: 'Bon week-end ! Réservez sur https://example.com pour 50€.',
  });
  assert.ok(qc.score < 80);
  assert.ok(qc.issues.some((i) => i.area === 'fidélité'));

  const consistency = checkBrandConsistency({ id: 'client_1', name: 'Client A', primaryPalette: ['#003366'] }, { palette: ['#FF7900'] });
  assert.equal(consistency.ok, false);

  const deliverable = adaptCampaignDeliverable({ id: 'c1', brandId: 'brand_5dev', title: 'Lancement V10' }, 'social-post', '9:16');
  assert.equal(deliverable.dimensions.height, 1920);
  assert.equal(deliverable.socialCopy5Dev.hashtags.length, 9);
  assert.ok(deliverable.socialCopy5Dev.hashtags.includes('#fyp'));
  assert.equal(FIVE_DEV_BRAND_PRESET.primaryPalette[0], '#FF7900');
});

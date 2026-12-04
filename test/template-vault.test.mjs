import test from 'node:test';
import assert from 'node:assert/strict';
import catalog from '../public/catalog.json' with { type: 'json' };
import { enrichTemplate, searchTemplates, findSimilarTemplates, compareTemplates, hexToRgb, GRAPHIC_FAMILIES } from '../public/modules/template-vault.mjs';

test('LOT 02: Template Vault enriches all 41 references with RGB, family, and provenance', () => {
  assert.equal(catalog.references.length, 41);
  const enriched = catalog.references.map((r) => enrichTemplate(r));
  assert.equal(enriched.length, 41);
  for (const t of enriched) {
    assert.ok(t.paletteRgb.length > 0, `RGB palette missing for ${t.id}`);
    assert.ok(GRAPHIC_FAMILIES.includes(t.family), `Invalid family ${t.family} for ${t.id}`);
    assert.equal(t.provenance, '5DEV Premium Flyer System V4.1');
    assert.equal(t.validationStatus, 'metadata_only_image_pending');
  }

  const withCustom = enrichTemplate(catalog.references[0], { image: 'data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA=' });
  assert.equal(withCustom.validationStatus, 'verified_with_image');
  assert.equal(withCustom.hasImage, true);
});

test('LOT 02: Multi-criteria search, palette proximity, similarity & comparison', () => {
  const enriched = catalog.references.map((r) => enrichTemplate(r));
  const church = searchTemplates(enriched, { family: 'church' });
  assert.ok(church.length >= 8);

  const byText = searchTemplates(enriched, { query: 'journal' });
  assert.ok(byText.some((t) => t.id === 'NIGHTCLUB-001'));

  const byPalette = searchTemplates(enriched, { paletteHex: '#000000' });
  assert.ok(byPalette.length > 0);

  const similar = findSimilarTemplates(enriched[0], enriched, 3);
  assert.equal(similar.length, 3);
  assert.ok(similar[0].similarity >= similar[1].similarity);

  const cmp = compareTemplates(enriched[0], enriched[1]);
  assert.equal(cmp.ids.length, 2);
  assert.deepEqual(hexToRgb('#FF7900'), { r: 255, g: 121, b: 0 });
});

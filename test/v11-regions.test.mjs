import test from 'node:test';
import assert from 'node:assert/strict';
import { inspectRegion, parseLabRegion, LAB_SECTIONS } from '../src/vercel/nvidia.mjs';
import { buildCoverageReport, mergeLabRegion } from '../public/modules/visual-intelligence.mjs';

const image = 'data:image/jpeg;base64,AAAA';
const env = { CLE_NVIDIA: 'secret-fixture' };
const reply = (content, finish_reason = 'stop') => Response.json({ choices: [{ finish_reason, message: { content } }] });

test('a malformed or missing rubric does not erase valid sibling sections', () => {
  const r = parseLabRegion('{"inventory":"Titre \\"BON\\", en bleu","geometry":{"x":0},"typography":"Très grand","effects":"par', ['inventory', 'geometry', 'typography', 'effects'], 'length');
  assert.deepEqual(r.sections, { inventory: 'Titre "BON", en bleu', typography: 'Très grand' });
  assert.deepEqual(r.missingSections, ['geometry', 'effects']);
  assert.deepEqual(r.issues, [{code:'truncated'}, {code:'invalid_json'}, {code:'invalid_value',section:'geometry'}, {code:'missing_section',section:'effects'}]);
});

test('malformed content cannot promote a nested or quoted rubric to top level', () => {
  const r = parseLabRegion('{"unknown":{"inventory":"faux inventaire"},"extra":"\\"geometry\\":\\"faux détail\\"","effects":"vrai détail",', ['inventory', 'geometry', 'effects']);
  assert.deepEqual(r.sections, { effects: 'vrai détail' });
  assert.deepEqual(r.missingSections, ['inventory', 'geometry']);
});

test('valid legacy payload takes a single provider call', async t => {
  const all = Object.fromEntries(LAB_SECTIONS.map(k => [k, 'Une observation valide']));
  const mock = t.mock.method(globalThis, 'fetch', async () => reply(JSON.stringify(all)));
  const r = await inspectRegion(image, 'global', env);
  assert.equal(mock.mock.callCount(), 1);
  assert.equal(r.zone, 'global');
  assert.deepEqual(r.sections, all);
  assert.deepEqual(r.missingSections, []);
  assert.equal(r.observations[0].provenance, 'ai_estimate');
});

test('targeted repair cannot overwrite the first valid rubric', async t => {
  const bodies = [];
  t.mock.method(globalThis, 'fetch', async (_url, init) => {
    bodies.push(JSON.parse(init.body));
    return bodies.length === 1
      ? reply(JSON.stringify({geometry:'Coordonnées valides', palette:[]}))
      : reply(JSON.stringify({geometry:'Ne pas écraser', palette:'Tons bleus estimés'}));
  });
  const r = await inspectRegion(image, 'global', env, {sections:['geometry','palette']});
  assert.equal(bodies.length, 2);
  assert.match(bodies[1].messages[0].content, /palette:/);
  assert.doesNotMatch(bodies[1].messages[0].content, /geometry:/);
  assert.ok(bodies[1].max_tokens < bodies[0].max_tokens);
  assert.deepEqual(r.sections, {geometry:'Coordonnées valides', palette:'Tons bleus estimés'});
  assert.deepEqual(r.observations.map(x => x.attempt), [1,2]);
  assert.deepEqual(r.missingSections, []);
});

test('bounded repair hitting rate limit still returns all previously valid rubrics', async t => {
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async () => ++calls === 1 ? reply('{"geometry":"Coordonnées valides"}') : new Response('', {status:429}));
  const r = await inspectRegion(image, 'header-band', env, {sections:['geometry','palette']});
  assert.equal(calls, 2);
  assert.deepEqual(r.sections, {geometry:'Coordonnées valides'});
  assert.deepEqual(r.missingSections, ['palette']);
  assert.deepEqual(r.diagnostics.at(-1), {code:'rate_limit',providerCode:'NVIDIA_HTTP_429',attempt:2});
});

test('first provider failure does not multiply calls; invalid subsets make no calls', async t => {
  const mock = t.mock.method(globalThis, 'fetch', async () => {throw new DOMException('timeout', 'TimeoutError')});
  for (const sections of [[], ['__proto__'], ['effects', 'effects'], null]) {
    await assert.rejects(inspectRegion(image, 'global', env, {sections}), /NVIDIA_INVALID_SECTIONS/);
  }
  assert.equal(mock.mock.callCount(), 0);
  await assert.rejects(inspectRegion(image, 'global', env), /NVIDIA_NETWORK_OR_TIMEOUT/);
  assert.equal(mock.mock.callCount(), 1);
});

test('coverage distinguishes partial rubrics from completed and failed zones', () => {
  const result = buildCoverageReport([{id:'global'},{id:'top-left'},{id:'top-right'}],[
    {zone:'global',sections:{},missingSections:['geometry']},
    {zone:'top-left',sections:{}},
  ], [{zone:'top-right',error:'NVIDIA_HTTP_429'}]);
  assert.equal(result.coveragePercent, 33);
  assert.deepEqual(result.partialZones, [{zone:'global',missingSections:['geometry']}]);
  assert.deepEqual(result.missingZones, ['global','top-right']);
  assert.equal(result.failedCount, 1);
  assert.equal(result.isExhaustive, false);
});

test('browser resume merges missing rubrics and preserves provenance of earlier findings', () => {
  const merged = mergeLabRegion(
    { sections: { geometry: 'Cadrage valide' }, missingSections: ['palette','effects'], observations: [{section:'geometry',attempt:1}] },
    { zone:'global',sections: { geometry: 'Ne pas écraser', palette: 'Crème et bleu' }, missingSections: ['effects'], observations: [{section:'geometry',attempt:2},{section:'palette',attempt:1}] },
    { x:0, y:0, width:1080, height:1920 },
  );
  assert.deepEqual(merged.sections, {geometry:'Cadrage valide',palette:'Crème et bleu'});
  assert.deepEqual(merged.missingSections, ['effects']);
  assert.equal(merged.observations.find(x => x.section==='geometry')?.attempt, 1);
  assert.equal(merged.bounds.height, 1920);
});

test('independent DesignIR critique accepts findings, never propagates a score',async()=>{
 const {parseDesignReview}=await import('../src/vercel/nvidia.mjs');
 const report=parseDesignReview('{"score":200,"findings":[{"area":"layering","severity":"warning","detail":"Masque à vérifier","suggestion":"Limiter la zone masquée"}]}');
 assert.equal(report.target,'command');
 assert.equal(report.findings[0].area,'layering');
 assert.equal(report.score,undefined);
 assert.throws(()=>parseDesignReview('{"findings":[{"area":"unknown","severity":"error","detail":"bad","suggestion":""}]}'));
});

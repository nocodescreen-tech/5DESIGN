import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildDesignIR,normalizeCanvas,deriveDesignIR} from '../public/modules/design-ir.mjs';
import {compileDesignIR,inspectDesignIR,reconcileDesignIR} from '../public/modules/design-ir-compiler.mjs';
import {designIRSchema,schemaIssues} from '../public/modules/design-ir-schema.mjs';
const seed=JSON.parse(readFileSync(new URL('../public/catalog.json',import.meta.url)));
const ref={id:'V11-TEST',name:'Maquette éditoriale fictive',cmd:'weekendflyer',style:'editorial-commercial',palette:['#EBC009','#442513','#132E40','#F5EFE4'],font:'Ultra-wide',comp:'Publicité shopping',intent:'commercial',sourceSize:{width:1382,height:1536}};
const catalog={...seed,references:[...seed.references,ref]};
const base={command:'weekendflyer',kind:'greeting',language:'fr',format:'9:16',reference:ref.id,referenceMode:'adaptation',typeChoice:'Ultra-wide',fields:{'Occasion / titre':'Bon week-end'},overlays:['foreground-optical-blur','contact-shadow','film-grain']};
function build(change={}){return buildDesignIR(catalog,{...base,...change})}
test('published JSON Schema exactly matches the shared validator contract',()=>{
 assert.deepEqual(JSON.parse(readFileSync(new URL('../docs/design-ir-v1.schema.json',import.meta.url))),designIRSchema);
 assert.deepEqual(schemaIssues(build()),[]);
 assert.ok(schemaIssues({...build(),intent:'string'}).length);
});
test('Bon week-end: explicit 9:16 wins over 1382×1536; greeting stays non-commercial',()=>{
 const ir=build({fields:{...base.fields,'Prix et devise':'100 USD','Lien / inscription (facultatif)':'https://example.test'}});
 const r=compileDesignIR(ir);
 assert.equal(r.valid,true);
 assert.equal(ir.intent.kind,'greeting');
 assert.deepEqual(ir.referencePolicy.sourceSize,{width:1382,height:1536});
 assert.deepEqual(r.outputs.command.match(/^--format .+$/gm),['--format 9:16']);
 assert.doesNotMatch(r.outputs.command,/promotion|https:\/\/|100 USD|9:10|1:1/);
 assert.ok(r.issues.some(x=>x.code==='ratio-conflict'));
 assert.ok(r.issues.some(x=>x.code==='intent-conflict'));
 assert.equal(ir.composition.strategy,'centered-asymmetric');
 assert.equal(ir.typography[0].text,'Bon week-end');
 assert.equal(ir.typography[0].widthClass,'ultra-wide');
 assert.equal(ir.occlusion[0].maskId,'hair-overlap');
 assert.equal(ir.opticalEffects[0].plane,'foreground');
 assert.ok(ir.opticalEffects[0].extent<.3);
});
test('authorized reproduction is explicit and still loses to explicit instructions',()=>{
 const blocked=build({referenceMode:'authorized-reproduction',referenceAuthorization:false});
 assert.equal(blocked.referencePolicy.mode,'adaptation');
 assert.ok(inspectDesignIR(blocked).some(x=>x.code==='reference-conflict'));
 const ir=build({referenceMode:'authorized-reproduction',referenceAuthorization:true,paletteMode:'reference',format:'9:10'});
 assert.equal(ir.referencePolicy.mode,'authorized-reproduction');
 assert.deepEqual(ir.palette.map(c=>c.hex),ref.palette);
 assert.match(compileDesignIR(ir).outputs.command,/^--format 9:10$/m);
});
test('user palette is preserved including proportions, and ambiguous type blocks',()=>{
 const ir=build({paletteMode:'custom',palette:'#EBC009 #442513 #132E40 #F5EFE4',paletteWeights:[75,15,7,3]});
 assert.deepEqual(ir.palette.map(c=>c.weight),[.75,.15,.07,.03]);
 assert.equal(compileDesignIR(ir).valid,true);
 assert.equal(compileDesignIR(build({typeChoice:'ultra-wide ultra-condensed'})).valid,false);
 assert.equal(compileDesignIR(build({paletteMode:'custom',palette:'#F8F2E7 #FFFFFF'})).valid,false);
 assert.equal(compileDesignIR(build({format:'9:16 1:1'})).outputs,null);
});
test('all exports deterministic; exact text including accents and literal edge spaces preserved',()=>{
 const ir=build({fields:{'Occasion / titre':'  Très bon week-end !  '}}), a=compileDesignIR(ir), b=compileDesignIR(structuredClone(ir));
 assert.equal(a.valid,true);assert.deepEqual(a,b);
 assert.deepEqual(Object.keys(a.outputs),['command','natural','brief','photoshop','json','svg']);
 assert.equal(JSON.parse(a.outputs.json).typography[0].text,'  Très bon week-end !  ');
 assert.match(a.outputs.svg,/<svg /);
 ir.content[0].text='Autre titre';ir.typography[0].text='Autre titre';
 assert.ok(inspectDesignIR(ir,{expectedContent:JSON.parse(a.outputs.json).content}).some(x=>x.code==='exact-text'));
});
test('checks reject missing layers, cycles, invalid overlap and text mutation',()=>{
 const ir=build();ir.layerGraph.find(x=>x.id==='background').dependsOn=['subject','ghost'];
 ir.occlusion[0].maxCoverage=.65;ir.typography[0].text='Titre altéré';
 const errors=inspectDesignIR(ir).map(i=>i.code);
 for(const x of ['layer-cycle','layer-reference','headline-occlusion','exact-text'])assert.ok(errors.includes(x),x);
 assert.equal(compileDesignIR(ir).valid,false);
});
test('geometry can be renormalized but unresolvable overflow is blocked',()=>{
 const ir=build();const e=ir.spatialElements.find(e=>e.id==='subject');e.width=.95;
 const r=reconcileDesignIR(ir);assert.ok(r.repairs.length);assert.ok(r.issues.some(x=>x.code==='outside-canvas'));assert.equal(r.valid,false);
 assert.equal(normalizeCanvas('18:32').ratio,'9:16');
 assert.equal(deriveDesignIR(build()).canvas.height,1920);
});
test('several permanent categories compile without invented logistics',()=>{
 for(const command of ['churcheventflyer','productflyer','nightclubflyer','awardsflyer','educationflyer','weddingflyer','concertflyer']){
  const ir=buildDesignIR(catalog,{command,fields:{'Événement / produit':'Titre vérifié'},format:'4:5',mode:'random'});
  const r=compileDesignIR(ir);
  assert.equal(r.valid,true,command);assert.equal(ir.content.length,1,command);
  assert.match(r.outputs.command,/^--format 4:5$/m);
 }
});
test('local image measurements do not become conflicting output dimensions',()=>{
 const ir=build({reference:'auto',referenceMeasurements:{width:1382,height:1536,palette:['#EBC009','#442513','#F5EFE4']},paletteMode:'reference'});
 assert.deepEqual(ir.referencePolicy.sourceSize,{width:1382,height:1536});
 assert.equal(ir.palette[0].hex,'#EBC009');
 assert.equal(ir.provenance.find(x=>x.path==='/palette').source,'reference-measured');
 assert.equal(compileDesignIR(ir).valid,true);
});

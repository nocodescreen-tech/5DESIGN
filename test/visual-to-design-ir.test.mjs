import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {collectVisualObservations,visualReportToDesignIR} from '../public/modules/visual-to-design-ir.mjs';
import {cleanVisualStructure} from '../public/modules/visual-structure.mjs';
import {buildDesignIR} from '../public/modules/design-ir.mjs';
import {compileDesignIR} from '../public/modules/design-ir-compiler.mjs';
import {inspectRegion} from '../src/vercel/nvidia.mjs';
import {mergeLabRegion} from '../public/modules/visual-intelligence.mjs';
const catalog=JSON.parse(readFileSync(new URL('../public/catalog.json',import.meta.url)));
const baseline=()=>buildDesignIR(catalog,{command:'weekendflyer',language:'fr',format:'9:16',fields:{'Occasion / titre':'Bon week-end'}});
const b=(x,y,width,height)=>({x,y,width,height});
const e=(id,role,box,order=20,confidence='high')=>({id,role,box,order,confidence});
const items=[e('title','headline',b(.04,.05,.92,.20),30),e('portrait','subject',b(.22,.23,.56,.67),60),e('accent','shape',b(.12,.72,.08,.045),20)];
const mask={front:'portrait',back:'title',kind:'hair-edge',box:b(.30,.234,.35,.013),confidence:'high'};
const make=(elements=items,occlusions=[mask])=>({version:1,elements,occlusions});
const global=(structure=make())=>({zone:'global',structure});
const report=(regions=[global()])=>({measured:{width:1382,height:1536},regions});

test('sanitizer rejects malformed regions, low-quality data and unsafe arbitrary titles',()=>{
 const raw=make([...items,{...items[0],id:'invalid',box:b(-.1,.03,.2,.5)},{...items[0],id:'one',text:'Code promo: FAUX'}],[mask,{...mask,front:'title',back:'portrait'}]);
 const {structure,rejected}=cleanVisualStructure(raw);
 assert.deepEqual(rejected,{elements:1,occlusions:1});
 assert.equal(structure.elements.find(x=>x.id==='one').text,undefined);
 assert.equal(structure.occlusions.length,1);
 assert.equal(collectVisualObservations(report([global(make([e('weak','shape',b(.2,.2,.1,.1),1,'low')],[]))])).elements.length,0);
});

test('normalizes cropped boxes to image space, ignores clipped views and deduplicates',()=>{
 const r=report([global(),{zone:'center-focal',bounds:{x:300,y:300,width:800,height:1000},structure:make([e('detail','shape',b(.1,.1,.1,.2),10),e('clipped','subject',b(0,.2,.2,.3),30)],[])}]);
 const {elements}=collectVisualObservations(r);
 assert.ok(elements.find(x=>x.id==='detail').box.x>.27);
 assert.equal(elements.some(e=>e.id==='clipped'),false);
 assert.equal(collectVisualObservations(report([global(),{...global(),zone:'targeted',bounds:{x:0,y:0,width:1382,height:1536}}])).elements.length,3);
});

test('observed layout, layer and mask compile without modifying the greeting or target format',()=>{
 const base=baseline(), outcome=visualReportToDesignIR(base,report());const {ir}=outcome;
 assert.equal(outcome.applied,3,JSON.stringify(outcome.notices));
 assert.deepEqual(ir.content,base.content);
 assert.equal(ir.canvas.ratio,'9:16');
 assert.equal(ir.occlusion[0].maskId,'visual-subject-mask');
 assert.ok(ir.layerGraph.some(x=>x.id==='visual-decor-1'));
 assert.ok(ir.provenance.some(x=>x.source==='ai-estimate'));
 assert.notDeepEqual(ir.spatialElements[1],base.spatialElements[1]);
 assert.equal(compileDesignIR(ir,{expectedContent:base.content}).valid,true);
});

test('unknown and excessive overlays preserve the existing primary geometry',()=>{
 const base=baseline();
 const result=visualReportToDesignIR(base,report([global(make(items,[]))]));
 assert.ok(result.notices.some(x=>x.includes('recouvrement')));
 assert.deepEqual(result.ir.spatialElements.find(x=>x.id==='headline'),base.spatialElements.find(x=>x.id==='headline'));
 assert.equal(visualReportToDesignIR(base,{regions:[{zone:'global',sections:{geometry:'Texte libre ancien'}}]}).applied,0);
});

test('main analysis extracts optional geometry in one provider request and keeps it through a resume',async t=>{
 const g=globalThis.fetch; t.after(()=>{globalThis.fetch=g});let calls=0;
 globalThis.fetch=async (_url,options)=>{
  calls++;const j=JSON.parse(options.body);assert.match(j.messages[0].content,/structure/);
  return new Response(JSON.stringify({choices:[{message:{content:JSON.stringify({geometry:'Inventaire descriptif stable.',structure:make()})}}]}));
 };
 const result=await inspectRegion('data:image/png;base64,aGVsbG8=','global',{CLE_NVIDIA:'test'},{sections:['geometry']});
 assert.equal(calls,1);
 assert.equal(result.structure.elements.length,3);
 const merged=mergeLabRegion(result,{sections:{lighting:'Nouvelle lumière'},observations:[]},{x:0,y:0,width:1382,height:1536});
 assert.deepEqual(merged.structure,result.structure);
});

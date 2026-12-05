import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildDesignIR} from '../public/modules/design-ir.mjs';
import {compileDesignIR,inspectDesignIR} from '../public/modules/design-ir-compiler.mjs';
import {referenceLineBreaks,visualReportToDesignIR} from '../public/modules/visual-to-design-ir.mjs';
const cat=JSON.parse(readFileSync(new URL('../public/catalog.json',import.meta.url)));
const base=()=>buildDesignIR(cat,{command:'graphicdesignflyer',format:'1:1',fields:{'Événement / produit':'DESIGNER'}});
const box=(x,y,width,height)=>({x,y,width,height});
function sample(){
 return {regions:[{zone:'global',structure:{version:1,elements:[
  {id:'title',role:'headline',order:30,box:box(.10,.14,.52,.69),confidence:'high',lines:['DE','SIG','NER']},
  {id:'phone',object:'phone',role:'foreground',order:45,box:box(.66,.02,.29,.38),confidence:'high',rotation:27},
  {id:'pen',object:'stylus',role:'foreground',order:60,box:box(.05,.43,.54,.13),confidence:'high',rotation:-12},
 ],occlusions:[{front:'pen',back:'title',kind:'region',line:2,box:box(.12,.45,.42,.075),confidence:'high'}]}}]};
}
test('designer layout keeps exact word, three locked visual lines and a separate foreground stylus',()=>{
 const origin=base(),r=visualReportToDesignIR(origin,sample());const o=compileDesignIR(r.ir,{expectedContent:origin.content});
 assert.equal(o.valid,true,JSON.stringify(o.issues));assert.ok(r.applied>=4,JSON.stringify(r.notices));
 assert.equal(r.ir.canvas.ratio,'1:1');
 assert.equal(r.ir.typography[0].text,'DESIGNER');
 assert.equal(r.ir.typography[0].lines,3);
 assert.deepEqual(r.ir.typography[0].lineBreaks,[2,5]);
 assert.ok(r.ir.spatialElements.some(x=>x.objectKind==='phone'));
 const pen=r.ir.spatialElements.find(x=>x.objectKind==='stylus');
 assert.ok(pen);
 assert.equal(r.ir.layerGraph.find(l=>l.elementId===pen.id).type,'foreground');
 assert.equal(r.ir.masks.find(m=>m.fromLayer===pen.id).line,2);
 assert.match(o.outputs.command,/ligne 1 "DE" ; ligne 2 "SIG" ; ligne 3 "NER"/);
 assert.match(o.outputs.command,/sur la ligne 2/);
 assert.doesNotMatch(o.outputs.command,/\+234/);
});
test('does not import unrelated reference copy or risk masking an unconfirmed title',()=>{
 const report=sample();const {structure}=report.regions[0];structure.elements[0].lines=['AUTRE','TITRE'];structure.occlusions=[];
 const r=visualReportToDesignIR(base(),report);
 assert.equal(r.ir.typography[0].text,'DESIGNER');
 assert.equal(r.ir.typography[0].lineBreaks,undefined);
 assert.equal(r.ir.spatialElements.some(x=>x.objectKind==='stylus'),false);
 assert.ok(r.notices.some(x=>x.includes('aucun masque')));
});
test('rejects a false line and cumulative excessive obstruction',()=>{
 const r=visualReportToDesignIR(base(),sample());const ir=r.ir;
 ir.masks[0].line=9;
 assert.ok(inspectDesignIR(ir).some(x=>x.code==='mask-line'));
 ir.masks[0].line=2;ir.occlusion[0].maxCoverage=.13;
 assert.ok(inspectDesignIR(ir).some(x=>x.code==='headline-occlusion'));
});
test('line mapping retains user spelling and only permits matching ordered characters',()=>{
 assert.deepEqual(referenceLineBreaks('DESIGNER',['De','SIG','NER']),[2,5]);
 assert.deepEqual(referenceLineBreaks('BON WEEK-END',['BON','WEEK-END']),[4]);
 assert.equal(referenceLineBreaks('DESIGNER',['DE','NER','SIG']),null);
});

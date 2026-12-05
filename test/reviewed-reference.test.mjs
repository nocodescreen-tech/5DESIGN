import test from 'node:test';
import assert from 'node:assert/strict';
import {withReviewedReference} from '../public/modules/reviewed-reference.mjs';
const original={id:'rep-test',measured:{width:736,height:736},regions:[{zone:'global',sections:{typography:'Lecture fournisseur'}}]};
const ref={version:1,elements:[{id:'title',role:'headline',box:{x:.11,y:.18,width:.59,height:.71},order:25,confidence:'high',lines:['DE','SIG','NER']}],occlusions:[]};
test('reviewed annotation reuses only safe report data and does not mutate the report',()=>{
 const r=withReviewedReference(original,JSON.stringify(ref),'DESIGNER');
 assert.equal(r.reviewed,true);assert.equal(r.regions[0].structure.elements[0].lines.join(''),'DESIGNER');assert.equal(original.regions[0].structure,undefined);
 assert.equal(r.regions[0].sections,undefined);
});
test('reviewed annotation cannot change the headline or bypass geometry checks',()=>{
 assert.throws(()=>withReviewedReference(original,JSON.stringify(ref),'FLYER'),/titre exact/);
 const bad=structuredClone(ref);bad.elements[0].box.x=.9;
 assert.throws(()=>withReviewedReference(original,JSON.stringify(bad),'DESIGNER'),/positions/);
});

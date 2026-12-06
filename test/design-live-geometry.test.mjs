import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildDesignIR} from '../public/modules/design-ir.mjs';
import {compileDesignIR} from '../public/modules/design-ir-compiler.mjs';
import {designDragTarget,moveDesignElement} from '../public/modules/design-live-geometry.mjs';
const catalog=JSON.parse(readFileSync(new URL('../public/catalog.json',import.meta.url)));
const sample=()=>buildDesignIR(catalog,{command:'weekendflyer',format:'9:16',fields:{'Occasion / titre':'Bon week-end'}});
test('pointer geometry clamps to the safe area at every edge',()=>{
 const ir=sample(),id='headline',box=ir.spatialElements.find(e=>e.id===id);
 const p=designDragTarget(ir,id,-100,-100),z=designDragTarget(ir,id,100,100);
 assert.deepEqual(p,{x:ir.canvas.safeArea.x,y:ir.canvas.safeArea.y});
 assert.ok(Math.abs(z.x+box.width-ir.canvas.safeArea.x-ir.canvas.safeArea.width)<.000001);
 assert.equal(designDragTarget(ir,'background',.1,.1),null);
 moveDesignElement(ir,id,p);assert.equal(box.boundingBox.x,box.x);
 assert.equal(compileDesignIR(ir).valid,true);
});
test('moving a subject away removes obsolete mask and keeps all exact text unchanged',()=>{
 const ir=sample(),before=structuredClone(ir.content);
 const subject=ir.spatialElements.find(e=>e.id==='subject');
 if(ir.occlusion.length)moveDesignElement(ir,'subject',designDragTarget(ir,'subject',0,.8));
 else moveDesignElement(ir,'subject',{x:subject.x+.002,y:subject.y});
 assert.deepEqual(ir.content,before);
 assert.equal(compileDesignIR(ir,{expectedContent:before}).valid,true);
 for(const o of ir.occlusion)assert.ok(ir.masks.find(m=>m.id===o.maskId));
});

import {rebaseLiveText} from '../public/modules/design-live-geometry.mjs';
test('live title changes preserve manually edited geometry, and no source copy gets reused',()=>{
 const first=sample();
 moveDesignElement(first,'subject',designDragTarget(first,'subject',.02,0));
 const fresh=buildDesignIR(catalog,{command:'weekendflyer',format:'9:16',fields:{'Occasion / titre':'Bon dimanche'}});
 const adjusted=rebaseLiveText(first,fresh);
 assert.equal(adjusted.typography[0].text,'Bon dimanche');
 assert.equal(adjusted.spatialElements.find(e=>e.id==='subject').x,first.spatialElements.find(e=>e.id==='subject').x);
 assert.ok(compileDesignIR(adjusted,{expectedContent:fresh.content}).valid);
 assert.equal(first.typography[0].text,'Bon week-end');
});

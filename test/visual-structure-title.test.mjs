import test from 'node:test';
import assert from 'node:assert/strict';
import {cleanVisualStructure,VISUAL_STRUCTURE_PROMPT} from '../public/modules/visual-structure.mjs';

const title={id:'headline',role:'headline',order:20,confidence:'high',box:{x:.05,y:.1,width:.9,height:.36},lines:['FORMATION 2026','GRAPHIQUE'],lineBoxes:[{x:.05,y:.1,width:.9,height:.15},{x:.1,y:.3,width:.8,height:.16}]};
const stylus={id:'stylet',role:'foreground',object:'stylus',order:70,confidence:'high',box:{x:.45,y:.27,width:.004,height:.5}};
const tablet={id:'tablette',role:'subject',order:50,confidence:'high',box:{x:.16,y:.25,width:.55,height:.62}};
const mask={front:'stylet',back:'headline',kind:'region',line:2,confidence:'high',box:{x:.45,y:.36,width:.003,height:.08}};
const clean=(elements=[title,stylus,tablet],occlusions=[mask])=>cleanVisualStructure({version:1,elements,occlusions});
test('preserves the ordered headline lines and distinct thin foreground stylus',()=>{
 const r=clean();
 assert.deepEqual(r.rejected,{elements:0,occlusions:0});
 assert.deepEqual(r.structure.elements,[title,stylus,tablet]);
 assert.deepEqual(r.structure.occlusions,[mask]);
 assert.match(VISUAL_STRUCTURE_PROMPT,/barres et panneaux/);
 assert.match(VISUAL_STRUCTURE_PROMPT,/stylet physique séparé/);
});
test('a stylus mask must be in both boxes and the reported title line, not a foreground alias',()=>{
 const variants=[{...mask,line:1},{...mask,line:3},{...mask,front:'headline'},{...mask,kind:'hair-edge'},{...mask,box:{...mask.box,width:.1}}];
 const r=clean(undefined,[...variants,mask,{...mask}]);
 assert.deepEqual(r.structure.occlusions,[mask]);
 assert.equal(r.rejected.occlusions,6);
});
test('split-line masks are distinct for the same foreground and target',()=>{
 const extending={...stylus,box:{...stylus.box,y:.1,height:.5}};
 const first={...mask,line:1,box:{...mask.box,y:.15}};
 assert.deepEqual(clean([title,extending,tablet],[first,mask]).structure.occlusions,[first,mask]);
});
test('contact tokens, malformed optional metadata and unrelated text stay out of the extracted title',()=>{
 for(const extra of ['contact@example.com','+243 891 755 172','@somehandle','https://example.com','01 98 20 42 78','www.exemple.cd']){
  const result=clean([{...title,lines:['FORMATION',extra]},stylus,tablet]);
  assert.equal(result.structure.elements[0].lines,undefined);
  assert.equal(result.structure.elements[0].lineBoxes,undefined);
  assert.equal(result.structure.occlusions.length,0);
  assert.doesNotMatch(JSON.stringify(result),new RegExp(extra.replace(/[.*+?^$${}()|[\]\\]/g,'\\$&')));
 }
 const result=clean([{...title,lineBoxes:[{x:0,y:0,width:1,height:1}]},stylus,{...tablet,object:'phone'}]);
 assert.deepEqual(result.structure.elements[0].lines,title.lines);
 assert.equal(result.structure.elements[0].lineBoxes,undefined);
 assert.equal(result.structure.elements[2].object,undefined);
});

test('rotation and separate toolbar apply to foreground, not to embedded shapes or the title',()=>{
 const strip={...stylus,id:'toolbar',object:'interface-strip',rotation:-11};
 const embedded={...strip,id:'embedded',role:'shape',rotation:40,box:{...strip.box,width:.03}};
 const unbounded={...strip,id:'off-angle',rotation:360};
 const result=clean([title,strip,embedded,unbounded],[]).structure.elements;
 assert.equal(result[1].object,'interface-strip');
 assert.equal(result[1].rotation,-11);
 assert.equal(result[2].object,undefined);
 assert.equal(result[2].rotation,undefined);
 assert.equal(result[3].rotation,undefined);
});

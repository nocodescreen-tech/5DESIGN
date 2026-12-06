import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildDesignIR} from '../public/modules/design-ir.mjs';
import {compileDesignIR} from '../public/modules/design-ir-compiler.mjs';
import {collectVisualObservations,visualReportToDesignIR} from '../public/modules/visual-to-design-ir.mjs';
const catalog=JSON.parse(readFileSync(new URL('../public/catalog.json',import.meta.url)));
const b=(x,y,width,height)=>({x,y,width,height});
const e=(id,role,box,order,data={})=>({id,role,box,order,confidence:'high',...data});
const legacyElements=[
 e('logo','headline',b(.46,.05,.06,.04),0,{lines:['ACE','THA','DESIGNER']}),
 e('title','headline',b(.17,.57,.63,.22),50,{lines:['WEEK','END']}),
 e('man','subject',b(.16,.20,.63,.45),40),
 e('controller','foreground',b(.38,.58,.15,.12),55,{object:'stylus'}),
];
const ref=(elements,occlusions)=>({id:'rep_mxb3xgbf',title:'446551.jpg',measured:{width:736,height:914},regions:[
 {zone:'global',structure:{version:1,elements,occlusions}},
 {zone:'bottom-right',bounds:{x:280,y:347,width:456,height:567},structure:{version:1,elements:[
  e('headline','headline',b(.05,.31,.65,.35),80,{lines:['EK','ND']}),
  e('controller','foreground',b(.03,.32,.25,.25),95,{object:'stylus'}),
 ],occlusions:[]}},
]});
const mask=(line,box)=>({front:'controller',back:'title',kind:'region',box,confidence:'high',line});
const brief=()=>buildDesignIR(catalog,{command:'weekendflyer',language:'fr',format:'9:16',paletteMode:'custom',palette:'#F8F2E7, #1469CE, #FF792B',overlays:['contact-shadow'],fields:{'Occasion / titre':'Bon week-end'}});
test('saved detailed report transfers the real title, manette and target text without reuploading',()=>{
 const report=ref(legacyElements,[mask(1,b(.38,.58,.15,.12))]);
 const {elements}=collectVisualObservations(report);
 assert.equal(elements.find(x=>x.id==='logo').role,'brand');
 assert.equal(elements.filter(x=>x.object==='game-controller').length,1);
 const base=brief(),{ir,notices}=visualReportToDesignIR(base,report);
 const compiled=compileDesignIR(ir,{expectedContent:base.content});
 assert.ok(compiled.valid,JSON.stringify({issues:compiled.issues,notices}));
 assert.deepEqual(ir.content,base.content);
 assert.deepEqual(ir.palette,base.palette);
 assert.equal(ir.canvas.ratio,'9:16');
 assert.ok(ir.spatialElements.find(x=>x.id==='headline').y>.55);
 assert.deepEqual(ir.typography[0].lineBreaks,[4]);
 assert.equal(ir.occlusion.length,1,JSON.stringify(notices));
 assert.match(compiled.outputs.brief,/manette de jeu/);
 assert.doesNotMatch(compiled.outputs.brief,/stylus|DESIGNER|"WEEK"|"EK"/);
});
test('reviewed ledge stays between subject and title, with both controller masks',()=>{
 const items=[...legacyElements.slice(0,3),
  e('controller','foreground',b(.40,.58,.19,.16),58,{object:'game-controller'}),
  e('ledge','foreground',b(.02,.408,.96,.45),45,{object:'ledge'}),
 ];
 const report=ref(items,[mask(1,b(.43,.63,.09,.035)),mask(2,b(.49,.687,.045,.05))]);
 const base=brief(),{ir,notices}=visualReportToDesignIR(base,report);
 const layer=e=>ir.layerGraph.find(l=>l.id===e||l.id===ir.spatialElements.find(x=>x.objectKind===e)?.id);
 assert.ok(layer('subject').zIndex<layer('ledge')?.zIndex,JSON.stringify(notices));
 assert.ok(layer('ledge').zIndex<layer('layer-headline').zIndex);
 assert.ok(layer('game-controller').zIndex>layer('layer-headline').zIndex);
 assert.deepEqual(ir.masks.filter(m=>m.fromLayer===layer('game-controller').id).map(m=>m.line),[1,2]);
 assert.match(compileDesignIR(ir).outputs.brief,/subject → panneau \/ rebord .* → layer-headline → manette de jeu/);
});

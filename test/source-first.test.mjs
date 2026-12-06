import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {inspectSourceArtwork} from '../src/vercel/nvidia.mjs';
import {buildDesignIR} from '../public/modules/design-ir.mjs';
import {makeOriginalDesignIR} from '../public/modules/original-artwork.mjs';
import {compileDesignIR} from '../public/modules/design-ir-compiler.mjs';
import {cleanSourceLayout} from '../public/modules/source-layout.mjs';
const catalog=JSON.parse(readFileSync(new URL('../public/catalog.json',import.meta.url)));
const base=buildDesignIR(catalog,{command:'weekendflyer',format:'9:16',paletteMode:'custom',palette:'#F8F2E7,#1469CE,#FF792B',fields:{'Occasion / titre':'Bon week-end'}});
const exq={scene:'Route, coureur et minibus',blocks:[
 {id:'minibus',kind:'object',label:'Minibus à droite',box:{x:.54,y:0,width:.46,height:.9},order:18,text:''},
 {id:'marque',kind:'logo',label:'Logo rouge',box:{x:.04,y:.02,width:.22,height:.08},order:20,text:'EXQ'},
 {id:'date',kind:'date',label:'Date en haut',box:{x:.63,y:.03,width:.15,height:.03},order:25,text:'14 FÉVRIER\nSAINT-VALENTIN'},
 {id:'contact',kind:'contact',label:'Bandeau en bas',box:{x:.10,y:.93,width:.8,height:.06},order:30,text:''}
],relations:[],unknowns:['Les petits chiffres du bandeau restent à relire.']};
const game={scene:'Panneau avec une personne penchée',blocks:[{id:'controller',kind:'object',label:'Manette de jeu',box:{x:.4,y:.6,width:.2,height:.14},order:50,text:''}],relations:[],unknowns:[]};
function render(layout,name,w,h){
 const report={id:'same-id-scope',measured:{width:w,height:h,paletteSample:[{hex:'#0EBBEA',sampleShare:40},{hex:'#FCFDFD',sampleShare:20}]}};
 const ir=makeOriginalDesignIR(base,report,{fileName:name,mimeType:'image/jpeg',width:w,height:h,sha256:'f'.repeat(64),byteLength:100});
 ir.sourceReconstruction=cleanSourceLayout(layout);
 return compileDesignIR(ir).outputs.brief;
}
test('two consecutive reconstructions use separate source data and no template settings',()=>{
 const gameBrief=render(game,'gaming.jpg',736,914),exqBrief=render(exq,'exq.jpg',736,919);
 assert.match(gameBrief,/Manette de jeu/);assert.doesNotMatch(gameBrief,/EXQ|FÉVRIER|minibus/);
 assert.match(exqBrief,/736 × 919 px/);assert.match(exqBrief,/Minibus à droite/);assert.match(exqBrief,/"EXQ"/);assert.match(exqBrief,/14 FÉVRIER/);
 assert.match(exqBrief,/Texte non transcrit/);
 assert.doesNotMatch(exqBrief,/Manette|Bon week-end|9:16|#F8F2E7|film-grain/);
});
test('invalid zones and false overlaps never replace source geometry',()=>{
 const out=cleanSourceLayout({...exq,blocks:[...exq.blocks,{...exq.blocks[0],id:'outside',box:{x:.99,y:.2,width:.4,height:.3}}],relations:[{from:'marque',to:'minibus',kind:'covers'}]});
 assert.equal(out.blocks.length,4);assert.equal(out.relations.length,0);assert.ok(out.unknowns.some(x=>x.includes('géométrie')));
});
test('source pass sends only the current image and never substitutes a generic brief on provider failure',async t=>{
 const original=globalThis.fetch;t.after(()=>globalThis.fetch=original);
 let count=0;
 globalThis.fetch=async(_url,options)=>{
  const body=JSON.parse(options.body);assert.equal(body.messages.length,2);
  assert.equal(body.messages[1].content.filter(x=>x.type==='image_url').length,1);
  assert.doesNotMatch(options.body,/Bon week-end|rep_mxb509d0/);
  const choice=count++===0?{message:{content:JSON.stringify(exq)}}:{finish_reason:'length',message:{content:'{"scene":'}};
  return new Response(JSON.stringify({choices:[choice]}));
 };
 const image='data:image/jpeg;base64,aGVsbG8=';
 assert.equal((await inspectSourceArtwork(image,{CLE_NVIDIA:'test'})).layout.blocks[1].text,'EXQ');
 await assert.rejects(()=>inspectSourceArtwork(image,{CLE_NVIDIA:'test'}),/NVIDIA_SOURCE_INCOMPLETE/);
});

import {briefFromLabReport} from '../public/modules/lab-report-brief.mjs';
test('saved report exports all sections per zone untouched, without needing image bytes',()=>{
 const report={id:'rep_exq',title:'446548.jpg',mode:'detailed',measured:{width:736,height:919,paletteSample:[{hex:'#0070CA',sampleShare:11}]},
  plannedRegions:[{id:'global',label:'Vue globale'},{id:'bottom-right',label:'Bas-Droite'},{id:'top-left',label:'Haut-Gauche'}],
  regions:[
   {zone:'bottom-right',sections:{inventory:'Trois numéros ; fragments à vérifier.',uncertainty:'Adresse approximative.'}},
   {zone:'global',sections:{inventory:'EXQ, date, Saint-Valentin.',geometry:'Coureur au centre, minibus à droite.',layers:'Fond → personnages → van → texte.'}}
  ]};
 const result=briefFromLabReport(report);
 assert.equal(result.data.zones[0].id,'global');
 assert.equal(result.data.zones[1].sections.uncertainty,report.regions[0].sections.uncertainty);
 assert.deepEqual(result.data.coverage.missingZones,['Haut-Gauche']);
 assert.match(result.brief,/736 × 919/);assert.match(result.brief,/minibus à droite/);
 assert.doesNotMatch(result.brief,/Bon week-end|Manette|9:16|film-grain/);
});

test('brief corrections are local, preserve the report and reject edits based on a stale reading',()=>{
 const report={id:'same',title:'Flyer.jpg',measured:{width:736,height:919},regions:[
  {zone:'global',sections:{inventory:'Adresse partiellement lisible.',geometry:'Chevauchements : 0 %'}},
  {zone:'top-left',sections:{inventory:'Logo visible.',geometry:'Chevauchement du texte avec le sujet.'}}
 ]};
 const edited=briefFromLabReport(report,[
  {zone:'global',section:'inventory',original:'Adresse partiellement lisible.',text:'Pointe-Noire, adresse à confirmer.'},
  {zone:'top-left',section:'inventory',original:'Ancienne lecture.',text:'Ne doit pas être appliqué'}
 ]);
 assert.equal(edited.data.zones[0].sections.inventory,'Pointe-Noire, adresse à confirmer.');
 assert.equal(edited.data.zones[1].sections.inventory,'Logo visible.');
 assert.equal(edited.data.review.corrections.length,1);
 assert.ok(edited.data.review.hints.some(h=>h.code==='overlap-to-review'&&h.zone==='top-left'));
 assert.equal(report.regions[0].sections.inventory,'Adresse partiellement lisible.');
 assert.match(edited.brief,/Inventaire et textes \(corrigé\)/);
 assert.doesNotMatch(edited.brief,/Ancienne lecture|Ne doit pas être appliqué/);
});

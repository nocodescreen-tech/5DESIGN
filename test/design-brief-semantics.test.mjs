import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveBriefSemantics as resolve} from '../public/modules/design-brief-semantics.mjs';

test('interprets explicit structured and natural French instructions without mutating source',()=>{
 const input={command:'weekendflyer',format:'auto',kind:'auto',tone:'auto',typeChoice:'auto',extra:'Format : 9×16 ; Intention : salutation ; fond clair ; titre ultra-condensé ; palette #EBC009 #442513 ; titre exact : « Hé ! Bon week-end. » ; sans CTA commercial ; le sujet devant le titre'};
 const {state,conflicts}=resolve(input);
 assert.equal(state.format,'9:16');
 assert.equal(state.kind,'greeting');
 assert.equal(state.tone,'light');
 assert.match(state.typeChoice,/ultra-condensée/);
 assert.equal(state.paletteMode,'custom');
 assert.equal(state.palette,'#EBC009, #442513');
 assert.equal(state.fields['Occasion / titre'],' Hé ! Bon week-end. ');
 assert.equal(state.semantic.noCommercialCTA,true);
 assert.equal(state.semantic.layering,'partial-text-occlusion');
 assert.deepEqual(conflicts,[]);
 assert.equal(input.format,'auto');
});

test('structured constraints and exact form copy outrank text note contradictions',()=>{
 const {state,conflicts}=resolve({command:'weekendflyer',kind:'greeting',format:'9:16',typeChoice:'Display extra-wide droite',fields:{'Occasion / titre':'Bon week-end'},extra:'Format : 9:10 ; Intention : publicité ; titre condensé ; titre exact : « Autre titre »'});
 assert.equal(state.format,'9:16');assert.equal(state.kind,'greeting');
 assert.equal(state.typeChoice,'Display extra-wide droite');
 assert.deepEqual(state.fields,{'Occasion / titre':'Bon week-end'});
 assert.deepEqual(new Set(conflicts.map(x=>x.code)),new Set(['ratio-conflict','intent-conflict','typography-conflict','content-conflict']));
 assert.ok(conflicts.every(i=>i.severity==='warning'));
});

test('conflicting positive notes require resolution, negations do not become directives',()=>{
 const x=resolve({extra:'Format cible 9:16 ou 4:5 ; aucun chevauchement ; ambiance sombre ; sans fond sombre, fond clair'});
 assert.equal(x.state.format,undefined);
 assert.equal(x.state.tone,'light');
 assert.equal(x.state.semantic.layering,'no-overlap');
 assert.ok(x.conflicts.some(x=>x.code==='ratio-conflict'&&x.severity==='error'));
 const y=resolve({extra:'Pas de format 9:10, mais en 9:16 ; typographie sans serif ; le sujet derrière le titre'});
 assert.equal(y.state.format,'9:16');
 assert.equal(y.state.typeChoice,undefined);
 assert.equal(y.state.semantic.layering,'subject-behind-text');
});

test('reference descriptions and quoted title text are not control directives',()=>{
 const {state}=resolve({command:'weekendflyer',extra:'Référence format 9:10 ; Zone : titre condensé et prix en haut ; titre exact : « Offre, 7 USD. Sans CTA commercial ! »'});
 assert.equal(state.format,undefined);
 assert.equal(state.typeChoice,undefined);
 assert.equal(state.semantic.noCommercialCTA,undefined);
 assert.equal(state.fields['Occasion / titre'],' Offre, 7 USD. Sans CTA commercial ! ');
});
test('recognized guards are bounded and malformed or unknown requirements are surfaced',()=>{
 const result=resolve({extra:'Format : 9999:1 ; ne jamais modifier les proportions historiques ; conserver la photo originale'});
 assert.equal(result.state.photo,'preserve-uploaded-photo');
 assert.ok(result.conflicts.some(x=>x.code==='brief-uncertain'));
});

test('explicit photography and lighting notes produce bounded parameters and respect form settings',()=>{
 const {state,conflicts}=resolve({photoDirection:{focalLengthMm:85},extra:'Objectif 50 mm ; ouverture f/2,8 ; cadrage en gros plan, angle en contre-plongée ; lumière naturelle à 5600 K'});
 assert.deepEqual(state.photoDirection,{focalLengthMm:85,aperture:2.8,framing:'close',angle:'low'});
 assert.deepEqual(state.lightingDirection,{type:'daylight',temperatureK:5600});
 assert.equal(conflicts.length,1);
});
test('intent resolved irrespective of order before exact title mapping',()=>{
 const {state}=resolve({command:'businessflyer',extra:'Titre exact : « Merci ! » ; Intention : salutation'});
 assert.equal(state.fields['Occasion / titre'],' Merci ! ');
 assert.equal(state.fields['Événement / produit'],undefined);
});

test('literal end punctuation and negative optics keep their meaning',()=>{
 const {state}=resolve({command:'weekendflyer',extra:"Titre exact : Bon week-end ! ; pas d'objectif 50 mm ; objectif 85 mm"});
 assert.equal(state.fields['Occasion / titre'],'Bon week-end !');
 assert.equal(state.photoDirection.focalLengthMm,85);
});

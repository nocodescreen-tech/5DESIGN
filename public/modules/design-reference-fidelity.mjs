import {contrast,deriveDesignIR} from './design-ir.mjs';
import {inspectDesignIR} from './design-ir-compiler.mjs';

const bound=n=>typeof n==='number'&&Number.isFinite(n)?Math.min(1,Math.max(0,n)):0;
import {cleanReferenceTraits} from './visual-reference-traits.mjs';
export const mix=(a,b,w)=>+(a+(b-a)*bound(w)).toFixed(6);
const HEX=/^#[0-9a-f]{6}$/i;
function colorMix(a,b,w){
 const channel=i=>Math.round(mix(parseInt(a.slice(i,i+2),16),parseInt(b.slice(i,i+2),16),w)).toString(16).padStart(2,'0');
 return ('#'+[1,3,5].map(channel).join('')).toUpperCase();
}
export function applyReferenceTraits(ir,report,{locks={}}={}){
 const raw=report?.regions?.find(r=>r.zone==='global'&&r.structure?.traits)?.structure?.traits;
 const traits=cleanReferenceTraits(raw), d=ir.referencePolicy.dimensions, changes=[],notices=[];
 let current=ir;
 function apply(key,path,fn,source='ai-estimate'){
  const next=structuredClone(current);
  if(!fn(next))return;
  if(next.provenance.length<80)next.provenance.push({path,source,detail:'Adaptation de référence pondérée : '+key+'.'});
  const derived=deriveDesignIR(next);
  if(inspectDesignIR(derived,{expectedContent:ir.content}).some(i=>i.severity==='error')){notices.push('Fidélité '+key+' non appliquée : contradiction avec la composition ou la lisibilité.');return;}
  current=derived;changes.push(key);
 }
 if(d.typography>=.5&&traits.typography&&!locks.typography)apply('typographie','/typography',next=>{
  const title=next.typography.find(x=>x.role==='headline');if(!title)return false;
  title.widthClass=traits.typography.widthClass;
  if(traits.typography.weight)title.weight=Math.round(mix(title.weight,traits.typography.weight,d.typography)/50)*50;
  return true;
 });
 if(d.palette>0&&!ir.constraints.strictPalette&&!locks.palette){
  const sample=(report?.measured?.paletteSample??[]).slice(0,10).map(x=>typeof x==='string'?x:x?.hex).filter(x=>HEX.test(x??''));
  if(sample.length>=2)apply('palette','/palette',next=>{
   const unique=[...new Set(sample.map(x=>x.toUpperCase()))], background=unique[0];
   const text=unique.slice(1).sort((a,b)=>contrast(background,b)-contrast(background,a))[0];
   if(!text)return false;
   const prev=next.palette.map(x=>x.hex);
   next.palette.forEach((c,i)=>{const picked=c.role==='background'?background:c.role==='text'?text:unique[i]??unique.at(-1);c.hex=colorMix(c.hex,picked,d.palette)});
   for(const t of next.typography){const idx=prev.findIndex(c=>c.toUpperCase()===t.color.toUpperCase());if(idx!==-1)t.color=next.palette[idx].hex;}
   return true;
  },'reference-measured');
 }
 if(d.effects>0&&traits.effects?.length&&!locks.effects)apply('effets','/opticalEffects',next=>{
  let changed=false;
  for(const e of next.opticalEffects){const observed=traits.effects.find(t=>t.type===e.type);if(!observed)continue;e.intensity=mix(e.intensity,observed.intensity,d.effects);e.opacity=mix(e.opacity,observed.intensity,d.effects*.7);const l=next.layerGraph.find(layer=>layer.effectIds.includes(e.id));if(l)l.opacity=e.opacity;changed=true;}
  return changed;
 });
 if(d.depth>0&&traits.depth)apply('profondeur','/depth',next=>{const plane=next.depth.find(p=>p.plane==='foreground');if(!plane)return false;plane.blur=mix(plane.blur,traits.depth.foregroundBlur,d.depth);return true});
 if(d.lighting>=.5&&traits.lighting&&!locks.lighting&&ir.photography.mode!=='preserve')apply('lumière','/lighting/type',next=>{next.lighting.type=traits.lighting.type;return true});
 if(d.photography>=.5&&traits.photography&&!locks.photography&&ir.photography.mode==='original')apply('cadrage','/photography/framing',next=>{next.photography.framing=traits.photography.framing;return true});
 if(d.mood>=.5&&traits.mood?.length&&!locks.mood)apply('ambiance','/visualStorytelling/mood',next=>{next.visualStorytelling.mood=[...new Set([...next.intent.emotion,...traits.mood])].slice(0,12);return true});
 return {ir:current,changes,notices};
}

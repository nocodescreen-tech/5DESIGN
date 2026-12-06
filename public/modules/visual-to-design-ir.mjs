import {mix,applyReferenceTraits} from './design-reference-fidelity.mjs';
import {cleanVisualStructure,VISUAL_ROLES} from './visual-structure.mjs';
import {deriveDesignIR} from './design-ir.mjs';
import {inspectDesignIR} from './design-ir-compiler.mjs';

const rank={low:0,medium:1,high:2};
const round=n=>Number(n.toFixed(6));
const relative=(b,c)=>({x:round(c.x+b.x*c.width),y:round(c.y+b.y*c.height),width:round(b.width*c.width),height:round(b.height*c.height)});
const area=b=>Math.max(0,b.width)*Math.max(0,b.height);
function intersect(a,b){
 const x=Math.max(a.x,b.x),y=Math.max(a.y,b.y);
 return {x,y,width:Math.min(a.x+a.width,b.x+b.width)-x,height:Math.min(a.y+a.height,b.y+b.height)-y};
}
const overlapRatio=(a,b)=>{const i=area(intersect(a,b));return i/(area(a)+area(b)-i||1);};
const unit={x:0,y:0,width:1,height:1};
const canonicalObject=x=>['stylus','phone','interface-strip','hand','game-controller','ledge','prop','other'].includes(x)?x:'prop';
function cropBounds(region,measured){
 if(region.zone==='global'&&!region.bounds)return unit;
 const b=region.bounds,w=measured?.width,h=measured?.height;
 if(!b||!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||!['x','y','width','height'].every(k=>Number.isInteger(b[k]))||Math.min(b.x,b.y)<0||Math.min(b.width,b.height)<1||b.x+b.width>w||b.y+b.height>h)return null;
 return {x:b.x/w,y:b.y/h,width:b.width/w,height:b.height/h};
}
export function collectVisualObservations(report){
 const out=[],occlusions=[];
 for(const region of (report?.regions??[]).slice(0,24)){
  const zone=typeof region?.zone==='string'&&/^[a-z][a-z0-9-]{0,45}$/.test(region.zone)?region.zone:null;
  if(!zone)continue;
  const crop=cropBounds(region,report.measured),{structure}=cleanVisualStructure(region.structure);
  if(!crop||!structure)continue;
  const aliases=new Set();
  for(const item of structure.elements){
   if(rank[item.confidence]<1)continue;
   // A regional cutout at the boundary cannot establish a full bounding box.
   if(zone!=='global'&&(item.box.x<.012||item.box.y<.012||item.box.x+item.box.width>.988||item.box.y+item.box.height>.988))continue;
   aliases.add(item.id);
   out.push({...item,zone,key:zone+':'+item.id,box:relative(item.box,crop)});
  }
  for(const mask of structure.occlusions)if(rank[mask.confidence]>=1&&aliases.has(mask.front)&&aliases.has(mask.back))occlusions.push({...mask,zone,front:zone+':'+mask.front,back:zone+':'+mask.back,box:relative(mask.box,crop)});
 }
 const candidates=out.sort((a,b)=>(b.zone==='global')-(a.zone==='global')||rank[b.confidence]-rank[a.confidence]||a.zone.localeCompare(b.zone,'en')||a.id.localeCompare(b.id,'en'));
 const keys=new Map(), kept=[];
 for(const item of candidates){
  const similar=kept.find(e=>e.role===item.role&&(!e.object||!item.object||e.object===item.object)&&overlapRatio(e.box,item.box)>=.61);
  // Never complete a global title with letters from a cropped copy.
  if(similar&&similar.zone!=='global'&&!similar.lines?.length&&item.lines?.length)similar.lines=item.lines;
  keys.set(item.key,similar?.key??item.key);
  if(!similar&&!(item.zone!=='global'&&['game-controller','ledge'].includes(item.object)&&kept.some(e=>e.zone==='global'&&e.object===item.object)))kept.push(item);
 }
 return {elements:kept.slice(0,64),occlusions:occlusions.map(o=>({...o,front:keys.get(o.front)??o.front,back:keys.get(o.back)??o.back}))};
}
function clearHeroMask(ir){
 const old=ir.occlusion.filter(o=>o.frontLayer==='subject'&&o.backLayer==='layer-headline');
 const ids=new Set(old.map(o=>o.maskId));
 ir.occlusion=ir.occlusion.filter(o=>!ids.has(o.maskId));
 ir.masks=ir.masks.filter(m=>!ids.has(m.id));
 for(const l of ir.layerGraph){
  l.maskIds=l.maskIds.filter(x=>!ids.has(x));
  if(l.id==='subject'){l.occludes=l.occludes.filter(x=>x!=='layer-headline');l.dependsOn=l.dependsOn.filter(x=>x!=='layer-headline')}
 }
 for(const t of ir.typography)if(ids.has(t.maskId))t.maskId='';
 for(const e of ir.spatialElements)if(e.id==='subject'||e.id==='headline')e.overlapRules=e.overlapRules.filter(x=>x!==(e.id==='subject'?'headline':'subject'));
}
function setObservedMask(ir,frontLayer,backLayer,frontBox,backBox,mapping,mask){
 if(!frontLayer||!backLayer||frontLayer.zIndex<=backLayer.zIndex||!mask)return false;
 const actualOverlap=intersect(frontBox,backBox);
 if(!area(actualOverlap))return false;
 let box=intersect(relative(mask.box,mapping),actualOverlap);
 const size=area(backBox), limit=ir.qualityRules.maxHeadlineOcclusion;
 if(box.width<.001||box.height<.001)return false;
 const typography=ir.typography.find(t=>t.elementId===backBox.id);
 if(!typography)return false;
 if(mask.line!==undefined){
  if(mask.line<1||mask.line>typography.lines)return false;
  const h=backBox.height/typography.lines;
  const row={x:backBox.x,y:backBox.y+(mask.line-1)*h,width:backBox.width,height:h};
  const clipped=intersect(box,row);
  if(area(clipped)/area(box)<.75||area(clipped)/area(row)>.42)return false;
  box=clipped;
 }
 if(area(box)/size>limit||box.width<.001||box.height<.001)return false;
 const prior=ir.occlusion.filter(o=>o.backLayer===backLayer.id).reduce((s,o)=>s+o.maxCoverage,0);
 const maxCoverage=round(area(box)/size);
 if(prior+maxCoverage>limit+.000001)return false;
 const id=frontLayer.id==='subject'?'visual-subject-mask':frontLayer.id+'-mask'+(mask.line?'-line-'+mask.line:'');
 const canvasBox=Object.fromEntries(Object.entries(box).map(([k,v])=>[k,round(v)]));
 ir.masks.push({id,fromLayer:frontLayer.id,toLayer:backLayer.id,type:mask.kind,area:canvasBox,maxCoverage,...(mask.line!==undefined?{line:mask.line}:{})});
 ir.occlusion.push({frontLayer:frontLayer.id,backLayer:backLayer.id,maskId:id,maxCoverage});
 if(!frontLayer.occludes.includes(backLayer.id))frontLayer.occludes.push(backLayer.id);if(!frontLayer.dependsOn.includes(backLayer.id))frontLayer.dependsOn.push(backLayer.id);frontLayer.maskIds.push(id);
 if(!frontBox.overlapRules.includes(backBox.id))frontBox.overlapRules.push(backBox.id);if(!backBox.overlapRules.includes(frontBox.id))backBox.overlapRules.push(frontBox.id);
 if(!typography.maskId)typography.maskId=id;
 ir.provenance.push({path:'/masks/'+id,source:'ai-estimate',detail:'Recouvrement proposé d’après '+mask.zone+'. Ce n’est pas un masque de pixels.'});
 return true;
}
export function referenceLineBreaks(text,lines){
 if(typeof text!=='string'||text.includes('\n')||!Array.isArray(lines)||lines.length<2||lines.length>12)return null;
 let offset=0;const cuts=[];
 for(const [i,chunk] of lines.entries()){
  const segment=typeof chunk==='string'?chunk.trim():'';
  if(!segment)return null;
  if(i>0){while(text[offset]===' '||text[offset]==='\t')offset++;if(offset>=text.length)return null;cuts.push(offset)}
  if(text.slice(offset,offset+segment.length).toLocaleLowerCase()!==segment.toLocaleLowerCase())return null;
  offset+=segment.length;
 }
 return text.slice(offset).trim()?null:cuts;
}
function insertion(ir,element,index,mapping,{underTitle=false}={}){
 const id='visual-decor-'+index,eb=relative(element.box,mapping),isForeground=element.role==='foreground',shadow=element.role==='contact-shadow';
 const titleZ=ir.layerGraph.find(l=>l.id==='layer-headline')?.zIndex??350;
 const z=underTitle?titleZ-20+index:shadow?320+index:isForeground?760+index:120+index;
 const group=isForeground&&!underTitle?'foreground':'midground';
 ir.spatialElements.push({id,type:shadow?'effect':'shape',role:shadow?'effect':'shape',...eb,anchor:'top-left',rotation:element.rotation??0,zIndex:z,alignment:'center',boundingBox:eb,...(element.object?{objectKind:canonicalObject(element.object)}:{}),safeArea:true,margins:0,visibleArea:1,overlapRules:[]});
 ir.layerGraph.push({id,type:shadow?'contact-shadow':isForeground?'foreground':'vector-shape',elementId:id,zIndex:z,group,dependsOn:['background'],effectIds:[],blend:shadow?'multiply':'normal',opacity:shadow?.25:1,maskIds:[],occludes:[]});
}
export function visualReportToDesignIR(base,report,{locks={}}={}){
 const observations=collectVisualObservations(report), notices=[];
 const evidenceSource=report?.reviewed?'creative-decision':'ai-estimate';
 if(!observations.elements.length&&!report?.regions?.some(r=>r?.structure?.traits))return {ir:base,applied:0,notices:['Aucune géométrie structurée exploitable. Les champs du projet sont conservés.']};
 if(inspectDesignIR(base).some(i=>i.severity==='error'))return {ir:base,applied:0,notices:['Corrige d’abord les conflits de la commande.']};
 let ir=structuredClone(base),applied=0;
 const mapping=base.canvas.safeArea;
 const weights=base.referencePolicy.id?base.referencePolicy.dimensions:{composition:1,layers:1};
 const compositionWeight=locks.composition?0:weights.composition;
 const layerWeight=locks.layers?0:weights.layers;
 const best=new Map(VISUAL_ROLES.map(role=>[role,observations.elements.find(x=>x.role===role)]));
 const realTitle=observations.elements.filter(x=>x.role==='headline').sort((a,b)=>(b.zone==='global')-(a.zone==='global')||area(b.box)-area(a.box))[0];
 if(realTitle)best.set('headline',realTitle);
 const itemByRole=role=>ir.spatialElements.find(e=>e.role===role);
 const hero=best.get('subject'),title=best.get('headline'),sub=best.get('subtitle');
 const put=(next,element,observation)=>{
  const proposed=relative(observation.box,mapping);
  Object.assign(element,Object.fromEntries(Object.keys(proposed).map(k=>[k,mix(element[k],proposed[k],compositionWeight)])));
  next.provenance.push({path:'/spatialElements/'+element.id,source:evidenceSource,detail:(report?.reviewed?'Cadre annoté après relecture visuelle.':'Cadre proposé d’après '+observation.zone+' ; certitude '+observation.confidence+'.')});
 };
 const tryNext=(candidate,amount)=>{
  const next=deriveDesignIR(candidate);
  if(inspectDesignIR(next,{expectedContent:base.content}).some(i=>i.severity==='error'))return false;
  ir=next;applied+=amount;return true;
 };
 const typeWeight=locks.typography?0:(weights.typography??1);
 if(typeWeight>=.5&&title?.lines?.length&&!ir.typography.find(t=>t.role==='headline')?.lineBreaks?.length){
  const next=structuredClone(ir), t=next.typography.find(x=>x.role==='headline');
  const exactCuts=t&&referenceLineBreaks(t.text,title.lines);
  // Copy the line count, not the wording, when adapting a reviewed/whole-image headline.
  const match=t&&title.zone==='global'&&title.lines.length===2&&/^\S+(\s+)\S/u.exec(t.text);
  const cuts=exactCuts||(match?[match[0].length-1]:null);
  if(cuts?.length){
   t.lineBreaks=cuts;t.lines=cuts.length+1;
   next.provenance.push({path:'/typography/'+t.id+'/lineBreaks',source:evidenceSource,detail:exactCuts?'Disposition en lignes observée ; les caractères du texte exact restent inchangés.':'Deux lignes adaptées au texte du projet, sans importer le texte de référence.'});
   if(!tryNext(next,1))notices.push('Les lignes de référence ne peuvent pas être appliquées à ce titre.');
  }else notices.push('Césures de référence non appliquées : les lignes observées ne correspondent pas au texte exact.');
 }
 function tryPlacement(useHero,useTitle){
  const next=structuredClone(ir),H=next.spatialElements.find(x=>x.role==='subject'),T=next.spatialElements.find(x=>x.role==='headline');
  let count=0;
  if(useHero&&H){put(next,H,hero);count++}
  if(useTitle&&T){put(next,T,title);count++}
  if(!count)return false;
  clearHeroMask(next);
  const overlap=H&&T&&area(intersect(H,T));
  if(overlap){
   const found=useHero&&useTitle&&observations.occlusions.find(o=>o.front===hero.key&&o.back===title.key);
   if(found&&layerWeight>=.5){
    if(!setObservedMask(next,next.layerGraph.find(l=>l.id==='subject'),next.layerGraph.find(l=>l.id==='layer-headline'),H,T,mapping,found))return false;
   }else if(useHero&&useTitle&&layerWeight>=.5&&hero.zone==='global'&&title.zone==='global'&&hero.order<title.order){
    // Global evidence explicitly places the portrait behind the title. A box
    // overlap here is not an occlusion of text. Keep the measured boxes.
    const layer=next.layerGraph.find(l=>l.id==='subject'),textLayer=next.layerGraph.find(l=>l.id==='layer-headline');
    layer.zIndex=textLayer.zIndex-40;H.zIndex=layer.zIndex;
    for(const [i,dep] of next.layerGraph.filter(l=>layer.dependsOn.includes(l.id)&&l.type==='contact-shadow'&&l.zIndex>=layer.zIndex).entries()){
     dep.zIndex=layer.zIndex-12+i;next.spatialElements.find(e=>e.id===dep.elementId).zIndex=dep.zIndex;
    }
   }else if(useTitle&&!useHero&&(hero?.object||observations.elements.some(e=>e.role==='foreground'&&e.object==='phone'))){
    // Refit only the generic, unmeasured hero placeholder; an observed hero is never moved silently.
    const right=mapping.x+mapping.width-(T.x+T.width)-.02;
    const bottom=mapping.y+mapping.height-(T.y+T.height)-.02;
    if(right>=.22){H.x=round(T.x+T.width+.02);H.width=round(Math.min(H.width,right));}
    else if(bottom>=.22){H.y=round(T.y+T.height+.02);H.height=round(Math.min(H.height,bottom));}
    else return false;
   }else return false;
  }
  return tryNext(next,count);
 }
 if(compositionWeight>0&&(hero||title)){
  if(!tryPlacement(!!hero,!!title)){
   const acceptedTitle=title&&tryPlacement(false,true);
   const acceptedHero=hero&&tryPlacement(true,false);
   if(!acceptedTitle||hero&&!acceptedHero)notices.push('Une partie des cadres sujet/titre a été ignorée : recouvrement non confirmé ou mise en page incompatible.');
  }
 }
 if(compositionWeight>0&&sub&&itemByRole('subtitle')){
  const next=structuredClone(ir),e=next.spatialElements.find(x=>x.role==='subtitle');
  put(next,e,sub);
  if(!tryNext(next,1))notices.push('Cadre du sous-titre ignoré : zone de lecture incompatible.');
 }
 const deco=(layerWeight>=.5?observations.elements:[]).filter(e=>['shape','contact-shadow','foreground'].includes(e.role)&&area(e.box)<.99).sort((a,b)=>Number(['game-controller','ledge','hand'].includes(b.object))-Number(['game-controller','ledge','hand'].includes(a.object))).slice(0,6);
 const occupied=ir.spatialElements.filter(e=>e.type==='text');
 for(const [i,e] of deco.entries()){
  const box=relative(e.box,mapping);
  if(e.role==='contact-shadow'&&ir.layerGraph.some(l=>l.type==='contact-shadow'))continue;
  const next=structuredClone(ir);
  const repeated=e.object&&next.spatialElements.some(x=>x.objectKind===canonicalObject(e.object)&&overlapRatio(x,box)>.88);
  if(repeated)continue;
  let suffix=i+1;while(next.spatialElements.some(x=>x.id==='visual-decor-'+suffix))suffix++;
  const underTitle=e.object==='ledge'&&title&&e.zone===title.zone&&e.order<title.order;
  insertion(next,e,suffix,mapping,{underTitle});
  const layerId='visual-decor-'+suffix;
  if(e.role==='foreground'&&!underTitle&&occupied.some(t=>area(intersect(box,t))/area(t)>.02)){
   const front=next.layerGraph.find(l=>l.id===layerId),frontBox=next.spatialElements.find(x=>x.id===layerId);
   const headline=next.spatialElements.find(x=>x.role==='headline');
   const hasOtherText=occupied.some(t=>t.role!=='headline'&&area(intersect(box,t))/area(t)>.02);
   const relations=title?observations.occlusions.filter(o=>o.front===e.key&&o.back===title.key):[];
   if(hasOtherText||!headline||!relations.length||!relations.every(relation=>setObservedMask(next,front,next.layerGraph.find(l=>l.id==='layer-headline'),frontBox,headline,mapping,relation))){
    notices.push('Premier plan ignoré près d’un texte prioritaire : aucun masque compatible confirmé.');continue;
   }
  }
  next.provenance.push({path:'/layerGraph/'+layerId,source:evidenceSource,detail:report?.reviewed?'Objet annoté après relecture visuelle.':'Plan proposé d’après '+e.zone+'.'});
  if(!tryNext(next,1))notices.push('Un élément secondaire n’a pas pu être intégré.');
 }
 if(applied){
  if(report?.reviewed)for(const p of ir.provenance.filter(p=>p.path.startsWith('/masks/')&&p.detail.startsWith('Recouvrement proposé')))Object.assign(p,{source:evidenceSource,detail:'Zone approximative annotée après relecture ; pas un masque de pixels.'});
  ir.uncertainty.push({path:'/spatialElements',level:'medium',reason:'Retouches dérivées des observations et reprojetées dans la marge de sécurité du format cible.'});
  if(hero&&itemByRole('subject')){
   const el=itemByRole('subject');
   ir.composition.focalPoint={x:round(el.x+el.width/2),y:round(el.y+el.height/2)};
  }
 }
 const traits=applyReferenceTraits(ir,report,{locks});
 return {ir:traits.ir,applied:applied+traits.changes.length,notices:[...new Set([...notices,...traits.notices])]};
}

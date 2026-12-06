// Direct canvas movements use the same normalized coordinates as DesignIR.
const full={x:0,y:0,width:1,height:1};
const round=n=>Number(n.toFixed(6));
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
export function designDragTarget(ir,id,dx,dy){
 const box=ir?.spatialElements.find(e=>e.id===id);
 if(!box||box.role==='background'||![dx,dy].every(Number.isFinite))return null;
 const safe=box.safeArea&&ir.qualityRules.checkSafeArea?ir.canvas.safeArea:full;
 if(box.width>safe.width||box.height>safe.height)return null;
 return {x:round(clamp(box.x+dx,safe.x,safe.x+safe.width-box.width)),y:round(clamp(box.y+dy,safe.y,safe.y+safe.height-box.height))};
}
function intersect(a,b){
 const x=Math.max(a.x,b.x),y=Math.max(a.y,b.y);
 return {x,y,width:Math.min(a.x+a.width,b.x+b.width)-x,height:Math.min(a.y+a.height,b.y+b.height)-y};
}
export function moveDesignElement(ir,id,target){
 const node=ir.spatialElements.find(x=>x.id===id),layer=ir.layerGraph.find(l=>l.elementId===id);
 if(!node||!layer||!target)return;
 const dx=target.x-node.x,dy=target.y-node.y;
 if(Math.abs(dx)<.000001&&Math.abs(dy)<.000001)return;
 Object.assign(node,target);Object.assign(node.boundingBox,target);
 const boxes=new Map(ir.layerGraph.map(l=>[l.id,ir.spatialElements.find(e=>e.id===l.elementId)]));
 const removed=new Set(),dropped=[];
 for(const mask of ir.masks){
  if(mask.fromLayer!==layer.id&&mask.toLayer!==layer.id)continue;
  const front=boxes.get(mask.fromLayer),back=boxes.get(mask.toLayer);
  if(!front||!back)continue;
  const sample=mask.fromLayer===layer.id?{...mask.area,x:mask.area.x+dx,y:mask.area.y+dy}:mask.area;
  let limit=intersect(front,back);
  if(mask.line!==undefined){
   const type=ir.typography.find(t=>t.elementId===back.id);
   if(type){const h=back.height/type.lines;limit=intersect(limit,{x:back.x,y:back.y+(mask.line-1)*h,width:back.width,height:h});}
  }
  const patch=(limit.width<=0||limit.height<=0)?null:intersect(sample,limit);
  if(!patch||patch.width<.001001||patch.height<.001001){removed.add(mask.id);dropped.push({front,back,mask});continue;}
  mask.area=Object.fromEntries(Object.entries(patch).map(([k,v])=>[k,round(v)]));
  if(ir.layerGraph.find(l=>l.id===mask.toLayer)?.type==='main-typography'){
   mask.maxCoverage=round(patch.width*patch.height/(back.width*back.height));
   const o=ir.occlusion.find(v=>v.maskId===mask.id);if(o)o.maxCoverage=mask.maxCoverage;
  }
 }
 if(!removed.size)return;
 ir.masks=ir.masks.filter(m=>!removed.has(m.id));
 ir.occlusion=ir.occlusion.filter(o=>!removed.has(o.maskId));
 for(const l of ir.layerGraph)l.maskIds=l.maskIds.filter(id=>!removed.has(id));
 for(const r of dropped){
  const {front,back,mask}=r;
  const f=ir.layerGraph.find(l=>l.id===mask.fromLayer);
  const remains=ir.occlusion.some(o=>o.frontLayer===mask.fromLayer&&o.backLayer===mask.toLayer);
  if(!remains){
   f.occludes=f.occludes.filter(id=>id!==mask.toLayer);
   front.overlapRules=front.overlapRules.filter(id=>id!==back.id);
   back.overlapRules=back.overlapRules.filter(id=>id!==front.id);
  }
 }
 for(const t of ir.typography)if(removed.has(t.maskId)){
  const to=ir.layerGraph.find(l=>l.elementId===t.elementId);
  t.maskId=ir.masks.find(m=>m.toLayer===to?.id)?.id??'';
 }
}

// Carry the manually edited layout across edits to existing brief text fields.
// Changes to the content structure (new or removed blocks) use the canonical
// fresh layout rather than copying absolute positions to unrelated blocks.
export function rebaseLiveText(previous,baseline){
 if(!previous||previous.project.command!==baseline.project.command||previous.content.length!==baseline.content.length)return null;
 const target=new Map(baseline.content.map(c=>[c.id,c]));
 if(previous.content.some(c=>target.get(c.id)?.role!==c.role))return null;
 const next=structuredClone(previous);
 next.content=structuredClone(baseline.content);
 for(const t of next.typography){
  const content=target.get(t.contentId);
  if(!content)return null;
  if(content.text!==t.text){
   t.text=content.text;
   if(t.lineBreaks?.length){delete t.lineBreaks;t.lines=baseline.typography.find(v=>v.contentId===t.contentId)?.lines??t.lines;}
  }
 }
 next.project.name=baseline.project.name;
 return next;
}

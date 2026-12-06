import {makeExactCanvas} from './design-ir.mjs';
const order=[
 ['inventory','Inventaire et textes'],['geometry','Géométrie et composition'],['typography','Typographie'],['palette','Palette'],
 ['lighting','Lumière et ombres'],['photography','Photographie'],['effects','Effets visuels'],['materials','Matières'],
 ['emotion','Émotion'],['layers','Calques probables'],['reconstruction','Reconstruction Photoshop'],['uncertainty','Incertitudes']
];
const labels=Object.fromEntries(order);
const validText=s=>typeof s==='string'&&s.trim().length>0;
export function briefFromLabReport(report){
 const canvas=makeExactCanvas(report?.measured?.width,report?.measured?.height);
 if(!canvas||!Array.isArray(report?.regions))throw Error('Ouvre un rapport d’analyse avec des dimensions mesurées.');
 const expected=report.plannedRegions??[],actual=report.regions.filter(x=>x&&typeof x.zone==='string');
 const planning=new Map(expected.map(x=>[x.id,x]));
 const zones=[...actual].sort((a,b)=>Number(b.zone==='global')-Number(a.zone==='global')).map(r=>{
  const plan=planning.get(r.zone);
  const fallback=plan&&{x:plan.x,y:plan.y,width:plan.w,height:plan.h};
  const b=r.bounds??fallback;
  return {id:r.zone,label:plan?.label??(r.zone==='global'?'Vue globale':r.zone),
   ...(b?{bounds:{x:b.x,y:b.y,width:b.width,height:b.height}}:{}),
   sections:Object.fromEntries(order.filter(([k])=>validText(r.sections?.[k])).map(([k])=>[k,r.sections[k]])),
   missingSections:[...new Set([...(r.missingSections??[]),...order.map(([k])=>k).filter(k=>!validText(r.sections?.[k]))])],
   ...(r.structure?{structure:r.structure}:{}),
   ...(r.diagnostics?.length?{diagnostics:r.diagnostics}:{})
  };
 });
 if(!zones.some(z=>Object.keys(z.sections).length))throw Error('Ce rapport ne contient pas d’observation à transférer.');
 const missingZones=expected.filter(p=>!zones.some(z=>z.id===p.id)).map(p=>p.label??p.id);
 const name=validText(report.title)?report.title:'Image du Labo';
 const palette=(report.measured.paletteSample??[]).filter(x=>/^#[a-f0-9]{6}$/i.test(x?.hex)&&Number.isFinite(x.sampleShare)).map(({hex,sampleShare})=>({hex,sampleShare}));
 const data={schema:'5design.source-report-brief/1',source:{reportId:report.id,fileName:name,mode:report.mode??'unknown',...(report.measured.sourceSha256?{sha256:report.measured.sourceSha256}:{})},canvas,measurements:{paletteSample:palette},coverage:{...(report.coverage??{}),missingZones},zones,errors:Array.isArray(report.errors)?report.errors:[]};
 const lines=[
  'BRIEF D’ANALYSE VISUELLE · RAPPORT SOURCE',
  'Image analysée : '+name.replace(/[\r\n]/g,' '),
  'Format natif : '+canvas.width+' × '+canvas.height+' px ('+canvas.ratio+').',
  'Consigne : se référer à cette image uniquement. Les notes ci-dessous sont des observations, pas du texte à imprimer. Contrôler les citations, détails et chevauchements sur l’original. Ne pas compléter ce qui est incertain ou contradictoire.',
  ...(palette.length?['','PALETTE MESURÉE (échantillon de pixels)',...palette.map(x=>'- '+x.hex+' : '+x.sampleShare+' %')]:[]),
  ...zones.flatMap(z=>['','## '+z.label+(z.bounds?' · x '+z.bounds.x+', y '+z.bounds.y+', '+z.bounds.width+' × '+z.bounds.height+' px':''),
   ...Object.entries(z.sections).flatMap(([k,v])=>[labels[k]+' :',v]),
   ...(z.missingSections.length?['Rubriques manquantes : '+z.missingSections.map(k=>labels[k]??k).join(', ')+'.']:[])
  ]),
  ...(missingZones.length?['','Zones non analysées : '+missingZones.join(', ')+'.']:[]),
  ...data.errors.map(e=>'Zone '+e.zone+' : '+e.error),
  '','Pour générer un visuel, joindre aussi l’image originale. Aucun calque Photoshop n’a été récupéré.'
 ];
 return {data,brief:lines.join('\n'),json:JSON.stringify(data,null,2)};
}

import {cleanSourceLayout,printSourceBrief} from './source-layout.mjs';
import {textLayout} from './design-text-layout.mjs';
import {schemaIssues} from './design-ir-schema.mjs';
import {contrast,deriveDesignIR,normalizeCanvas,makeExactCanvas} from './design-ir.mjs';

const code=(name,severity,message,path)=>({code:name,severity,message,path});
const bbox=e=>({x:e.x,y:e.y,width:e.width,height:e.height});
const area=e=>e.width*e.height;
const overlap=(a,b)=>Math.max(0,Math.min(a.x+a.width,b.x+b.width)-Math.max(a.x,b.x))*Math.max(0,Math.min(a.y+a.height,b.y+b.height)-Math.max(a.y,b.y));
const contained=(r,b)=>r.x>=b.x-1e-5&&r.y>=b.y-1e-5&&r.x+r.width<=b.x+b.width+1e-5&&r.y+r.height<=b.y+b.height+1e-5;
export function inspectDesignIR(ir,{expectedContent}={}){
 const errors=schemaIssues(ir);
 if(errors.length)return errors;
 const add=(n,s,m,p)=>errors.push(code(n,s,m,p));
 const bad=(n,m,p)=>add(n,'error',m,p);
 const warn=(n,m,p)=>add(n,'warning',m,p);
 function index(list,label){const m=new Map();for(const item of list){if(m.has(item.id))bad('duplicate-id','Identifiant dupliqué : '+item.id,label);m.set(item.id,item)}return m}
 const elements=index(ir.spatialElements,'/spatialElements'), texts=index(ir.typography,'/typography'), layers=index(ir.layerGraph,'/layerGraph'), masks=index(ir.masks,'/masks'), effects=index(ir.opticalEffects,'/opticalEffects'), contents=index(ir.content,'/content');
 const exact=ir.sourceArtwork;
 if(ir.sourceReconstruction){
  const original=ir.sourceReconstruction,checked=cleanSourceLayout(original);
  if(!exact||!checked||checked.blocks.length!==original.blocks.length||checked.relations.length!==original.relations.length||checked.blocks.some((b,i)=>b.text!==original.blocks[i].text))bad('source-reconstruction','Le relevé doit être lié à l’image originale et contenir uniquement des blocs valides.','/sourceReconstruction');
 }
 const frame=exact?makeExactCanvas(ir.canvas.width,ir.canvas.height):normalizeCanvas(ir.canvas.ratio), full={x:0,y:0,width:1,height:1};
 if(exact){
  const e=elements.get(exact.elementId), layer=[...layers.values()][0];
  if(!frame||frame.ratio!==ir.canvas.ratio||ir.referencePolicy.sourceSize.width!==ir.canvas.width||ir.referencePolicy.sourceSize.height!==ir.canvas.height||ir.referencePolicy.mode!=='authorized-reproduction')bad('original-frame','Le canevas doit garder les dimensions de l’original.','/canvas');
  if(!e||e.type!=='photo'||!contained(full,bbox(e))||e.rotation!==0||e.visibleArea!==1||elements.size!==1||layers.size!==1||layer.elementId!==e.id||layer.opacity!==1||layer.blend!=='normal'||ir.content.length||ir.typography.length||ir.masks.length||ir.opticalEffects.length||ir.photography.mode!=='preserve')bad('original-layer','L’original doit rester l’unique calque intégral, sans transformation, retouche ni texte recréé.','/sourceArtwork');
 }
 if(!frame||(/^[0-9]/.test(ir.canvas.ratio)?frame.width*ir.canvas.height!==frame.height*ir.canvas.width:Math.abs(frame.width/frame.height-ir.canvas.width/ir.canvas.height)>.001))bad('ratio-conflict','Dimensions incohérentes avec le ratio déclaré.','/canvas');
 if(ir.referencePolicy.mode==='authorized-reproduction'&&(!ir.referencePolicy.id||!ir.referencePolicy.authorizationConfirmed))bad('reference-conflict','Reproduction non confirmée.','/referencePolicy');
 if(!contained(ir.canvas.safeArea,full))bad('safe-area','Zone sûre hors du canevas.','/canvas/safeArea');
 if(Math.abs(ir.palette.reduce((a,c)=>a+c.weight,0)-1)>.002)bad('palette-distribution','Les poids de palette doivent totaliser 100 %.','/palette');
 if(!elements.has(ir.visualStorytelling.focus))bad('missing-focus','Point focal sans élément.','/visualStorytelling');
 if(new Set(ir.depth.map(x=>x.plane)).size!==6)bad('depth','Chaque plan doit apparaître exactement une fois.','/depth');
 if(ir.depth.find(x=>x.plane==='subject')?.blur>.15)warn('effect-conflict','Le plan sujet doit rester net.','/depth');
 for(const x of ir.constraints.conflicts)add(x.code,x.severity,x.resolution,'/constraints/conflicts');
 const layersByElement=new Map();
 for(const [id,l] of layers){
  const e=elements.get(l.elementId);
  if(!e)bad('layer-reference','Calque sans élément : '+id,'/layerGraph');
  else if(e.zIndex!==l.zIndex)bad('layer-order','Ordre incohérent pour '+id,'/layerGraph');
  if(layersByElement.has(l.elementId))bad('layer-reference','Élément associé à plusieurs calques : '+l.elementId,'/layerGraph');layersByElement.set(l.elementId,l);
  for(const dep of l.dependsOn){if(!layers.has(dep))bad('layer-reference','Dépendance manquante : '+dep,'/layerGraph');else if(layers.get(dep).zIndex>=l.zIndex)bad('layer-order','Le calque '+id+' doit être devant '+dep,'/layerGraph')}
  for(const m of l.maskIds)if(!masks.has(m)||masks.get(m).fromLayer!==id)bad('missing-mask','Masque absent ou rattaché au mauvais calque : '+m,'/layerGraph');
  for(const ef of l.effectIds)if(!effects.has(ef))bad('missing-effect','Effet absent : '+ef,'/layerGraph');
  for(const occ of l.occludes)if(!ir.occlusion.some(o=>o.frontLayer===id&&o.backLayer===occ))bad('missing-occlusion','Occultation non décrite pour '+id,'/layerGraph');
 }
 const seen=new Set(), visiting=new Set();
 function check(id){if(visiting.has(id)){bad('layer-cycle','Cycle de dépendances autour de '+id,'/layerGraph');return}
  if(seen.has(id)||!layers.has(id))return;visiting.add(id);for(const d of layers.get(id).dependsOn)check(d);visiting.delete(id);seen.add(id)}
 for(const id of layers.keys())check(id);
 for(const [id,e] of elements){
  if(!layersByElement.has(id))bad('layer-reference','Élément sans calque : '+id,'/spatialElements');
  if(!contained(bbox(e),full))bad('outside-canvas','Élément hors canevas : '+id,'/spatialElements');
  if(e.safeArea&&ir.qualityRules.checkSafeArea&&!contained(bbox(e),ir.canvas.safeArea))bad('safe-area','Élément hors zone sûre : '+id,'/spatialElements');
  if(Object.entries(bbox(e)).some(([k,v])=>Math.abs(e.boundingBox[k]-v)>1e-5))bad('bounding-box','Cadre incohérent : '+id,'/spatialElements');
  for(const x of e.overlapRules)if(!elements.has(x)||x===id)bad('overlap-reference','Recouvrement sans cible : '+x,'/spatialElements');
 }
 const mappings=new Map(), bg=ir.palette[0].hex, order=ir.composition.readingOrder;
 for(const m of ir.contentMapping){if(mappings.has(m.contentId)||!contents.has(m.contentId)||!elements.has(m.elementId))bad('content-mapping','Correspondance texte–élément invalide.','/contentMapping');mappings.set(m.contentId,m.elementId)}
 for(const c of contents.values()){
  if(!texts.size||![...texts.values()].some(t=>t.contentId===c.id)||!mappings.has(c.id))bad('content-mapping','Texte sans élément typographique : '+c.id,'/contentMapping');
  if(!ir.constraints.allowInventedDetails&&['price','contact','date','location','offer','link'].includes(c.role)&&c.source!=='user')bad('invented-content','Information non fournie : '+c.role,'/content');
  if(ir.intent.kind==='greeting'&&['price','offer'].includes(c.role)&&!ir.constraints.allowCommercialCTA)bad('intent-conflict','Une salutation ne contient pas de promotion implicite.','/content');
 }
 if(expectedContent)for(const c of expectedContent.filter(x=>x.exact))if(!contents.has(c.id)||contents.get(c.id).text!==c.text)bad('exact-text','Texte utilisateur modifié ou supprimé : '+c.id,'/content');
 for(const t of texts.values()){
  const e=elements.get(t.elementId),c=contents.get(t.contentId);
  if(!e||e.type!=='text'||!c||mappings.get(t.contentId)!==t.elementId||!order.includes(t.elementId))bad('typography-reference','Correspondance typographique incomplète : '+t.id,'/typography');
  if(c?.exact&&(c.text!==t.text||t.transformation!=='none'))bad('exact-text','Le texte exact ne peut pas être changé : '+t.id,'/typography');
  if(t.lineBreaks?.length){
   const layout=textLayout(t.text,t.lineBreaks);
   if(layout.error||layout.lines.length!==t.lines)bad('type-line-layout',layout.error??'Le nombre de lignes ne correspond pas aux sauts imposés : '+t.id,'/typography/'+t.id+'/lineBreaks');
  }
  if(ir.constraints.strictPalette&&!ir.palette.some(p=>p.hex.toUpperCase()===t.color.toUpperCase()))bad('palette-conflict','Couleur hors palette imposée : '+t.id,'/typography');
  const ratio=contrast(bg,t.color);
  if(ratio<ir.qualityRules.minTextContrast)bad('text-contrast','Contraste insuffisant '+ratio.toFixed(2)+':1 pour '+t.id+' (sur fond de référence).','/typography');
  if(t.pixelSize<Math.max(10,ir.canvas.height*.012))warn('type-fit','Texte estimé petit à l’écran : '+t.id,'/typography');
  if(t.maskId&&!masks.has(t.maskId))bad('missing-mask','Masque typographique introuvable : '+t.maskId,'/typography');
  if(e)for(const o of elements.values())if(o.type==='text'&&o.id>e.id&&overlap(e,o)>.000005&&!e.overlapRules.includes(o.id))bad('text-overlap','Deux zones de texte se chevauchent : '+e.id+' et '+o.id,'/typography');
 }
 if(new Set(order).size!==order.length||order.some(id=>elements.get(id)?.type!=='text'))bad('reading-order','Ordre de lecture invalide.','/composition');
 for(const m of masks.values()){
  const f=layers.get(m.fromLayer),b=layers.get(m.toLayer);
  if(!f||!b||f.zIndex<=b.zIndex)bad('mask-order','Masque à relation de calques invalide : '+m.id,'/masks');
  if(!contained(m.area,full))bad('mask-bounds','Zone de masque hors canevas : '+m.id,'/masks');
 }
 const headlineCoverage=new Map();
 for(const o of ir.occlusion){
  const f=layers.get(o.frontLayer),b=layers.get(o.backLayer),m=masks.get(o.maskId);
  const fE=elements.get(f?.elementId), bE=elements.get(b?.elementId);
  if(!f||!b||!m||f.zIndex<=b.zIndex||m.fromLayer!==o.frontLayer||m.toLayer!==o.backLayer||!f.maskIds.includes(o.maskId)||!f.occludes.includes(o.backLayer)||!fE?.overlapRules.includes(bE?.id)){bad('occlusion-order','Relation d’occultation invalide.','/occlusion');continue}
  if(m.line!==undefined){
   const type=[...texts.values()].find(x=>x.elementId===b.elementId);
   if(!type||m.line>type.lines)bad('mask-line','Le masque ne désigne pas une ligne de texte existante.','/occlusion');
   else{
    const height=bE.height/type.lines;
    const row={x:bE.x,y:bE.y+(m.line-1)*height,width:bE.width,height};
    if(overlap(m.area,row)<.84*area(m.area)||area(m.area)>.42*area(row))bad('mask-line','La zone ne correspond pas à une occultation limitée de la ligne indiquée.','/occlusion');
   }
  }
  if(b.type==='main-typography'&&fE&&bE){
   if(!overlap(fE,bE)||!contained(m.area,fE)||!contained(m.area,bE))bad('occlusion-geometry','Le masque doit être dans l’intersection sujet–titre.','/occlusion');
   const amount=(headlineCoverage.get(b.id)??0)+Math.max(o.maxCoverage,m.maxCoverage,overlap(m.area,bE)/area(bE));
   headlineCoverage.set(b.id,amount);if(amount>ir.qualityRules.maxHeadlineOcclusion+1e-5)bad('headline-occlusion','Part masquée cumulée du titre trop importante.','/occlusion');
  }
 }
 return errors;
}
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const pc=n=>+(n*100).toFixed(2);
const sorted=ir=>[...ir.layerGraph].sort((a,b)=>a.zIndex-b.zIndex||a.id.localeCompare(b.id,'en'));
export function schematicSVG(ir){
 const {width:w,height:h}=ir.canvas, elements=new Map(ir.spatialElements.map(e=>[e.id,e])),bg=ir.palette[0].hex,fg=ir.palette.find(x=>x.role==='text')?.hex??ir.palette[1].hex;
 const textByElement=new Map(ir.typography.map(t=>[t.elementId,t]));
 const boxes=sorted(ir).filter(l=>!['background','finishing','optical-effect'].includes(l.type)).map(l=>{
  const {x,y,width,height,rotation,role}=elements.get(l.elementId),px=x*w,py=y*h,pw=width*w,ph=height*h;
  const t=textByElement.get(l.elementId);
  const lines=t?.lineBreaks?.length ? textLayout(t.text,t.lineBreaks).lines : null;
  const presentation=lines ? (()=>{const x=t.alignment==='left'?px+8:t.alignment==='right'?px+pw-8:px+pw/2, anchor=t.alignment==='left'?'start':t.alignment==='right'?'end':'middle';
   return '<text xml:space="preserve" text-anchor="'+anchor+'" fill="'+t.color+'" font-family="sans-serif" font-size="'+t.pixelSize+'" font-weight="'+t.weight+'" letter-spacing="'+(t.tracking*t.pixelSize)+'">'+lines.map((line,i)=>'<tspan x="'+x+'" y="'+(py+t.pixelSize+i*t.pixelSize*t.leading)+'">'+esc(line)+'</tspan>').join('')+'</text>';
  })() : '<text x="'+(px+8)+'" y="'+(py+22)+'" fill="'+fg+'" font-family="sans-serif" font-size="20">'+esc(role)+'</text>';
  return '<g transform="rotate('+rotation+' '+(px+pw/2)+' '+(py+ph/2)+')"><rect x="'+px+'" y="'+py+'" width="'+pw+'" height="'+ph+'" fill="'+fg+'" fill-opacity=".08" stroke="'+fg+'" stroke-width="2"/>'+presentation+'</g>';
 });
 return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+w+' '+h+'" role="img"><title>Maquette structurelle DesignIR</title><rect width="'+w+'" height="'+h+'" fill="'+bg+'"/>'+boxes.join('')+'</svg>';
}
const safeHeading=s=>String(s).replace(/[\r\n\u2028\u2029]+/g,' ').trim();
export function compileDesignIR(ir,options={}){
 const issues=inspectDesignIR(ir,options), valid=!issues.some(i=>i.severity==='error');
 if(!valid)return {valid,issues,outputs:null};
 if(ir.sourceArtwork){
  if(ir.sourceReconstruction){const brief=printSourceBrief(ir);return {valid,issues,outputs:{brief,command:brief,json:JSON.stringify(ir,null,2)}};}
  const {width,height,ratio}=ir.canvas,{fileName,sha256}=ir.sourceArtwork;
  const brief=['BRIEF · REPRODUCTION À L’IDENTIQUE','Source jointe : '+fileName.replace(/[\r\n]/g,' '),'Canevas natif : '+width+' × '+height+' px ('+ratio+').','Placer l’image originale sur un seul calque, à x=0, y=0 et à 100 %. Exporter le fichier source sans le régénérer ni le recomprimer.','Garder tous les pixels, textes, logos, informations et superpositions visibles. Aucun recadrage, ajout, traduction, effet ou retouche. Le rapport d’analyse guide la lecture ; il ne remplace pas le fichier.','SHA-256 : '+sha256].join('\n');
  return {valid,issues,outputs:{brief,json:JSON.stringify(ir,null,2)}};
 }
 const layers=sorted(ir);
 const objectNames={'game-controller':'manette de jeu','ledge':'panneau / rebord','hand':'main'};
 const layerNames=Object.fromEntries(layers.map(l=>{const o=ir.spatialElements.find(e=>e.id===l.elementId)?.objectKind;return [l.id,(objectNames[o]?objectNames[o]+' ('+l.id+')':l.id)];}));
 const hasLedge=ir.spatialElements.some(e=>e.objectKind==='ledge');
 const specs={
  texts:ir.typography.map(t=>'« '+JSON.stringify(t.text)+' » ; rôle '+t.role+' ; '+t.family+' / '+t.widthClass+' ; graisse '+t.weight+' ; '+t.pixelSize+' px indicatifs ; '+t.lines+' ligne(s) ; approche '+t.tracking+' em ; interligne '+t.leading+' ; '+t.color+' ; '+t.alignment+'.'+(t.lineBreaks?.length?' Retours de composition obligatoires, sans modifier le texte source : '+textLayout(t.text,t.lineBreaks).lines.map((line,i)=>'ligne '+(i+1)+' '+JSON.stringify(line)).join(' ; ')+'.':'')),
  spatial:ir.spatialElements.filter(e=>e.type!=='effect'&&e.type!=='background').map(e=>e.role+(e.objectKind?' ['+e.objectKind+(objectNames[e.objectKind]?' : '+objectNames[e.objectKind]:'')+']':'')+' : x '+pc(e.x)+' %, y '+pc(e.y)+' %, largeur '+pc(e.width)+' %, hauteur '+pc(e.height)+' %, rotation '+e.rotation+'°'),
  effects:ir.opticalEffects.map(e=>e.type+' : '+e.plane+', x '+pc(e.position.x)+' %, y '+pc(e.position.y)+' %, étendue '+pc(e.extent)+' %, intensité '+pc(e.intensity)+' %, opacité '+pc(e.opacity)+' %, '+e.blend+', '+e.direction+'°, '+e.color+' ('+e.purpose+')'),
  optical:ir.depth.map(p=>p.plane+' : netteté '+pc(p.sharpness)+' %, flou '+pc(p.blur)+' %, contraste '+pc(p.contrast)+' %, saturation '+pc(p.saturation)+' %'),
  occlusion:ir.occlusion.map(o=>layerNames[o.frontLayer]+' devant '+layerNames[o.backLayer]+' par masque '+maskspec(ir,o.maskId)+' ; maximum '+pc(o.maxCoverage)+' % du titre.'),
 };
 const palette=ir.palette.map(c=>c.hex+' ('+c.role+', '+pc(c.weight)+' %)').join(', ');
 const p=ir.photography,l=ir.lighting;
 const photo=p.mode==='none'?'Photo : aucune.':p.mode==='preserve'?'Photo : conserver la source autorisée ; ne pas modifier l’identité, la prise de vue ou la lumière de l’image originale.':[
  'Photo : '+p.subject+' · '+p.pose+' · '+p.expression+' · '+p.framing+' · '+p.angle,
  'focale '+p.focalLengthMm+' mm et ouverture f/'+p.aperture+' indicatives',
  'détourage '+p.edgeTreatment,
  ...(p.skinTexture==='natural'?['texture de peau naturelle']:[]),
  ...(p.wardrobe?['tenue fournie : '+JSON.stringify(p.wardrobe)]:[]),...(p.accessories.length?['accessoires fournis : '+JSON.stringify(p.accessories)]:[])
 ].join(' ; ')+'.';
 const light='Lumière'+(p.mode==='preserve'?' du décor uniquement':'')+' : '+l.type+' ; x '+pc(l.position.x)+' %, y '+pc(l.position.y)+' %, '+l.temperatureK+' K indicatifs ; douceur '+pc(l.softness)+' %, remplissage '+pc(l.fill)+' %, contre-jour '+pc(l.rim)+' %.';
 const materials=ir.materials.map(m=>m.type+' (rugosité '+pc(m.roughness)+' %, reflets '+pc(m.reflection)+' %)');
 const brief=['Intent : '+ir.intent.kind+'. '+ir.intent.emotion.join(', ')+'.',...(ir.visualStorytelling.mood.join(',')!==ir.intent.emotion.join(',')?['Ambiance visuelle : '+ir.visualStorytelling.mood.join(', ')+'.']:[]),'Direction : '+ir.artDirection.classification+' ; organisation '+ir.composition.strategy+' ; grille '+ir.composition.grid.columns+' × '+ir.composition.grid.rows+'.','Palette : '+palette+'.',photo,light,...(materials.length?['Matières indicatives : '+materials.join(', ')+'.']:[]),'Textes à imprimer, aucun autre :',...(specs.texts.length?specs.texts:['Aucun fourni.']),'Composition (coordonnées estimées) :',...specs.spatial,...(hasLedge?['Ordre de montage du fond vers l’avant : '+layers.filter(l=>['background','subject','main-typography','foreground'].includes(l.type)).map(l=>layerNames[l.id]).join(' → ')+'.']:[]),...specs.occlusion,...specs.effects].join('\n');
 const language=ir.project.language;
 const natural=['Affiche '+ir.canvas.ratio+' ; texte en '+language+'.',brief,'Garder le sujet net et respecter les zones de sécurité. N’imprimer ni explications ni informations absentes.'].join('\n');
 const command=['/'+ir.project.command,'--engine design-ir-'+ir.schemaVersion,'--format '+ir.canvas.ratio,'--language '+language,'--quality '+ir.project.quality,'--intent '+ir.intent.kind,'--style '+safeHeading(ir.artDirection.style),'--support '+ir.project.support,...(ir.referencePolicy.id?['--reference '+safeHeading(ir.referencePolicy.id)]:[]),'--palette '+ir.palette.map(x=>x.hex).join(', '),...(ir.opticalEffects.length?['--overlays '+ir.opticalEffects.map(x=>x.type).join(', ')]:[]),'',brief,'Plans (estimations) :',...specs.optical,'Préserver les textes exacts ; ne pas imprimer les instructions ni ajouter de données absentes.'].join('\n');
 const photoshop=['Maquette Photoshop '+ir.canvas.ratio+' ('+ir.canvas.width+' × '+ir.canvas.height+' px). Ordre du fond vers l’avant :',...layers.map(l=>l.zIndex+' · '+l.type+' · '+l.id+' · '+l.group+' · '+l.blend+' · opacité '+pc(l.opacity)+' %'+(l.dependsOn.length?' · dépend de '+l.dependsOn.join(', '):'')),...(specs.texts.length?['Composition du texte ; le contenu source reste exact :',...specs.texts]:[]),...specs.spatial,...specs.occlusion,...specs.effects,'Les masques sont des intentions structurelles, pas des calques extraits.'].join('\n');
 return {valid,issues,outputs:{command,natural,brief,photoshop,json:JSON.stringify(ir,null,2),svg:schematicSVG(ir)}};
}
function maskspec(ir,id){const {type,area,line}=ir.masks.find(x=>x.id===id);return type+(line?' sur la ligne '+line:'')+' à '+pc(area.x)+' %, '+pc(area.y)+' % ('+pc(area.width)+' % × '+pc(area.height)+' %)'}
export function reconcileDesignIR(input,options={}){
 const before=inspectDesignIR(input,options);
 if(before.some(i=>i.code==='schema'))return {ir:input,...compileDesignIR(input,options),repairs:[]};
 const ir=deriveDesignIR(input);
 const repairs=[];
 if(before.some(i=>i.code==='bounding-box'||i.code==='layer-order'))repairs.push('Champs géométriques dérivés et références d’ordre recalculés.');
 if(ir.qualityRules.maxRepairs){
  for(const t of ir.typography){
   const bg=ir.palette[0].hex;
   if(contrast(bg,t.color)>=ir.qualityRules.minTextContrast)continue;
   const compatible=ir.palette.slice(1).filter(p=>contrast(bg,p.hex)>=ir.qualityRules.minTextContrast);
   if(compatible.length&&options.allowColorRepair===true){t.color=compatible[0].hex;repairs.push('Couleur de '+t.id+' corrigée dans la palette existante.')}
  }
 }
 const result=deriveDesignIR(ir);
 return {ir:result,...compileDesignIR(result,options),repairs};
}

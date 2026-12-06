import {textLayout} from './design-text-layout.mjs';
import {resolveBriefSemantics} from './design-brief-semantics.mjs';
import {buildPhotographyDirection} from './design-photography.mjs';
import {dimensions,schemaIssues} from './design-ir-schema.mjs';
import {optionsFor,activeFields,kindFor,visualDirection,creativeProfile,EFFECTS} from '../engine.mjs';

const PALETTES={light:['#F8F2E7','#442513','#1469CE','#FF792B'],dark:['#132E40','#F5EFE4','#70A9EF','#FF792B']};
const PLANES=['background','far-midground','midground','subject','foreground','finishing'];
const DEFAULT_MIN=4.5;
export const V11_FIELDS=Object.freeze({
 'Occasion / titre':'headline','Événement / produit':'headline','Événement':'headline','Message principal':'copy','Message secondaire':'subtitle','Signature / marque (facultative)':'signature','Informations complémentaires':'details','Nom / organisateur':'organizer','Date et heure':'date','Lieu':'location','Prix et devise':'price','Contacts et réseaux':'contact','Lien / inscription (facultatif)':'link','Bénéfice / offre':'offer'
});
const MODES=['authorized-reproduction','adaptation','inspiration','reinterpretation'];
const round=(n,p=5)=>+n.toFixed(p);
const safe=(x,d=0)=>Number.isFinite(x)?x:d;
const rect=(x,y,width,height)=>({x,y,width,height});
const intersects=(a,b)=>Math.max(0,Math.min(a.x+a.width,b.x+b.width)-Math.max(a.x,b.x))*Math.max(0,Math.min(a.y+a.height,b.y+b.height)-Math.max(a.y,b.y));
const within=(a,b,t=.0001)=>a.x>=b.x-t&&a.y>=b.y-t&&a.x+a.width<=b.x+b.width+t&&a.y+a.height<=b.y+b.height+t;
const HEX=/^#[a-f0-9]{6}$/i;
const SAFE_ID=/^[a-z][a-z0-9-]{0,95}$/;
const HEXES=s=>Array.isArray(s)?s:typeof s==='string'?s.split(/[,\s]+/).filter(Boolean):[];
const DEFAULTRAT='9:16';
const ISSUE=(code,severity,message,path)=>({code,severity,message,path});
function gcd(a,b){return b?gcd(b,a%b):a}
export function makeExactCanvas(width,height){
 if(![width,height].every(n=>Number.isInteger(n)&&n>=1&&n<=32768))return null;
 const g=gcd(width,height);
 return {ratio:width/g+':'+height/g,width,height,unit:'px',safeArea:rect(0,0,1,1)};
}
export function normalizeCanvas(format) {
 if(format==='A4'||format==='A3')return {ratio:format,width:format==='A4'?2480:3508,height:format==='A4'?3508:4961,unit:'px',safeArea:rect(.06,.04,.88,.92)};
 if(typeof format!=='string'||!/^\d{1,4}:\d{1,4}$/.test(format))return null;
 let [w,h]=format.split(':').map(Number);
 if(!w||!h||Math.max(w,h)/Math.min(w,h)>4)return null;
 const g=gcd(w,h);w/=g;h/=g;
 const k=Math.max(1,Math.round(1920/Math.max(w,h)));
 return {ratio:w+':'+h,width:w*k,height:h*k,unit:'px',safeArea:rect(.06,.04,.88,.92)};
}
export function contrast(a,b){
 const lum=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255).map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4).reduce((s,c,i)=>s+c*[.2126,.7152,.0722][i],0);
 const [x,y]=[lum(a),lum(b)].sort((x,y)=>y-x);
 return (x+.05)/(y+.05);
}
function classification(command,intent) {
 if(intent==='greeting')return 'editorial-greeting';
 if(/product|restaurant|discount|business/.test(command))return 'product-hero';
 if(/church|award|wedding|graduat/.test(command))return 'formal-event';
 if(intent==='event')return 'live-event';
 return intent==='commercial'?'editorial-commercial':'graphic-editorial';
}
function effectData(type,palette,i){
 let purpose='shape',plane='midground',position={x:.8,y:.72},intensity=.27,blend='normal',extent=.2;
 if(/grain|noise|halftone/.test(type)){purpose='texture';plane='finishing';position={x:.5,y:.5};intensity=.12;extent=1;blend='soft-light'}
 else if(/contact-shadow|shadow/.test(type)){purpose='separation';plane='midground';position={x:.5,y:.87};intensity=.32;extent=.36;blend='multiply'}
 else if(/prism|caustic|aberration|flare|leak|blur|bokeh/.test(type)){purpose='optics';plane='foreground';position={x:.94,y:.74};intensity=.23;extent=.16;blend='screen'}
 else if(/light|ray/.test(type)){purpose='light';plane='background';position={x:.76,y:.18};intensity=.32;extent=.65;blend='screen'}
 else if(/paper|foil|matte|velvet|gloss|emboss|glass/.test(type)){purpose='material';plane='midground';intensity=.23}
 else if(/color|gradient/.test(type)){purpose='color';plane='finishing';intensity=.2}
 return {id:'effect-'+(i+1),type,plane,position,intensity,color:palette[purpose==='separation'?1:palette.length-1].hex,extent,direction:purpose==='separation'?35:-25,blend,opacity:intensity,purpose};
}
function widthGuess(value){
 const s=String(value??'').toLowerCase();
 const widths=[[/ultra[ -]?(?:wide|large)/,'ultra-wide'],[/ultra[ -]?(?:condens|étroit)/,'ultra-condensed'],[/extended|extra[ -]?wide|étendu/,'extended'],[/\bcondensed\b|condensée/,'condensed']];
 const matches=widths.filter(([re])=>re.test(s)).map(x=>x[1]);
 return [...new Set(matches.filter(x=>x!=='condensed'||!matches.includes('ultra-condensed')))];
}
function colorsFor(candidate,tone,target,weights,issues){
 const set=[...new Set(candidate.filter(x=>typeof x==='string'&&HEX.test(x)).map(x=>x.toUpperCase()))].slice(0,12);
 const c=set.length>=2?set:PALETTES[tone==='dark'?'dark':'light'];
 const bg=c[0], best=c.slice(1).reduce((a,b)=>contrast(bg,b)>contrast(bg,a)?b:a);
 const fg=contrast(bg,c[1])>=target?c[1]:best;
 if(fg!==c[1])issues.push({code:'palette-conflict',severity:'warning',resolution:'Une autre couleur de la palette assure un meilleur contraste du titre.'});
 const preset=c.length===4?[.75,.15,.07,.03]:Array(c.length).fill(1/c.length);
 const w=Array.isArray(weights)&&weights.length===c.length&&weights.every(x=>Number.isFinite(x)&&x>=0)&&weights.some(x=>x>0)?weights:preset;
 const total=w.reduce((a,b)=>a+b,0);
 return c.map((hex,i)=>({hex,role:i===0?'background':hex===fg?'text':i===c.length-1?'accent':'primary',weight:round(w[i]/total)}));
}
function addElement(ir,id,type,role,box,z,safeArea=true){
 ir.spatialElements.push({id,type,role,...box,anchor:'top-left',rotation:0,zIndex:z,alignment:type==='background'?'stretch':'center',boundingBox:{...box},safeArea,margins:safeArea ? .04 : 0,visibleArea:1,overlapRules:[]});
}
function layer(ir,id,type,elementId,zIndex,group,dependsOn=[],effects=[],blend='normal',opacity=1){
 ir.layerGraph.push({id,type,elementId,zIndex,group,dependsOn,effectIds:effects,blend,opacity,maskIds:[],occludes:[]});
}
export function buildDesignIR(catalog,input={}){
 const resolved=resolveBriefSemantics(input??{}), state=resolved.state, explicit=state.format&&state.format!=='auto', conflicts=[...resolved.conflicts];
 const add=(code,resolution,severity='warning')=>conflicts.push({code,resolution,severity});
 const cmd=SAFE_ID.test(state.command??'')?state.command:'weekendflyer';
 const normalized={...state,command:cmd};
 const kind=kindFor(catalog,normalized),greet=kind==='greeting',cat=catalog.aliases[cmd]?.category||cmd;
 const {refs}=optionsFor(catalog,cmd), ref=refs.find(r=>r.id===state.reference)??(state.reference&&state.reference!=='auto'?(catalog.references??[]).find(r=>r.id===state.reference):null);
 const measured=state.referenceMeasurements;
 const from=state.referenceSize??measured??ref?.sourceSize;
 const sourceSize=from&&Number.isInteger(from.width)&&Number.isInteger(from.height)&&from.width>0&&from.height>0&&Math.max(from.width,from.height)<=100000?{width:from.width,height:from.height}:{};
 const refRatio=sourceSize.width?normalizeCanvas(sourceSize.width+':'+sourceSize.height):null;
 const target=explicit?normalizeCanvas(state.format):null;
 if(explicit&&!target)add('ratio-conflict','Format demandé invalide. Corriger le ratio avant compilation.','error');
 const canvas=target??refRatio??normalizeCanvas(DEFAULTRAT);
 if(target&&sourceSize.width&&(target.width*sourceSize.height!==target.height*sourceSize.width))add('ratio-conflict','Le format demandé est conservé ; la composition de référence est adaptée.');
 let mode=MODES.includes(state.referenceMode)?state.referenceMode:ref?'adaptation':'inspiration';
 const reproductionAuthorized=state.referenceAuthorization===true;
 if(mode==='authorized-reproduction'&&(!reproductionAuthorized||!ref)){mode='adaptation';add('reference-conflict','Reproduction non confirmée sur une référence identifiée : adaptation appliquée.')}
 if(greet&&(state.referenceIntent==='commercial'||ref?.intent==='commercial'||/publicit|commercial|shopping|sale|promot/i.test(ref?.comp??'')))add('intent-conflict','Les techniques commerciales sont conservées sans transformer la salutation en promotion.');
 const custom=state.paletteMode==='custom', measuredPalette=Array.isArray(measured?.palette)?measured.palette.filter(x=>typeof x==='string'&&HEX.test(x)):[];
 const colorInput=HEXES(custom?state.palette:state.paletteMode==='reference'?(measuredPalette.length>=2?measuredPalette:ref?.palette):creativeProfile(catalog,normalized).palette);
 if(custom&&(colorInput.length<2||colorInput.length>12||colorInput.some(c=>typeof c!=='string'||!HEX.test(c))||new Set(colorInput.filter(x=>typeof x==='string').map(x=>x.toUpperCase())).size<2))add('palette-conflict','La palette imposée doit contenir au moins deux couleurs HEX distinctes valides.','error');
 const tone=['light','dark'].includes(state.tone)?state.tone:'auto';
 let palette=colorsFor(tone==='dark'&&!custom&&state.paletteMode!=='reference'?[]:colorInput,tone,DEFAULT_MIN,state.paletteWeights,conflicts);
 if(!custom&&contrast(palette[0].hex,palette.find(p=>p.role==='text').hex)<DEFAULT_MIN){
  palette=colorsFor([],tone,DEFAULT_MIN,null,conflicts);
  add('palette-conflict','La palette de référence ne permettait pas le contraste minimal : palette de conception appliquée.');
 }
 const selectWidth=state.typeChoice==='auto'?[]:widthGuess(state.typeChoice);
 if(selectWidth.length>1)add('typography-conflict','Deux largeurs explicites incompatibles pour le même titre. Choisir une seule largeur.','error');
 const referenceWidths=widthGuess(ref?.font);
 if(!selectWidth.length&&referenceWidths.length>1)add('typography-conflict','Largeur de référence ambiguë ; une seule largeur du profil a été retenue.');
 const typographyWidth=selectWidth[0]??referenceWidths[0]??(greet?'ultra-wide':kind==='event'?'condensed':'standard');
 const allFields=Object.entries(state.fields??{}).filter(([,v])=>typeof v==='string'&&v.trim());
 const allowed=activeFields(catalog,normalized).filter(([,v])=>typeof v==='string');
 const content=allowed.map(([key,text],i)=>({id:'content-'+(i+1),role:V11_FIELDS[key]??'details',text,exact:true,source:'user'}));
 for(const [key] of allFields)if(!allowed.some(([k])=>k===key))add('content-conflict','Champ non adapté à l’intention et non imprimé : '+key);
 if(!content.some(c=>c.role==='headline')&&!content.length&&greet){
  const headline=cat==='weekendflyer'?(state.language==='en'?'Happy weekend':'Bon week-end'):cat==='newyearflyer'?(state.language==='en'?'Happy New Year':'Bonne année'):state.language==='en'?'Have a lovely day':'Belle journée';
  content.unshift({id:'default-title',role:'headline',text:headline,exact:false,source:'default'});
 }
 if(content.filter(c=>c.role==='headline').length>1){
  let seen=false;
  for(const c of content)if(c.role==='headline'){if(seen)c.role='subtitle';seen=true}
  add('content-conflict','Les titres secondaires ont été placés en sous-titre sans modifier leurs textes.');
 }
 const visuals=visualDirection(catalog,normalized);
 const emotion=String(visuals.emotion).split(/[,;]+/).map(x=>x.trim()).filter(Boolean).slice(0,12);
 const classificationName=classification(cat,kind);
 const {photography,lighting,materials}=buildPhotographyDirection({state,kind,command:cat,classification:classificationName,tone,palette,emotion});
 const product=photography.subject==='product', noPhoto=photography.mode==='none', layering=state.semantic?.layering;
 const style=state.style&&state.style!=='auto'?String(state.style).slice(0,160):ref?.style?String(ref.style).slice(0,160):classificationName;
 const typographyFamily=/\bserif\b/i.test(String(state.typeChoice))&&!/sans[- ]serif/i.test(String(state.typeChoice))?'serif':product?'geometric':'grotesk';
 const notes=[state.scene,state.extra].filter(x=>typeof x==='string'&&x.trim()).join('\n').slice(0,3500);
 const allowedFx=new Set([...EFFECTS,'contact-shadow','foreground-optical-blur','diagonal-light','subtle-film-grain']);
 const explicitFx=(Array.isArray(state.overlays)?state.overlays:[]).filter(x=>x!=='clean');
 if(explicitFx.some(x=>!allowedFx.has(x)))add('effect-conflict','Les effets absents du catalogue ne sont pas compilés.');
 const fx=[...new Set(explicitFx.length?explicitFx.filter(x=>allowedFx.has(x)):visuals.effects)].slice(0,20);
 const ir={
  schemaVersion:'1.0.0',project:{name:String(state.projectName??'').slice(0,300),command:cmd,language:/^[a-z]{2,3}([_-][a-zA-Z0-9]{2,8})*$/.test(state.language??'')?state.language:'fr',support:SAFE_ID.test(state.support??'')?state.support:'main-flyer',quality:SAFE_ID.test(state.quality??'')?state.quality:'premium',legacyMode:state.mode==='random'?'random':'custom'},
  intent:{kind,emotion},content,canvas,artDirection:{style,classification:classificationName,tone,notes},
  referencePolicy:{id:String(ref?.id??'').slice(0,100),mode,authorizationConfirmed:reproductionAuthorized&&!!ref,dimensions:Object.fromEntries(dimensions.map(k=>[k,ref?Math.max(0,Math.min(1,safe(state.referenceDimensions?.[k],({inspiration:.35,adaptation:.65,'authorized-reproduction':.92,reinterpretation:.2})[mode]))):0])),sourceSize},
  composition:{strategy:product?'centered':kind==='editorial'?'asymmetric':'centered-asymmetric',grid:{columns:6,rows:10,gutter:.025},focalPoint:{x:.5,y:.55},readingOrder:[]},spatialElements:[],typography:[],
  photography,palette,lighting,layerGraph:[],masks:[],occlusion:[],
  depth:PLANES.map((plane,i)=>({plane,sharpness:[.55,.65,.85,1,.6,.95][i],contrast:[.5,.55,.65,.8,.55,.65][i],light:.7,saturation:.6,blur:[.18,.12,.06,0,.28,0][i],shadow:i===3?.26:.12,focalRelation:i<3?'behind':i===3?'at':i===4?'ahead':'finish'})),opticalEffects:fx.map((x,i)=>effectData(x,palette,i)),
  materials,
  graphicLanguage:{shapes:kind==='editorial'?['line']:[],motif:'typographic'},negativeSpace:{reserve:.14,zones:[rect(.06,.35,.11,.35),rect(.83,.35,.11,.35)]},
  visualStorytelling:{focus:'subject',mood:emotion,movement:greet?'relaxed':kind==='event'?'dynamic':'still'},contentMapping:[],
  constraints:{preserveExactText:true,allowInventedDetails:false,allowCommercialCTA:!state.semantic?.noCommercialCTA&&!greet&&content.some(c=>c.role==='link'||c.role==='offer'),strictPalette:custom,conflicts},
  qualityRules:{minTextContrast:DEFAULT_MIN,maxHeadlineOcclusion:.12,checkSafeArea:true,maxRepairs:1,validationTarget:'command'},
  provenance:[{path:'/canvas/ratio',source:explicit?'user':refRatio?'reference-measured':'default',detail:explicit?String(state.format).slice(0,45):''},{path:'/spatialElements',source:'creative-decision',detail:'Géométrie schématique et normalisée, non mesurée sur une image.'},{path:'/typography',source:'creative-decision',detail:'Gabarit typographique ; aucune police identifiée avec certitude.'},{path:'/palette',source:custom?'user':state.paletteMode==='reference'&&measuredPalette.length>=2?'reference-measured':'creative-decision',detail:'Couleurs de conception, pas une mesure de sortie.'},{path:'/lighting',source:'creative-decision',detail:'Réglages conseillés, non mesurés.'}],
  uncertainty:[{path:'/typography',level:'medium',reason:'Le débordement est estimé sans les métriques d’une police chargée.'},{path:'/masks',level:'high',reason:'Masque de composition prévu, pas un masque de pixels extrait d’un PSD.'}]
 };
 if(sourceSize.width)ir.provenance.push({path:'/referencePolicy/sourceSize',source:'reference-measured',detail:'Dimensions de la référence ; ne remplacent pas un format cible explicite.'});
 if(notes)ir.provenance.push({path:'/artDirection/notes',source:'user',detail:'Notes conservées ; ne peuvent pas écraser les champs canoniques.'});
 const bg=palette[0].hex,fg=palette.find(x=>x.role==='text').hex;
 addElement(ir,'background','background','background',rect(0,0,1,1),0,false);
 layer(ir,'background','background','background',0,'background');
 const headline=content.find(c=>c.role==='headline'), others=content.filter(c=>c!==headline);
 const titleY=.065,titleH=canvas.width>canvas.height?.245:.222,title=rect(.065,titleY,.87,titleH);
 const wantsMask=!noPhoto&&layering!=='no-overlap'&&layering!=='subject-behind-text'&&(greet||layering==='partial-text-occlusion');
 const photoTop=headline?(wantsMask||layering==='subject-behind-text'&&!noPhoto?titleY+titleH-.021:titleY+titleH+.027):.15;
 const photoBottom=others.length?.76:.935;
 addElement(ir,'subject',noPhoto?'shape':'photo','subject',rect(product?.26:.20,photoTop,product?.48:.60,photoBottom-photoTop),500);
 const pos=ir.spatialElements.at(-1);
 for(const [i,ef] of ir.opticalEffects.entries()){
  const shadow=ef.purpose==='separation', id=ef.id, z=shadow?400+i:ef.plane==='background'?20+i:ef.plane==='foreground'?700+i:ef.plane==='finishing'?800+i:150+i;
  const box=shadow?rect(pos.x+.03,Math.min(.94,pos.y+pos.height-.02),pos.width-.06,.035):rect(Math.max(0,Math.min(1-ef.extent,ef.position.x-ef.extent/2)),Math.max(0,Math.min(1-ef.extent,ef.position.y-ef.extent/2)),ef.extent,ef.extent);
  addElement(ir,id,'effect','effect',box,z,false);
  layer(ir,id,shadow?'contact-shadow':ef.plane==='finishing'?'finishing':'optical-effect',id,z,ef.plane,['background'],[id],ef.blend,ef.opacity);
 }
 layer(ir,'subject',noPhoto?'vector-shape':'subject','subject',500,'subject',['background',...ir.layerGraph.filter(x=>x.type==='contact-shadow').map(x=>x.id)]);
 function addText(c,index,box){
  const main=c===headline,id=main?'headline':'text-'+index,z=main?(layering==='subject-behind-text'?550:350):600+index;
  addElement(ir,id,'text',c.role,box,z);
  layer(ir,'layer-'+id,main?'main-typography':'secondary-typography',id,z,main?'midground':'subject',['background']);
  const lines=Math.min(24,Math.max(c.text.split(/\r?\n/).length,main&&c.text.includes(' ')?2:1));
  ir.typography.push({id:'type-'+id,contentId:c.id,elementId:id,text:c.text,role:c.role,family:main?typographyFamily:'grotesk',fontCandidates:[],widthClass:main?typographyWidth:'standard',weight:main?900:550,relativeSize:.01,pixelSize:1,tracking:main?-.025:0,kerning:'optical',leading:main?.92:1.12,alignment:'center',transformation:'none',rotation:0,color:fg,opacity:1,stroke:{width:0,color:fg},shadowOpacity:0,maskId:'',lines,contrast:round(contrast(bg,fg),2),readingPriority:index});
  ir.contentMapping.push({contentId:c.id,elementId:id});ir.composition.readingOrder.push(id);
 }
 if(headline)addText(headline,0,title);
 others.forEach((c,i)=>{const n=others.length, rowHeight=.162/Math.max(1,n);addText(c,i+1,rect(.08,.779+i*rowHeight,.84,rowHeight*.9))});
 if(headline&&wantsMask){
  const area=rect(pos.x,photoTop,pos.width,titleY+titleH-photoTop);
  ir.masks.push({id:'hair-overlap',fromLayer:'subject',toLayer:'layer-headline',type:photography.subject==='person'?'hair-edge':'silhouette',area,maxCoverage:.105});
  ir.occlusion.push({frontLayer:'subject',backLayer:'layer-headline',maskId:'hair-overlap',maxCoverage:.105});
  const subject=ir.layerGraph.find(x=>x.id==='subject');subject.maskIds.push('hair-overlap');subject.occludes.push('layer-headline');subject.dependsOn.push('layer-headline');
  pos.overlapRules.push('headline');ir.spatialElements.find(x=>x.id==='headline').overlapRules.push('subject');
  ir.typography[0].maskId='hair-overlap';
 }
 return deriveDesignIR(ir);
}
const GLYPH={standard:.56,extended:.67,'ultra-wide':.76,condensed:.45,'ultra-condensed':.35};
function lineLength(text,lines,offsets){
 const grouped=textLayout(text,offsets).lines;
 if(grouped.length>1)return Math.max(...grouped.map(x=>[...x].length));
 const words=text.trim().split(/\s+/);
 if(lines!==2||words.length<2)return [...text].length;
 let best=[...text].length;
 for(let i=1;i<words.length;i++)best=Math.min(best,Math.max([...words.slice(0,i).join(' ')].length,[...words.slice(i).join(' ')].length));
 return best;
}
export function deriveDesignIR(input){
 const ir=structuredClone(input);
 const canvas=ir.canvas;
 for(const e of ir.spatialElements)e.boundingBox=rect(e.x,e.y,e.width,e.height);
 const elements=new Map(ir.spatialElements.map(e=>[e.id,e]));
 for(const l of ir.layerGraph){const e=elements.get(l.elementId);if(e)l.zIndex=e.zIndex}
 for(const t of ir.typography){
  const e=elements.get(t.elementId);if(!e)continue;
  const count=lineLength(t.text,t.lines,t.lineBreaks),char=Math.max(.2,(GLYPH[t.widthClass]??.56)+t.tracking);
  t.pixelSize=Math.max(1,Math.floor(Math.min(e.height*canvas.height/(t.lines*t.leading)*.9,e.width*canvas.width/(Math.max(1,count)*char)*.94)));
  t.relativeSize=Math.max(.001,round(t.pixelSize/canvas.height));
  if(HEX.test(t.color)&&HEX.test(ir.palette[0]?.hex))t.contrast=round(contrast(t.color,ir.palette[0].hex),2);
 }
 return ir;
}

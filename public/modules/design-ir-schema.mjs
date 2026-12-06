import {sourceKinds,sourceRelations} from './source-layout.mjs';
const str=(minLength=1,maxLength=256)=>({type:'string',minLength,maxLength});
const one=(...values)=>({enum:values});
const number=(minimum,maximum)=>({type:'number',minimum,maximum});
const integer=(minimum,maximum)=>({type:'integer',minimum,maximum});
const list=(items,maxItems=64,minItems=0)=>({type:'array',items,minItems,maxItems});
const obj=(properties,required=Object.keys(properties))=>({type:'object',additionalProperties:false,properties,required});
const optional=(properties,extras)=>obj({...properties,...extras},Object.keys(properties));
const unit=number(0,1), size=number(.001,1), id={...str(1,96),pattern:'^[a-z][a-z0-9-]*$'};
const hex={type:'string',pattern:'^#[0-9A-Fa-f]{6}$'};
const ids=list(id), point=obj({x:unit,y:unit}), rect=obj({x:unit,y:unit,width:size,height:size});
const role=one('headline','subtitle','copy','signature','offer','price','date','location','contact','link','organizer','details','subject','background','shape','effect');
const plane=one('background','far-midground','midground','subject','foreground','finishing');
const blend=one('normal','multiply','screen','overlay','soft-light');
const source=one('user','reference-measured','ai-estimate','creative-decision','default');
const widthClass=one('standard','extended','ultra-wide','condensed','ultra-condensed');
export const dimensions=['composition','typography','palette','effects','depth','photography','lighting','mood','layers'];
export const designIRSchema={
 $schema:'https://json-schema.org/draft/2020-12/schema',
 title:'5DESIGN DesignIR 1.0.0',
 ...optional({
 schemaVersion:one('1.0.0'),
 project:obj({name:str(0,300),command:id,language:{...str(2,20),pattern:'^[a-z]{2,3}([_-][a-zA-Z0-9]{2,8})*$'},support:id,quality:id,legacyMode:one('custom','random')}),
 intent:obj({kind:one('greeting','editorial','event','commercial'),emotion:list(str(1,100),12)}),
 content:list(obj({id,role,text:str(1,3000),exact:{type:'boolean'},source}),32),
 canvas:obj({ratio:{...str(2,24),pattern:'^([1-9][0-9]*:[1-9][0-9]*|A[34])$'},width:integer(1,32768),height:integer(1,32768),unit:one('px'),safeArea:rect}),
 artDirection:obj({style:str(1,160),classification:one('editorial-commercial','editorial-greeting','live-event','product-hero','formal-event','graphic-editorial'),tone:one('light','dark','auto'),notes:str(0,3500)}),
 referencePolicy:obj({id:str(0,100),mode:one('authorized-reproduction','adaptation','inspiration','reinterpretation'),authorizationConfirmed:{type:'boolean'},dimensions:obj(Object.fromEntries(dimensions.map(k=>[k,unit]))),sourceSize:obj({width:integer(1,100000),height:integer(1,100000)},[])}),
 composition:obj({strategy:one('centered-asymmetric','centered','asymmetric','thirds'),grid:obj({columns:integer(1,24),rows:integer(1,24),gutter:unit}),focalPoint:point,readingOrder:ids}),
 spatialElements:list(optional({id,type:one('text','photo','shape','background','effect'),role,x:unit,y:unit,width:size,height:size,anchor:one('top-left','center'),rotation:number(-180,180),zIndex:integer(0,4096),alignment:one('left','center','right','stretch'),boundingBox:rect,safeArea:{type:'boolean'},margins:unit,visibleArea:unit,overlapRules:ids},{objectKind:one('stylus','phone','interface-strip','hand','game-controller','ledge','prop','other')}),64,1),
 typography:list(optional({id,contentId:id,elementId:id,text:str(1,3000),role,family:one('grotesk','geometric','humanist','serif','display','script','variable'),fontCandidates:list(str(1,100),6),widthClass,weight:integer(100,1000),relativeSize:size,pixelSize:integer(1,10000),tracking:number(-.15,.5),kerning:one('optical','metrics'),leading:number(.65,3),alignment:one('left','center','right'),transformation:one('none','uppercase','lowercase'),rotation:number(-180,180),color:hex,opacity:unit,stroke:obj({width:number(0,50),color:hex}),shadowOpacity:unit,maskId:{...str(0,96),pattern:'^([a-z][a-z0-9-]*)?$'},lines:integer(1,24),contrast:number(1,21),readingPriority:integer(0,64)},{lineBreaks:{...list(integer(1,2999),23),uniqueItems:true,description:'Offsets UTF-16 croissants internes au texte. Insérer uniquement des sauts d’affichage ; ne retirer aucun caractère.'}}),32),
 photography:obj({mode:one('original','preserve','none'),subject:one('person','product','visual-symbol'),expression:one('spontaneous-joy','composed','intentional','not-applicable'),pose:one('relaxed-motion','editorial','product-static','not-applicable'),framing:one('full','medium','close','object'),angle:one('eye-level','low','high'),focalLengthMm:number(14,200),aperture:number(1,22),edgeTreatment:one('natural','refine-hair','hard-object'),skinTexture:one('natural','not-applicable'),wardrobe:str(0,200),accessories:list(str(1,150),12)}),
 palette:list(obj({hex,role:one('background','text','primary','accent'),weight:unit}),12,2),
 lighting:obj({type:one('soft-directional-studio','daylight','hard-directional','low-key'),position:point,temperatureK:integer(2000,10000),softness:unit,fill:unit,rim:unit}),
 layerGraph:list(obj({id,type:one('background','texture','vector-shape','subject','main-typography','secondary-typography','contact-shadow','cast-shadow','foreground','optical-effect','lighting','color-adjustment','finishing'),elementId:id,zIndex:integer(0,4096),opacity:unit,blend,dependsOn:ids,maskIds:ids,group:plane,effectIds:ids,occludes:ids}),64,1),
 masks:list(optional({id,fromLayer:id,toLayer:id,type:one('silhouette','hair-edge','region'),area:rect,maxCoverage:unit},{line:integer(1,24)}),32),
 occlusion:list(obj({frontLayer:id,backLayer:id,maskId:id,maxCoverage:unit}),32),
 depth:list(obj({plane,sharpness:unit,contrast:unit,light:unit,saturation:unit,blur:unit,shadow:unit,focalRelation:one('behind','at','ahead','finish')}),6,6),
 opticalEffects:list(obj({id,type:id,plane,position:point,intensity:unit,color:hex,extent:size,direction:number(-180,180),blend,opacity:unit,purpose:one('separation','texture','optics','light','shape','material','color')}),20),
 materials:list(obj({type:one('paper','skin','hair','fabric','glass','matte','metal'),roughness:unit,reflection:unit}),16),
 graphicLanguage:obj({shapes:list(one('line','arrow','triangle','rectangle','organic'),8),motif:one('none','accent','typographic','geometric')}),
 negativeSpace:obj({reserve:unit,zones:list(rect,12)}),
 visualStorytelling:obj({focus:id,mood:list(str(1,100),12),movement:one('still','relaxed','dynamic')}),
 contentMapping:list(obj({contentId:id,elementId:id}),32),
 constraints:obj({preserveExactText:{type:'boolean'},allowInventedDetails:{type:'boolean'},allowCommercialCTA:{type:'boolean'},strictPalette:{type:'boolean'},conflicts:list(obj({code:id,resolution:str(1,500),severity:one('warning','error')}),40)}),
 qualityRules:obj({minTextContrast:number(1,21),maxHeadlineOcclusion:unit,checkSafeArea:{type:'boolean'},maxRepairs:integer(0,2),validationTarget:one('command')}),
 provenance:list(obj({path:str(1,200),source,detail:str(0,350)}),80,1),
 uncertainty:list(obj({path:str(1,200),level:one('low','medium','high'),reason:str(1,350)}),48)
 },{sourceArtwork:obj({fileName:str(1,240),mimeType:one('image/jpeg','image/png','image/webp'),byteLength:integer(1,26214400),sha256:{type:'string',pattern:'^[0-9a-f]{64}$'},elementId:id,match:one('sha256','dimensions-only')}),sourceReconstruction:obj({scene:str(1,1400),blocks:list(obj({id,kind:one(...sourceKinds),label:str(1,420),box:rect,order:integer(0,100),text:str(0,1100)}),24,1),relations:list(obj({from:id,to:id,kind:one(...sourceRelations)}),28),unknowns:list(str(1,300),28)})})
};
export function schemaIssues(value,schema=designIRSchema,path='$'){
 const out=[];
 function visit(v,s,p){
  const fail=m=>out.push({code:'schema',severity:'error',path:p,message:p+' : '+m});
  if(out.length>=80)return;
  if(s.enum&&!s.enum.includes(v)){fail('valeur hors taxonomie');return}
  if(s.type==='object'){
   if(!v||typeof v!=='object'||Array.isArray(v)){fail('objet attendu');return}
   for(const k of s.required)if(!Object.hasOwn(v,k))fail('champ manquant : '+k);
   for(const [k,x] of Object.entries(v)){if(Object.hasOwn(s.properties,k))visit(x,s.properties[k],p+'.'+k);else fail('champ inconnu : '+k)}
  }else if(s.type==='array'){
   if(!Array.isArray(v)){fail('liste attendue');return}
   if(v.length<s.minItems||v.length>s.maxItems){fail('taille de liste non valide');return}
   v.forEach((x,i)=>visit(x,s.items,p+'['+i+']'));
  }else if(s.type==='string'){
   if(typeof v!=='string'||v.length<(s.minLength??0)||v.length>(s.maxLength??Infinity)||(s.pattern&&!new RegExp(s.pattern).test(v)))fail('texte non valide');
  }else if(s.type==='number'||s.type==='integer'){
   if(!Number.isFinite(v)||s.type==='integer'&&!Number.isInteger(v)||v<s.minimum||v>s.maximum)fail('nombre non valide');
  }else if(s.type==='boolean'&&typeof v!=='boolean')fail('booléen attendu');
 }
 visit(value,schema,path);return out;
}

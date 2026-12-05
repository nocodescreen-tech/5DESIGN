// Direction of intended capture and finishing; this is never camera metadata extracted
// from a reference. Composition and image sourcing remain the caller's responsibility.
const frame=(framing,angle,focalLengthMm,aperture)=>({framing,angle,focalLengthMm,aperture});
const light=(type,x,y,temperatureK,softness,fill,rim)=>({type,position:{x,y},temperatureK,softness,fill,rim});
const material=(type,roughness,reflection)=>({type,roughness,reflection});
const L={
 studio:light('soft-directional-studio',.26,.19,5200,.76,.47,.18),
 portrait:light('soft-directional-studio',.30,.24,5100,.84,.54,.15),
 food:light('soft-directional-studio',.24,.18,4800,.68,.36,.28),
 ambient:light('daylight',.29,.17,5600,.72,.57,.12),
 action:light('hard-directional',.27,.14,5500,.38,.48,.3),
 stage:light('low-key',.22,.15,4300,.46,.24,.6),
 paper:light('soft-directional-studio',.25,.21,5400,.85,.52,0),
 dark:light('low-key',.27,.17,4700,.66,.33,.44),
 bright:light('soft-directional-studio',.28,.19,5550,.82,.64,.25)
};
const M={
 paper:material('paper',.79,.08),matte:material('matte',.84,.07),skin:material('skin',.47,.17),
 hair:material('hair',.58,.19),fabric:material('fabric',.71,.09),glass:material('glass',.16,.73),
 metal:material('metal',.29,.63)
};
const PEOPLE=['matte','skin','hair','fabric'];
const STEMS={
 action:/sport|fitness|athlet/i, stage:/nightclub|concert|music|festival/i,
 food:/food|restaurant|burger|gastrono/i, beverage:/beverage|drink|cocktail/i,
 product:/product|beauty|tech|discount/i, fashion:/fashion|mode/i,
 ceremony:/wedding|award|graduat|church|sermon/i, business:/business|education|registration/i,
 graphics:/graphicdesign|typograph|eventticket/i
};
function profile(name){
 switch(name){
  case 'greeting':return {shot:frame('full','eye-level',50,4),light:L.ambient,materials:['paper',...PEOPLE],subject:'person',expression:'spontaneous-joy',pose:'relaxed-motion'};
  case 'fashion':return {shot:frame('medium','low',70,4),light:L.studio,materials:PEOPLE,subject:'person',expression:'intentional',pose:'editorial'};
  case 'action':return {shot:frame('full','low',35,5.6),light:L.action,materials:PEOPLE,subject:'person',expression:'intentional',pose:'relaxed-motion'};
  case 'stage':return {shot:frame('medium','low',50,2.8),light:L.stage,materials:PEOPLE,subject:'person',expression:'intentional',pose:'editorial'};
  case 'food':return {shot:frame('object','high',50,8),light:L.food,materials:['matte'],subject:'product',expression:'not-applicable',pose:'product-static'};
  case 'beverage':return {shot:frame('object','eye-level',85,8),light:L.studio,materials:['matte'],subject:'product',expression:'not-applicable',pose:'product-static'};
  case 'product':return {shot:frame('object','eye-level',85,9),light:L.studio,materials:['matte'],subject:'product',expression:'not-applicable',pose:'product-static'};
  case 'ceremony':return {shot:frame('medium','eye-level',85,4),light:L.portrait,materials:['paper',...PEOPLE],subject:'person',expression:'composed',pose:'editorial'};
  case 'business':return {shot:frame('medium','eye-level',70,5.6),light:L.portrait,materials:PEOPLE,subject:'person',expression:'composed',pose:'editorial'};
  case 'graphics':return {shot:frame('medium','eye-level',50,5.6),light:L.paper,materials:['paper','matte'],subject:'visual-symbol',expression:'not-applicable',pose:'not-applicable'};
  default:return {shot:frame('medium','eye-level',50,5.6),light:L.studio,materials:PEOPLE,subject:'person',expression:'composed',pose:'editorial'};
 }
}
function profileName(mode,kind,command,classification){
 if(mode==='product-hero'&& !STEMS.food.test(command)&&!STEMS.beverage.test(command))return 'product';
 if(kind==='greeting'&&mode!=='product-hero')return 'greeting';
 for(const [name,pattern] of Object.entries(STEMS))if(pattern.test(command))return name;
 if(classification==='formal-event')return 'ceremony';
 if(classification==='product-hero')return 'product';
 if(classification==='graphic-editorial')return 'graphics';
 return 'neutral';
}
const numIn=(n,min,max)=>typeof n==='number'&&Number.isFinite(n)&&n>=min&&n<=max;
const enumOr=(input,values,fallback)=>values.includes(input)?input:fallback;
const unit=(input,fallback)=>numIn(input,0,1)?input:fallback;
function ownString(x,len){return typeof x==='string'?x.trim().slice(0,len):''}
function readLight(base,custom={}){
 if(!custom||typeof custom!=='object')custom={};
 return {
  type:enumOr(custom.type,['soft-directional-studio','daylight','hard-directional','low-key'],base.type),
  position:{x:unit(custom.position?.x,base.position.x),y:unit(custom.position?.y,base.position.y)},
  temperatureK:numIn(custom.temperatureK,2000,10000)&&Number.isInteger(custom.temperatureK)?custom.temperatureK:base.temperatureK,
  softness:unit(custom.softness,base.softness),fill:unit(custom.fill,base.fill),rim:unit(custom.rim,base.rim)
 };
}
function explicitMaterials(list){
 const found=new Map();
 if(!Array.isArray(list))return found;
 for(const raw of list.slice(0,16)){
  const type=typeof raw==='string'?raw:raw?.type;
  if(typeof type!=='string'||!Object.hasOwn(M,type))continue;
  found.set(type,material(type,unit(raw?.roughness,M[type].roughness),unit(raw?.reflection,M[type].reflection)));
 }
 return found;
}
function finishingMaterials(state,names,mode,subject){
 const manual=explicitMaterials(state.materials);
 const selected=new Map((manual.size?[...manual.values()]:names.map(name=>M[name])).map(m=>[m.type,{...m}]));
 const effects=Array.isArray(state.overlays)?state.overlays:[];
 // Effects imply a substrate only if the user actually selects it, not by guesswork.
 if(!manual.size&&effects.some(x=>x==='torn-paper'||x==='kraft-paper'||x==='paper-fold'||x==='newsprint'))selected.set('paper',{...M.paper});
 if(mode==='preserve'||mode==='none'||subject!=='person'){
  // These retouch controls describe photographed traits. Using them with a protected
  // source, a graphic-only composition, or an object would imply inventing detail.
  selected.delete('skin');selected.delete('hair')
  if(mode==='none')selected.delete('fabric');
 }
 if(!selected.size)selected.set('matte',{...M.matte});
 return [...selected.values()];
}
const backdropDark=palette=>{
 const first=palette?.find?.(swatch=>swatch.role==='background')?.hex??palette?.[0]?.hex??palette?.[0];
 if(typeof first!=='string'||!/^#[0-9a-f]{6}$/i.test(first))return false;
 const lum=[1,3,5].map(i=>parseInt(first.slice(i,i+2),16)/255).map(n=>n<=.04045?n/12.92:((n+.055)/1.055)**2.4);
 return lum[0]*.2126+lum[1]*.7152+lum[2]*.0722<.11;
};
export function buildPhotographyDirection({state={},kind='editorial',command='',classification='',tone='auto',palette=[],emotion=[]}={}){
 const raw=state.photo;
 const mode=['none','no-photo','typography-only'].includes(raw)?'none':raw==='preserve-uploaded-photo'?'preserve':'original';
 const name=profileName(raw,kind,command,classification);
 const p=profile(name);
 const manual=state.photoDirection&&typeof state.photoDirection==='object'?state.photoDirection:{};
 const explicitProduct=raw==='product-hero';
 const forcedPhoto=['realistic-photography','multi-person-composite','conceptual-composite'].includes(raw);
 const inferredSubject=forcedPhoto&&p.subject==='visual-symbol'?'person':p.subject;
 const subject=mode==='none'?'visual-symbol':mode==='preserve'?enumOr(manual.subject,['person','product','visual-symbol'],p.subject):explicitProduct?'product':enumOr(manual.subject,['person','product','visual-symbol'],inferredSubject);
 const person=subject==='person';
 const locked=mode!=='original';
 const subjectsNotSpecified=typeof manual.subject!=='string';
 const recommendedShot=mode==='preserve'||mode==='none'?frame('medium','eye-level',50,5.6):subject==='product'&&p.subject!=='product'?profile('product').shot:p.shot;
 const emotions=Array.isArray(emotion)?emotion:typeof emotion==='string'?[emotion]:[];
 const joy=emotions.some(x=>typeof x==='string'&&/joie|joy|joyful|festif|felic/i.test(x));
 const accessories=!locked&&Array.isArray(manual.accessories)?[...new Set(manual.accessories.map(x=>ownString(x,150)).filter(Boolean))].slice(0,12):[];
 const photography={
  mode,subject,
  expression:locked||!person?'not-applicable':enumOr(manual.expression,['spontaneous-joy','composed','intentional'],joy?'spontaneous-joy':p.expression==='not-applicable'?'composed':p.expression),
  pose:locked?'not-applicable':subject==='product'?'product-static':!person?'not-applicable':enumOr(manual.pose,['relaxed-motion','editorial'],p.pose==='not-applicable'?'editorial':p.pose),
  framing:!locked?enumOr(manual.framing,['full','medium','close','object'],recommendedShot.framing):recommendedShot.framing,
  angle:!locked?enumOr(manual.angle,['eye-level','low','high'],recommendedShot.angle):recommendedShot.angle,
  focalLengthMm:!locked&&numIn(manual.focalLengthMm,14,200)?manual.focalLengthMm:recommendedShot.focalLengthMm,
  aperture:!locked&&numIn(manual.aperture,1,22)?manual.aperture:recommendedShot.aperture,
  edgeTreatment:locked?'natural':enumOr(manual.edgeTreatment,['natural','refine-hair','hard-object'],person?'refine-hair':subject==='product'?'hard-object':'natural'),
  skinTexture:!locked&&person?'natural':'not-applicable',
  wardrobe:!locked&&person?ownString(manual.wardrobe,200):'',
  accessories
 };
 // Lighting remains compositing direction when preserving a photo: no settings
 // here purport to describe or override the source lighting itself.
 const baseLight=mode==='none'||mode==='preserve'?L.paper:tone==='light'?L.bright:tone==='dark'?L.dark:backdropDark(palette)&&!['food','beverage'].includes(name)?name==='stage'?p.light:L.dark:p.light;
 const defaults=mode==='none'||mode==='preserve'?['paper','matte']:!subjectsNotSpecified&&!person&&p.subject==='person'?['matte']:p.materials;
 return {photography,lighting:readLight(baseLight,state.lightingDirection),materials:finishingMaterials(state,defaults,mode,subject)};
}

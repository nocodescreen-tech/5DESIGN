// Conservative, deterministic interpretation of human directives, never a source of invented facts.
const AUTO=new Set(['','auto',null,undefined]);
const own=(x,k)=>Object.hasOwn(x??{},k);
const fold=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[’‘]/g,"'").toLowerCase();
const ratio=s=>{
 const m=String(s).match(/^([1-9][0-9]{0,3})\s*[:×x/]\s*([1-9][0-9]{0,3})$/i);
 if(!m)return null;
 function gcd(a,b){return b?gcd(b,a%b):a}
 const a=Number(m[1]),b=Number(m[2]),d=gcd(a,b);
 if(Math.max(a,b)/Math.min(a,b)>4)return null;
 return (a/d)+':'+(b/d);
};
const typography={wide:'Display extra-wide droite',ultrawide:'Display ultra-wide droite',condensed:'Display condensée droite',ultracondensed:'Display ultra-condensée droite',serif:'Serif éditoriale droite',grotesque:'Grotesque moderne droite'};
const aliases={greeting:'salutation',event:'événement',editorial:'éditorial',commercial:'publicité',light:'clair',dark:'sombre', 'partial-text-occlusion':'occultation partielle', 'subject-behind-text':'sujet derrière le titre','no-overlap':'aucun chevauchement'};
const NAME={format:'format',kind:'intention',tone:'ambiance',typeChoice:'typographie',palette:'palette',headline:'titre exact',layering:'calques',noCommercialCTA:'CTA commercial',photo:'photo',focalLengthMm:'focale',aperture:'ouverture',framing:'cadrage',angle:'angle de prise de vue',lightingType:'type de lumière',temperatureK:'température de la lumière'};
const PHOTO_KEYS=new Set(['focalLengthMm','aperture','framing','angle']);
const LIGHT_KEYS={lightingType:'type',temperatureK:'temperatureK'};
const CANON={kind:'kind',tone:'tone',typeChoice:'typeChoice',format:'format',photo:'photo'};
function clauses(input){
 if(typeof input!=='string')return [];
 // Keep punctuation inside quoted titles intact. A colon inside "9:16" is not a boundary.
 const pieces=[];let start=0,close='';
 for(let i=0;i<input.length;i++){
  const c=input[i];
  if(close){if(c===close&&input[i-1]!=='\\')close='';continue;}
  if(c==='«'||c==='"'||c==='“'){close=c==='«'?'»':c==='“'?'”':'"';continue;}
  if(c==='\n'||c===';'||c==='!'||c==='?'||c==='.'&&/\s|$/.test(input[i+1]??'')){
   const exact=/^\s*(?:[-•]\s+)?(?:le\s+)?(?:titre|texte|headline)\s+(?:exact|literal|à reproduire)\b/iu.test(input.slice(start,i));
   pieces.push(input.slice(start,i+(exact&&c!=='\n'&&c!==';'?1:0)));start=i+1;
  }
 }
 pieces.push(input.slice(start));
 return pieces.map(x=>x.trim().replace(/^[-•]\s+/,'')).filter(Boolean).slice(0,100);
}
function masked(s){return s.replace(/«[^»]*»|"[^"]*"|“[^”]*”/g,'""')}
function titleFrom(raw){
 const m=raw.match(/^(?:le\s+)?(?:texte|titre|headline)\s+(?:exact|literal|à reproduire)(?:\s+(?:est|sera))?\s*[:=]\s*(.*?)\s*$/iu);
 if(!m)return null;
 const s=m[1];
 if(!s)return '';
 const quoted=/^(?:«([^»]*)»|“([^”]*)”|"([^"]*)")(?:\s*[.!?])?$/u.exec(s);
 return quoted?(quoted[1]??quoted[2]??quoted[3]):s;
}
function equivalents(field,a,b){
 if(field==='format')return (ratio(a)??String(a).toUpperCase())===(ratio(b)??String(b).toUpperCase());
 if(field==='typeChoice'){
  const width=s=>{const f=fold(String(s));return /ultra[- ]?(?:wide|large)/.test(f)?'ultrawide':/extra[- ]?wide|extended/.test(f)?'wide':/ultra[- ]?condens/.test(f)?'ultracondensed':/condens/.test(f)?'condensed':/grotes/.test(f)?'grotesque':/serif/.test(f)?'serif':f};
  return width(a)===width(b);
 }
 if(field==='palette'){
  const colors=s=>(Array.isArray(s)?s.join(' '):String(s)).match(/#[\da-f]{6}\b/gi)?.map(x=>x.toUpperCase()).join(',')??'';
  return colors(a)===colors(b);
 }
 return a===b;
}
function negativeBefore(s,index){
 // Last clause fragment avoids a negation suppressing a positive correction: "pas de 9:10, mais en 9:16".
 const p=s.slice(0,index).split(/[,;]|\b(?:mais|plutot|ensuite)\b/).at(-1).slice(-37);
 return /\b(?:(?:sans|pas de|pas en|pas un|non|exclure|eviter|evite|ne veux pas)\b|pas d')[^:]{0,23}$/.test(p);
}
function classify(raw,add,deny){
 const title=titleFrom(raw);
 if(title!==null){if(title.trim()&&title.length<=3000)add('headline',title);return true;}
 const f=fold(masked(raw));
 // Reference dimensions or observations are not directives to the target.
 if(/^(?:reference|source|modele|rapport|zone|composition|observations?|notes? visuelles?)(?:\s|:)/.test(f)&&!/^composition\s*:\s*(?:ne|sans|aucun|le sujet)/.test(f))return false;
 let hit=false;
 const take=(field,value)=>{add(field,value);hit=true};
 const reject=(field,value)=>{deny(field,value);hit=true};
 const formatDirective=/\b(?:format|ratio|rapport d'aspect|canevas|toile|vertical|horizontal|carre)\b|^\s*(?:en|passer en)\s+\d|^\s*(?:pas|non)\s+(?:du\s+)?\d/;
 if(formatDirective.test(f)){
  for(const match of f.matchAll(/(?<![\d#])([1-9][0-9]{0,3}\s*[:×x/]\s*[1-9][0-9]{0,3}|a[34]|carre)(?!\d)/gi)){
   const token=match[0],n=token==='carre'?'1:1':/^a[34]$/i.test(token)?token.toUpperCase():ratio(token);
   if(!n)continue;
   if(negativeBefore(f,match.index)||/\b(?:pas|non)\s*$/.test(f.slice(0,match.index)))reject('format',n);else take('format',n);
  }
 }
 if(/\b(?:salutation|v[œo]eux|affiche de voeux|affiche pour souhaiter|simple bon week.end)\b/.test(f)&&!negativeBefore(f,f.search(/salutation|voeux|vœeux|affiche pour souhaiter|simple bon week.end/)))take('kind','greeting');
 if(/\b(?:intention|objectif|type|faire|creer|promouvoir)\b/.test(f)){
  for(const [r,k] of [[/\b(?:publicite|promotion commerciale|vente|offre)\b/,'commercial'],[/\b(?:evenement|invitation|concert)\b/,'event'],[/\b(?:editorial|edition)\b/,'editorial']]){
   const m=r.exec(f);if(!m)continue;
   // "mise en page éditoriale" is style, not intent.
   if(k==='editorial'&&!/\b(?:intention|objectif|type)\b/.test(f))continue;
   if(negativeBefore(f,m.index))reject('kind',k);else take('kind',k);
  }
 }
 if(/\b(?:sans|aucun|aucune|pas de|exclure|eviter)\b[\s\w'-]{0,28}\b(?:cta|promotion|appel a l'achat|appel a l'action)\b/.test(f)){
  take('noCommercialCTA',true);
  if(/sans promotion|aucune promotion|pas de promotion/.test(f))reject('kind','commercial');
 }
 if(/\b(?:ambiance|fond|arriere-plan|lumiere|theme|ton|eclairage)\b/.test(f)){
  for(const [r,k] of [[/\b(?:clair(?:e)?|lumineu(?:x|se)|high-key)\b/,'light'],[/\b(?:sombre|obscur(?:e)?|low-key)\b/,'dark']]){
   for(const m of f.matchAll(new RegExp(r.source,'g')))if(negativeBefore(f,m.index))reject('tone',k);else take('tone',k);
  }
 }
 if(/\bpalette\b/.test(f)){
  const c=f.match(/#[\da-f]{6}\b/g);
  if(c?.length>=2&&c.length<=12&&!negativeBefore(f,f.indexOf(c[0])))take('palette',c.map(x=>x.toUpperCase()).join(', '));
 }
 if(/\b(?:police|typographie|titre|headline)\b/.test(f)){
  const patterns=[[/ultra[- ]?(?:condens\w*|etroite)/,'ultracondensed'],[/ultra[- ]?(?:wide|large)/,'ultrawide'],[/extra[- ]?wide|extended|extra[- ]?large/,'wide'],[/\bcondens(?:ee|[ée]|ed|e)?\b/,'condensed'],[/\b(?:grotesque|grotesk)\b/,'grotesque'],[/\bserif\b/,'serif']];
  const matching=patterns.map(([r,k])=>[r.exec(f),k]).filter(([m])=>m);
  const widths=matching.filter(([m,k])=>k==='condensed'? !/ultra[- ]?$/.test(f.slice(Math.max(0,m.index-8),m.index)):k==='serif'?!/sans[- ]?$/.test(f.slice(Math.max(0,m.index-6),m.index)):true);
  // A grotesque can also be condensed; specificity is about width, not a conflict with family.
  const choices=widths.filter(([,k])=>k!=='grotesque'||!widths.some(([,x])=>!['serif','grotesque'].includes(x)));
  for(const [m,k] of choices)if(negativeBefore(f,m.index))reject('typeChoice',typography[k]);else take('typeChoice',typography[k]);
 }
 if(/\b(?:sans|aucun|pas de|ne veux pas de)\b[\s\w-]{0,23}\b(?:chevauchement|occultation|recouvrement)\b/.test(f))take('layering','no-overlap');
 else if(/\b(?:sujet|portrait|silhouette|photo|cheveux)\b.{0,36}\b(?:devant|occulte|masque|recouvre)\b.{0,26}\b(?:titre|texte|lettre\w*)\b/.test(f)){
  if(!/\bne\b.{0,22}\bpas\b/.test(f))take('layering','partial-text-occlusion');
  else take('layering','no-overlap');
 }else if(/\b(?:sujet|portrait|silhouette|photo)\b.{0,27}\bderriere\b.{0,22}\b(?:titre|texte|lettre\w*)\b/.test(f))take('layering','subject-behind-text');
 if(/\b(?:sans|aucune?|pas de)\s+(?:\w+\s+){0,2}(?:photo|photographie)\b/.test(f))take('photo','no-photo');
 else if(/\b(?:garder|conserver|preserver|ne pas modifier)\b.{0,24}\b(?:photo|image)\b.{0,26}\b(?:fournie|originale|jointe)\b/.test(f))take('photo','preserve-uploaded-photo');
 for(const m of f.matchAll(/\b(?:focale|objectif)\s*(?:fixe|photo|de)?\s*[:=]?\s*(\d{2,3})\s*mm\b/g))if(Number(m[1])>=14&&Number(m[1])<=200){if(negativeBefore(f,m.index))reject('focalLengthMm',Number(m[1]));else take('focalLengthMm',Number(m[1]));}
 for(const m of f.matchAll(/\b(?:ouverture\s*[:=]?\s*)?f\s*\/\s*(\d{1,2}(?:[,.]\d{1,2})?)\b/g)){const n=Number(m[1].replace(',','.'));if(n>=1&&n<=22){if(negativeBefore(f,m.index))reject('aperture',n);else take('aperture',n);}}
 if(/\b(?:lumiere|eclairage|temperature|balance des blancs)\b/.test(f)){
  for(const m of f.matchAll(/\b(\d{4,5})\s*(?:k|kelvins?)\b/g))if(Number(m[1])>=2000&&Number(m[1])<=10000){if(negativeBefore(f,m.index))reject('temperatureK',Number(m[1]));else take('temperatureK',Number(m[1]));}
  for(const [r,t] of [[/\blumiere naturelle\b|\bde jour\b/,'daylight'],[/\bstudio directionnel(?:le)? doux\b|\blumiere douce directionnelle\b/,'soft-directional-studio'],[/\blumiere dure directionnelle\b/,'hard-directional'],[/\blow-key\b/,'low-key']]){
   const m=r.exec(f);if(m){if(negativeBefore(f,m.index))reject('lightingType',t);else take('lightingType',t);}
  }
 }
 if(/\b(?:cadrage|plan|prise de vue|angle)\b/.test(f)){
  for(const [r,t] of [[/\b(?:plein.e pied|en pied|plan large)\b/,'full'],[/\b(?:plan moyen|plan taille)\b/,'medium'],[/\b(?:gros plan|plan serre)\b/,'close']]){
   const m=r.exec(f);if(m){if(negativeBefore(f,m.index))reject('framing',t);else take('framing',t);}
  }
  for(const [r,t] of [[/\bcontre.plongee\b/,'low'],[/(?<!contre-|contre )\bplongee\b/,'high'],[/\ba hauteur des yeux\b/,'eye-level']]){
   const m=r.exec(f);if(m){if(negativeBefore(f,m.index))reject('angle',t);else take('angle',t);}
  }
 }
 return hit;
}
function warning(field,resolution,severity='warning'){return {code:({format:'ratio-conflict',kind:'intent-conflict',tone:'lighting-conflict',typeChoice:'typography-conflict',palette:'palette-conflict',headline:'content-conflict',layering:'layer-conflict',noCommercialCTA:'content-conflict',photo:'brief-conflict',focalLengthMm:'brief-conflict',aperture:'brief-conflict',framing:'brief-conflict',angle:'brief-conflict',lightingType:'lighting-conflict',temperatureK:'lighting-conflict'})[field]??'brief-uncertain',severity,resolution}}
export function resolveBriefSemantics(input={}){
 const base=input&&typeof input==='object'?input:{};
 const state={...base},conflicts=[],notes=new Map(),forbidden=new Map(),unmapped=[];
 const record=(map,key,value)=>{const a=map.get(key)??[];if(!a.some(x=>equivalents(key,x,value)))a.push(value);map.set(key,a)};
 const scene=clauses(base.scene).filter(s=>/^(?:(?:le )?(?:titre|texte) exact|(?:format|ratio|intention|palette|ambiance|typographie)\s*:|(?:sans|aucun|pas de)\b|le sujet\b)/i.test(s));
 const briefs=[...scene,...clauses(base.extra),...clauses(base.brief)];
 for(const raw of briefs)if(!classify(raw,(k,v)=>record(notes,k,v),(k,v)=>record(forbidden,k,v))&&/^\s*(?:format|ratio|titre exact|intention|typographie|palette|canevas|contrainte|directive|ne jamais)\b/i.test(raw))unmapped.push(raw);
 const rejected=(field,value)=>(forbidden.get(field)??[]).some(x=>equivalents(field,x,value));
 const semantic={};
 for(const field of [...new Set([...notes.keys(),...forbidden.keys()])].sort((a,b)=>(b==='kind')-(a==='kind'))){
  const vals=(notes.get(field)??[]),candidates=vals.filter(v=>!rejected(field,v)),label=NAME[field];
  let explicit=CANON[field]?base[CANON[field]]:undefined, selectedKey;
  if(PHOTO_KEYS.has(field))explicit=base.photoDirection?.[field];
  if(own(LIGHT_KEYS,field))explicit=base.lightingDirection?.[LIGHT_KEYS[field]];
  if(field==='palette'&&base.paletteMode==='custom'&&base.palette)explicit=base.palette;
  if(field==='headline'){
   selectedKey=['Occasion / titre','Événement / produit','Événement'].find(k=>own(base.fields,k)&&typeof base.fields[k]==='string'&&base.fields[k].trim());
   if(selectedKey)explicit=base.fields[selectedKey];
  }
  const describe=value=>aliases[value]??(field==='headline'?'saisi dans le formulaire':String(value));
  if(!AUTO.has(explicit)){
   if(vals.some(v=>!equivalents(field,v,explicit))||rejected(field,explicit))conflicts.push(warning(field,'Les notes et le formulaire divergent pour '+label+' ; la valeur du formulaire est conservée ('+describe(explicit)+').'));
   continue;
  }
  if(candidates.length!==1){
   if(candidates.length>1||vals.length>0)conflicts.push(warning(field,'Les notes donnent des consignes incompatibles pour '+label+' ; précise la valeur dans le formulaire.',candidates.length>1?'error':'warning'));
   if(forbidden.has(field))semantic['excluded'+field[0].toUpperCase()+field.slice(1)]=[...forbidden.get(field)];
   continue;
  }
  const value=candidates[0];
  if(CANON[field])state[CANON[field]]=value;
  else if(PHOTO_KEYS.has(field))state.photoDirection={...state.photoDirection,[field]:value};
  else if(own(LIGHT_KEYS,field))state.lightingDirection={...state.lightingDirection,[LIGHT_KEYS[field]]:value};
  else if(field==='palette'){state.paletteMode='custom';state.palette=value;}
  else if(field==='headline'){
   const greeting=['greeting','editorial'].includes(state.kind)||AUTO.has(state.kind)&&/^(?:weekend|greeting|newyear)flyer$/.test(state.command??'');
   state.fields={...base.fields,[greeting?'Occasion / titre':'Événement / produit']:value};
  }else semantic[field]=value;
 }
 if(semantic.noCommercialCTA&&state.kind==='commercial'&&AUTO.has(base.kind))conflicts.push(warning('noCommercialCTA','La direction commerciale est conservée sans CTA ajouté.'));
 if(unmapped.length)conflicts.push(warning('unknown',unmapped.length+' consigne(s) explicite(s) non interprétée(s) automatiquement. Utilise les champs du formulaire pour les rendre contraignantes.'));
 return {state:{...state,semantic},conflicts:conflicts.slice(0,12)};
}

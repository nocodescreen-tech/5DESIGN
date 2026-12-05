import {cleanReferenceTraits,TRAITS_PROMPT} from './visual-reference-traits.mjs';
export const VISUAL_ROLES=['headline','subtitle','subject','shape','contact-shadow','foreground'];
export const VISUAL_MASKS=['hair-edge','silhouette','region'];
export const VISUAL_STRUCTURE_PROMPT='Ajoute une clé structure : {version:1,elements:[{id,role,box:{x,y,width,height},order,confidence}],occlusions:[{front,back,kind,box:{x,y,width,height},confidence}]}. 16 éléments maximum. x/y/width/height sont des nombres de 0 à 1 relatifs au recadrage fourni, origine en haut à gauche. order entier de 0 à 100, bas vers haut. confidence : low, medium, high. Rôles : '+VISUAL_ROLES.join(', ')+'. kind : '+VISUAL_MASKS.join(', ')+'. Associe front/back aux id locaux ; box de l’occlusion doit être dans leur intersection. Indique uniquement les techniques réellement visibles ; n’ajoute jamais texte, marque, identité, ni valeur Photoshop cachée. Si la structure est indéterminable, retourne des listes vides. '+TRAITS_PROMPT;
const ID=/^[a-z][a-z0-9-]{0,39}$/;
const isObject=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const validConfidence=x=>['low','medium','high'].includes(x);
const unit=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=1;
const recordBox=b=>({x:b.x,y:b.y,width:b.width,height:b.height});
export const boxOk=b=>isObject(b)&&['x','y','width','height'].every(k=>unit(b[k]))&&b.width>=.006&&b.height>=.006&&b.x+b.width<=1.000001&&b.y+b.height<=1.000001;
const within=(a,b)=>a.x>=b.x-1e-6&&a.y>=b.y-1e-6&&a.x+a.width<=b.x+b.width+1e-6&&a.y+a.height<=b.y+b.height+1e-6;
export function cleanVisualStructure(raw) {
 const rejected={elements:0,occlusions:0};
 if(!isObject(raw)||raw.version!==1||!Array.isArray(raw.elements)||!Array.isArray(raw.occlusions))return {structure:null,rejected};
 const byId=new Map();
 for(const e of raw.elements.slice(0,16)){
  if(!isObject(e)||typeof e.id!=='string'||!ID.test(e.id)||byId.has(e.id)||!VISUAL_ROLES.includes(e.role)||!boxOk(e.box)||!Number.isInteger(e.order)||e.order<0||e.order>100||!validConfidence(e.confidence)){rejected.elements++;continue;}
  byId.set(e.id,{id:e.id,role:e.role,box:recordBox(e.box),order:e.order,confidence:e.confidence});
 }
 const occlusions=[],relations=new Set();
 for(const o of raw.occlusions.slice(0,12)){
  const front=byId.get(o?.front),back=byId.get(o?.back),key=front?.id+':'+back?.id;
  if(!front||!back||front.order<=back.order||relations.has(key)||!VISUAL_MASKS.includes(o.kind)||!boxOk(o.box)||!validConfidence(o.confidence)||!within(o.box,front.box)||!within(o.box,back.box)){rejected.occlusions++;continue;}
  relations.add(key);
  occlusions.push({front:front.id,back:back.id,kind:o.kind,box:recordBox(o.box),confidence:o.confidence});
 }
 rejected.elements+=Math.max(0,raw.elements.length-16);rejected.occlusions+=Math.max(0,raw.occlusions.length-12);
 const structure={version:1,elements:[...byId.values()],occlusions,...(raw.traits?{traits:cleanReferenceTraits(raw.traits)}:{})};
 return {structure,rejected};
}

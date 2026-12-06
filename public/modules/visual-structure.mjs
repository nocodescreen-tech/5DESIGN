import {cleanReferenceTraits,TRAITS_PROMPT} from './visual-reference-traits.mjs';
export const VISUAL_ROLES=['headline','subtitle','brand','subject','shape','contact-shadow','foreground'];
export const VISUAL_MASKS=['hair-edge','silhouette','region'];
export const FOREGROUND_OBJECTS=['stylus','phone','tablet','prop','accessory','hand','game-controller','ledge','interface-strip','other'];
export const VISUAL_STRUCTURE_PROMPT='Ajoute une clé structure : {version:1,elements:[{id,role,box:{x,y,width,height},order,confidence,lines?,lineBoxes?,object?,rotation?}],occlusions:[{front,back,kind,box:{x,y,width,height},confidence,line?}]}. 16 éléments maximum. x/y/width/height sont des nombres de 0 à 1 relatifs au recadrage fourni, origine en haut à gauche. order entier de 0 à 100, bas vers haut. confidence : low, medium, high. Rôles : '+VISUAL_ROLES.join(', ')+'. kind : '+VISUAL_MASKS.join(', ')+'. Un logo ou nom de marque est brand et jamais headline ; ne transcris pas sa marque. Une manette de jeu est foreground avec object=game-controller (jamais stylus). Un panneau ou rebord indépendant qui masque le buste est foreground avec object=ledge ; décris son ordre relatif au titre et aux bras. Distingue les mains devant le titre et n’invente aucun masque. Pour le vrai titre (headline), lines est un tableau des lignes lisibles dans l’ordre, une chaîne par ligne ; si le titre est coupé ou ambigu, omets lines plutôt que de deviner. lineBoxes est facultatif, un rectangle serré par ligne, dans le même ordre. N’y inclus jamais les informations de contact, marques, CTA ni texte situé sur un écran. Distingue le sujet photo ou l’appareil principal, les barres et panneaux de son écran (shape si intégrés à l’écran, foreground avec object=interface-strip si bande d’interface graphique séparée, jamais headline), et le stylet physique séparé (foreground, object=stylus). object n’est permis que pour foreground : '+FOREGROUND_OBJECTS.join(', ')+'. Pour un objet de premier plan nettement incliné, rotation peut indiquer l’angle estimé entre -180 et +180 degrés (sens horaire positif) ; omets si l’angle est indéterminable. Un téléphone, une tablette ou un stylet doit avoir son propre id et son vrai rectangle, jamais l’enveloppe globale du sujet. Déclare l’occlusion seulement si un objet réellement devant recouvre des lettres visibles : front et back sont deux id locaux distincts, et box est la petite surface réellement occultée à l’intérieur de l’intersection, pas le rectangle entier du titre ni celui de l’objet. Pour un stylet qui passe devant une ligne du titre, front est le stylet, back est le titre, kind=region et line donne le numéro de la ligne (1 = première), seulement si cette ligne est identifiable. Ne confonds pas un panneau UI ou deux cadres qui se touchent avec une occultation. Indique uniquement les techniques visibles ; ne récupère ni contact, marque, identité, autre texte ni valeur Photoshop cachée. Si la structure est indéterminable, retourne des listes vides. '+TRAITS_PROMPT;
const ID=/^[a-z][a-z0-9-]{0,39}$/;
const isObject=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const validConfidence=x=>['low','medium','high'].includes(x);
const unit=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=1;
const recordBox=b=>({x:b.x,y:b.y,width:b.width,height:b.height});
const boxAt=(b,min)=>isObject(b)&&['x','y','width','height'].every(k=>unit(b[k]))&&b.width>=min&&b.height>=min&&b.x+b.width<=1.000001&&b.y+b.height<=1.000001;
export const boxOk=b=>boxAt(b,.006);
const within=(a,b)=>a.x>=b.x-1e-6&&a.y>=b.y-1e-6&&a.x+a.width<=b.x+b.width+1e-6&&a.y+a.height<=b.y+b.height+1e-6;
const contact=/(?:[a-z0-9._%+-]+\s*@|(?:^|\s)@[\p{L}\p{N}_.-]+|\b(?:https?:\s*\/\/|www\.|wa\.me\/|mailto:|tel:)|\b[\p{L}\p{N}-]{2,}\.(?:com|net|org|edu|cd|fr|io|app|co|biz)\b)/iu;
function containsContact(s){
 // Numeric runs are contact-like only when long enough to be a phone number;
 // everyday flyer titles like “Formation 2026” remain valid.
 const possible=s.match(/\+?\d[\d\s(). -]*\d/g)||[];
 return contact.test(s)||possible.some(run=>run.replace(/\D/g,'').length>=7);
}
function headlineLines(value){
 if(!Array.isArray(value)||value.length<1||value.length>8||!value.every(x=>typeof x==='string'&&x.trim()&&x.length<=120&&!/[\p{Cc}\p{Cf}]/u.test(x)))return null;
 const lines=value.map(x=>x.trim());
 if(containsContact(lines.join(' ')))return null;
 return lines;
}
export function cleanVisualStructure(raw) {
 const rejected={elements:0,occlusions:0};
 if(!isObject(raw)||raw.version!==1||!Array.isArray(raw.elements)||!Array.isArray(raw.occlusions))return {structure:null,rejected};
 const byId=new Map();
 for(const e of raw.elements.slice(0,16)){
  if(!isObject(e)||typeof e.id!=='string'||!ID.test(e.id)||byId.has(e.id)||!VISUAL_ROLES.includes(e.role)||!boxAt(e.box,e.role==='foreground'?.001:.006)||!Number.isInteger(e.order)||e.order<0||e.order>100||!validConfidence(e.confidence)){rejected.elements++;continue;}
  const role=e.role==='headline'&&/^(?:logo|brand|branding|logotype|marque|watermark|signature)(?:-|[0-9]|$)/.test(e.id)?'brand':e.role;
  const item={id:e.id,role,box:recordBox(e.box),order:e.order,confidence:e.confidence};
  if(role==='headline'){
   const lines=headlineLines(e.lines);
   if(lines){
    item.lines=lines;
    if(Array.isArray(e.lineBoxes)&&e.lineBoxes.length===lines.length&&e.lineBoxes.every(b=>boxAt(b,.001)&&within(b,item.box)))item.lineBoxes=e.lineBoxes.map(recordBox);
   }
  }
  if(e.role==='foreground'){
   if(/^(?:game-)?controller(?:-|[0-9]|$)|^manette(?:-|[0-9]|$)/.test(e.id)&&(!e.object||['stylus','prop','other'].includes(e.object)))item.object='game-controller';
   else if(FOREGROUND_OBJECTS.includes(e.object))item.object=e.object;
   if(Number.isFinite(e.rotation)&&Math.abs(e.rotation)<=180)item.rotation=e.rotation;
  }
  byId.set(e.id,item);
 }
 const occlusions=[],relations=new Map();
 for(const o of raw.occlusions.slice(0,12)){
  const front=byId.get(o?.front),back=byId.get(o?.back),key=front?.id+':'+back?.id;
  const hasLine=o?.line!==undefined,line=hasLine?o.line:0,prior=relations.get(key);
  const badLine=hasLine&&(!Number.isInteger(line)||line<1||back?.role!=='headline'||!back.lines||line>back.lines.length||back.lineBoxes&&!within(o.box??{},back.lineBoxes[line-1]));
  if(!front||!back||front===back||front.order<=back.order||prior?.has(line)||prior?.has(0)||(!hasLine&&prior?.size)||!VISUAL_MASKS.includes(o.kind)||(front.object==='stylus'&&o.kind!=='region')||!boxAt(o.box,front.role==='foreground'?.001:.006)||!validConfidence(o.confidence)||!within(o.box,front.box)||!within(o.box,back.box)||badLine){rejected.occlusions++;continue;}
  if(!prior)relations.set(key,new Set());
  relations.get(key).add(line);
  occlusions.push({front:front.id,back:back.id,kind:o.kind,box:recordBox(o.box),confidence:o.confidence,...(hasLine?{line}:{})});
 }
 rejected.elements+=Math.max(0,raw.elements.length-16);rejected.occlusions+=Math.max(0,raw.occlusions.length-12);
 const structure={version:1,elements:[...byId.values()],occlusions,...(raw.traits?{traits:cleanReferenceTraits(raw.traits)}:{})};
 return {structure,rejected};
}

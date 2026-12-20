import {requestLabWithCooldown} from './modules/lab-cooldown.mjs';
import {mountRasterOverlayEditor} from './modules/raster-overlay-editor.mjs';
import {mountLiveCardEditor} from './modules/live-card-editor.mjs';
import {rebaseLiveText} from './modules/design-live-geometry.mjs';
import {mountFlyerEvidence} from './modules/flyer-evidence.mjs';
import {briefFromLabReport,labBriefSections} from './modules/lab-report-brief.mjs';
import {cleanSourceLayout} from './modules/source-layout.mjs';
import {makeOriginalDesignIR,originalFingerprint,originalTypes,maxOriginalBytes} from './modules/original-artwork.mjs';
import {withReviewedReference} from './modules/reviewed-reference.mjs';
import {prepareRenderReview} from './modules/render-quality.mjs';
import {collectVisualObservations,visualReportToDesignIR} from './modules/visual-to-design-ir.mjs';
import {buildDesignIR} from './modules/design-ir.mjs';
import {compileDesignIR,reconcileDesignIR} from './modules/design-ir-compiler.mjs';
import {mountDesignIRInspector} from './modules/design-ir-inspector.mjs';
import {generate,optionsFor,validate,EFFECT_GROUPS,EMOTIONS,visualDirection,enrichCatalog,fieldNames,kindFor,creativeProfile,activeFields} from './engine.mjs';
import {planAdaptiveRegions,buildCoverageReport,mergeLabRegion} from './modules/visual-intelligence.mjs';
const $=id=>document.getElementById(id),el=(tag,text,cls)=>{const x=document.createElement(tag);if(text!=null)x.textContent=text;if(cls)x.className=cls;return x};
const btn=(label,fn,cls='secondary')=>{const b=el('button',label,cls);b.type='button';b.onclick=fn;return b};
const select=(target,items,value)=>{target.replaceChildren(...items.map(([v,t])=>{const o=el('option',t);o.value=v;return o}));target.value=items.some(x=>x[0]===value)?value:items[0]?.[0]||''};
const formats=['9:16','9:10','4:5','1:1','3:4','2:3','16:9','3:1','A4','A3'],supports=['main-flyer','teaser','guest-reveal','registration','event-tickets','countdown','today-flyer','thank-you','full-campaign'];
const labels=['Événement / produit','Nom / organisateur','Date et heure','Lieu','Prix et devise','Contacts et réseaux','Informations complémentaires'];
let refreshing=null;async function apiFetch(path,options={}){let r=await fetch(path,{...options,cache:'no-store'});if(r.status!==401)return r;if(!refreshing)refreshing=fetch('/auth/refresh',{method:'POST',cache:'no-store'}).then(x=>x.ok).finally(()=>{refreshing=null});if(await refreshing){r=await fetch(path,{...options,cache:'no-store'});if(r.status!==401)return r}location.replace('/login');throw Error('Session expirée');}
async function signOut(){try{const r=await fetch('/auth/logout',{method:'POST'});if(!r.ok)throw Error('Déconnexion impossible');location.replace('/login')}catch(e){notify(e.message)}}$('logout').onclick=signOut;$('mobileLogout').onclick=signOut;
let base;try{const r=await apiFetch('/catalog.json');if(!r.ok)throw Error('Catalogue inaccessible ('+r.status+')');base=enrichCatalog(await r.json());}catch(e){const startup=$('startup');startup.replaceChildren(el('strong','Impossible de charger le catalogue'),el('small',e.message),btn('Réessayer',()=>location.reload(),'primary'));throw e;}let aiSequence=0,localCommand='';let catalog=structuredClone(base),favorites=new Set(),projects=[],currentId=null,lastCommand='',timer,fields={};
const keys=['projectName','command','mode','style','reference','format','language','quality','paletteMode','palette','photo','support','extra','emotion','effectIntensity','kind','tone','scene','typeChoice','detailLevel'];
function notify(s){$('notice').textContent=s;$('notice').hidden=false;clearTimeout(timer);timer=setTimeout(()=>$('notice').hidden=true,5000)}
async function api(n,method='GET',id='',body){const r=await apiFetch('/api/'+n+(id?'/'+encodeURIComponent(id):''),{method,headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined});const d=await r.json();if(!r.ok)throw Error(d.error||'Erreur API');return d}
async function refresh(){const [custom,favs,p]=await Promise.all([api('references'),api('favorites'),api('projects')]);catalog.references=[...base.references.map(r=>({...r,...custom.find(x=>x.id===r.id)})),...custom.filter(x=>!base.references.some(b=>b.id===x.id))];favorites=new Set(favs.map(x=>x.id));projects=p;$('count-ref').textContent=catalog.references.length}
let currentStep=0;function setStep(n){currentStep=Math.max(0,Math.min(2,n));document.querySelectorAll('[data-panel]').forEach(p=>p.hidden=Number(p.dataset.panel)!==currentStep);document.querySelectorAll('[data-step]').forEach(b=>{const a=Number(b.dataset.step)===currentStep;b.classList.toggle('active',a);b.setAttribute('aria-pressed',String(a))});$('stepPrev').disabled=currentStep===0;$('stepNext').textContent=currentStep===2?'Voir la commande':'Continuer';$('stepProgress').textContent='Étape '+(currentStep+1)+' / 3'}document.querySelectorAll('[data-step]').forEach(b=>b.onclick=()=>setStep(Number(b.dataset.step)));$('stepPrev').onclick=()=>setStep(currentStep-1);$('stepNext').onclick=()=>{if(currentStep===2){$('output').scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});$('output').focus({preventScroll:true})}else setStep(currentStep+1)};setStep(0);
function show(page){const intros={overview:'Vue d’ensemble de votre OS créatif.',studio:'Transformez une idée en direction artistique précise.',library:'Explorez les styles, palettes et compositions du Vault.',reverse:'Reconstruisez la structure par calques et plans.',dna:'Extrayez et mixez les signatures visuelles.',knowledge:'Consultez l’encyclopédie graphique structurée.','quality-page':'Contrôlez la cohérence et la checklist pré-export.',brands:'Gérez les identités visuelles et chartes.',campaigns:'Déclinez vos campagnes multi-formats.',projects:'Retrouvez et organisez vos briefs sauvegardés.',settings:'Paramètres d’affichage et préférences.',guide:'Maîtrisez les commandes et standards créatifs.'};const heads={overview:'Overview V10',studio:'Studio de commandes & Copilot',library:'Template Vault',reverse:'Reverse Design Engine',dna:'Visual DNA Engine',knowledge:'Knowledge Base','quality-page':'Quality Control',brands:'Brand Studio',campaigns:'Campaign Studio',projects:'Projets enregistrés',settings:'Paramètres',guide:'Guide & commandes'};document.querySelectorAll('.page').forEach(s=>s.hidden=s.id!==page);document.querySelectorAll('#nav button').forEach(b=>{const a=b.dataset.page===page;b.classList.toggle('active',a);if(a)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')});$('pageIntro').textContent=intros[page]||intros.studio;$('heading').textContent=heads[page]||heads.studio;if(page==='library')renderLibrary();if(page==='projects')renderProjects();window.scrollTo(0,0)}
$('nav').onclick=e=>{const b=e.target.closest('button[data-page]');if(b)show(b.dataset.page)};
const commands=[...catalog.categories.map(c=>[c.cmd,c.name+' /'+c.cmd]),...Object.keys(catalog.aliases).map(c=>[c,'Alias /'+c])];select($('command'),commands,'churcheventflyer');select($('format'),formats.map(x=>[x,x]),'9:16');select($('support'),supports.map(x=>[x,x.replaceAll('-',' ')]),'main-flyer');select($('filter'),[['all','Toutes les catégories'],...catalog.categories.map(c=>[c.cmd,c.name])],'all');
select($('emotion'),EMOTIONS.map(x=>[x,x==='auto'?'Automatique — selon la catégorie':x.charAt(0).toUpperCase()+x.slice(1)]),'auto');
const effectLabels={clean:'Minimal — effets subtils',prism:'Prisme',grain:'Grain',paper:'Papier',smoke:'Fumée','torn-paper':'Papier déchiré','light-leak':'Fuite de lumière','rim-light':'Contre-jour'};
function setEffects(list=[]){const root=$('effects');root.replaceChildren();for(const [name,items] of [['Intensité minimale',['clean']],...Object.entries(EFFECT_GROUPS)]){const section=el('details',null,'effect-group');section.append(el('summary',name+' · '+items.length));const chips=el('div',null,'chips');for(const x of items){const l=el('label'),i=el('input');i.type='checkbox';i.value=x;i.checked=list.includes(x);i.onchange=()=>{if(i.checked&&x==='clean')root.querySelectorAll('input').forEach(j=>{if(j!==i)j.checked=false});else if(i.checked)root.querySelector('input[value="clean"]').checked=false;update()};l.append(i,document.createTextNode(effectLabels[x]||x.replaceAll('-',' ')));chips.append(l)}section.append(chips);section.open=items.some(x=>list.includes(x));root.append(section)}filterEffects()}
function filterEffects(){const q=$('effectSearch').value.trim().toLowerCase();$('effects').querySelectorAll('details').forEach(d=>{let matches=0;d.querySelectorAll('label').forEach(l=>{l.hidden=!!q&&!l.textContent.toLowerCase().includes(q)&&!l.querySelector('input').value.includes(q);if(!l.hidden)matches++});d.hidden=matches===0;if(q&&matches)d.open=true})}
$('effectSearch').oninput=filterEffects;$('effectAuto').onclick=()=>{setEffects([]);$('effectSearch').value='';filterEffects();update()};
function fieldInputs(){const s={command:$('command').value,kind:$('kind').value};$('fields').replaceChildren();$('intentHint').textContent=({greeting:'Salutation : aucun lien, lieu, prix ou contact requis.',editorial:'Message éditorial : pas de détails commerciaux imposés.',event:'Événement : seuls les détails utiles et fournis seront utilisés.',commercial:'Publicité : offre, bénéfices et contact si nécessaires.'})[kindFor(catalog,s)];if($('mode').value==='custom')for(const k of fieldNames(catalog,s)){const l=el('label',k),i=el(/Message|complémentaires/.test(k)?'textarea':'input');i.value=fields[k]||((k==='Occasion / titre')?fields['Événement / produit']||'':'');i.placeholder=/facultatif/.test(k)?'Facultatif':'';i.oninput=()=>{fields[k]=i.value;update({preserveEditedLayout:true})};i.onblur=()=>{liveTextSeed=null;};l.append(i);$('fields').append(l)}}
function setChoices(style='auto',reference='auto'){const o=optionsFor(catalog,$('command').value);select($('style'),[['auto','Automatique'],...o.styles.map(x=>[x,x])],style);select($('reference'),[['auto','Automatique'],...o.refs.map(r=>[r.id,r.id+' — '+r.name])],reference);$('fieldHint').textContent=o.category?.inputs||'Adapter les informations au projet.';fieldInputs();update()}
function state(){return {...Object.fromEntries(keys.map(k=>[k,$(k).value])),research:$('research').checked,overlays:[...$('effects').querySelectorAll('input:checked')].map(x=>x.value),fields:$('mode').value==='custom'?Object.fromEntries(activeFields(catalog,{command:$('command').value,kind:$('kind').value,fields})):{}}}
function swatches(colors=[]){const d=el('div',null,'swatches');for(const c of colors){if(!/^#[0-9a-f]{6}$/i.test(c))continue;const b=btn('',()=>copy(c),'swatch');b.style.background=c;b.title=c;b.setAttribute('aria-label','Copier '+c);d.append(b)}return d}
function picture(r){const makePlaceholder=()=>{const p=el('div',null,'ref-placeholder'),colors=el('div',null,'placeholder-palette');for(const c of r.palette||[]){if(/^#[0-9a-f]{6}$/i.test(c)){const dot=el('i');dot.style.background=c;colors.append(dot)}}p.append(el('strong',r.id),colors,el('small','Visuel privé à importer'));return p};const src=localRefImages.has(r.id)?localRefImages.get(r.id):r.imageUrl?r.imageUrl:r.image?.startsWith('data:image/')?r.image:null;if(!src)return makePlaceholder();const i=el('img');i.src=src;i.alt=r.name;i.loading='lazy';i.onerror=()=>i.replaceWith(makePlaceholder());return i}
let liveTextSeed=null,designResult=null,baselineContent=[],restoredIR=null,restoredLegacyCommand='',referenceMeasurements=null,referenceApplication=null;
const usesDesignIR=()=>$('commandEngine').value==='v11';
const inspector=mountDesignIRInspector($('designIRInspector'),{validateMove(next){
 const check=reconcileDesignIR(next,{expectedContent:baselineContent});
 return check.valid?'':'Déplacement non appliqué : '+(check.issues.find(i=>i.severity==='error')?.message??'maquette invalide.');
},onChange(next){
 liveTextSeed=null;
 const prev=designResult?.ir?.referencePolicy;
 if(referenceApplication&&next.referencePolicy.id===referenceApplication.seed.referencePolicy.id&&JSON.stringify(next.referencePolicy.dimensions)!==JSON.stringify(prev?.dimensions)){
  const seed=structuredClone(referenceApplication.seed);
  seed.referencePolicy.dimensions=structuredClone(next.referencePolicy.dimensions);
  const rebuilt=visualReportToDesignIR(seed,referenceApplication.report,{locks:referenceApplication.locks});
  next=rebuilt.ir;
  setLabTransferStatus(referenceApplication,rebuilt.notices);
  if(rebuilt.notices.length)notify(rebuilt.notices[0]);
 }
 designResult=reconcileDesignIR(next,{expectedContent:baselineContent});
 inspector.set(designResult.ir,designResult.issues);
 drawDesignResult();
}});
const liveEditorButton=btn('Éditer la maquette en direct',()=>{
 const panel=$('designIRPanel');panel.open=true;panel.scrollIntoView({block:'start',behavior:'instant'});panel.querySelector('summary')?.focus({preventScroll:true});
},'primary');liveEditorButton.id='startDesignLive';
$('designIRPanel').before(liveEditorButton);
function drawDesignResult(){
 localCommand=designResult?.outputs?.command??'';lastCommand=localCommand;
 $('output').textContent=lastCommand||'Compilation bloquée : consulte les conflits dans l’inspecteur.';
 $('outputCount').textContent=lastCommand.length.toLocaleString('fr')+' caractères';
 $('irDownload').disabled=!designResult?.valid;$('copy').disabled=!designResult?.valid;$('download').disabled=!designResult?.valid;
 $('aiStatus').textContent=designResult?.valid?'V11 · commande compilée depuis DesignIR':'V11 · conflits à corriger';
 $('warnings').replaceChildren(...(designResult?.issues??[]).map(i=>el('p',i.message,'warning')));
}
$('renderQualityRun').onclick=async()=>{
 const button=$('renderQualityRun'),out=$('renderQualityResult'),file=$('renderQualityImage').files[0],current=designResult;
 if(!usesDesignIR()||!current?.valid){out.textContent='Compile une commande DesignIR valide avant l’évaluation.';return}
 if(!file){out.textContent='Choisis l’image finale à comparer.';return}
 button.disabled=true;out.textContent='Mesures et critique du rendu en cours…';
 try{
  const prepared=await prepareRenderReview(file);
  const result=await aiRequest('review-render',{ir:current.ir,...prepared});
  if(designResult!==current){out.textContent='La composition a changé. Relance le contrôle.';return}
  const m=result.measurements;
  out.replaceChildren(el('strong','Contrôle de l’image · '+(result.visual.status==='complete'?'mesures et observations IA':'mesures disponibles · modèle indisponible')),
   el('p','Source '+(m.source?.width??m.preview.width)+' × '+(m.source?.height??m.preview.height)+' px · cible '+m.expected.width+' × '+m.expected.height+' px ('+m.expected.ratio+').'),
   ...(result.findings.length?result.findings.map(f=>{const row=el('div',null,'review-row');row.append(el('b',f.area+' · '+f.severity+' · '+f.provenance),el('p',f.detail));if(f.suggestion)row.append(el('p',f.suggestion));return row}):[el('p','Aucun écart signalé sur les éléments évalués.')]));
 }catch(e){out.textContent=e.message}finally{button.disabled=false}
};
$('commandEngine').onchange=()=>{referenceApplication=null;setLabTransferStatus(null);restoredIR=null;restoredLegacyCommand='';update()};
$('irDownload').onclick=()=>{const type=$('irExport').value,content=designResult?.outputs?.[type];if(!content)return;const ext=type==='json'?'json':type==='svg'?'svg':'txt';download(content,'5design-'+type+'.'+ext,type==='json'?'application/json':type==='svg'?'image/svg+xml':'text/plain')};
function update({preserveEditedLayout=false}={}){if(preserveEditedLayout)liveTextSeed??=designResult?.ir;else liveTextSeed=null;const carriedReference=referenceApplication;referenceApplication=null;const s={...state(),referenceMeasurements},r=catalog.references.find(r=>r.id===s.reference);const v=visualDirection(catalog,s),p=creativeProfile(catalog,s);$('scenePreview').textContent=s.scene||p.scene;$('intentBadge').textContent=({greeting:'Salutation',event:'Événement',commercial:'Publicité',editorial:'Éditorial'})[kindFor(catalog,s)];$('count-category').textContent=catalog.categories.length;$('count-command').textContent=catalog.categories.length+Object.keys(catalog.aliases).length;$('visualEmotion').textContent=v.emotion;$('visualEffects').textContent=v.effects.join(' · ');$('visualType').textContent=v.typography;$('paletteLabel').hidden=s.paletteMode!=='custom';$('selectedRef').replaceChildren();if(r){const d=el('div',null,'mini-ref');d.append(el('span',r.id+' · '+r.type),btn('Fiche',()=>openRef(r)));$('selectedRef').append(d)}$('swatches').replaceChildren(swatches(s.paletteMode==='reference'?r?.palette:s.paletteMode==='custom'?s.palette.split(/[,\s]+/):p.palette.split(/[,\s]+/)));aiSequence++;$('conceptResults').replaceChildren();const useV11=usesDesignIR();liveEditorButton.hidden=!useV11;$('designIRPanel').hidden=!useV11;$('renderQualityPanel').hidden=!useV11;$('irExport').disabled=!useV11;
if(useV11){const baseIR=buildDesignIR(catalog,s);baselineContent=baseIR.content;let ir=restoredIR??baseIR;let transferNotices=[];restoredIR=null;if(carriedReference){const seed=withLabPolicy(baseIR,carriedReference.report,carriedReference.seed.referencePolicy.dimensions);const locks=labLocks(s);const result=visualReportToDesignIR(seed,carriedReference.report,{locks});if(result.applied){ir=result.ir;referenceApplication={seed,report:carriedReference.report,locks};}transferNotices=result.notices;}if(preserveEditedLayout){const edited=rebaseLiveText(liveTextSeed,ir);if(edited){const merged=reconcileDesignIR(edited,{expectedContent:baselineContent});if(merged.valid){ir=merged.ir;liveTextSeed=ir;}}}designResult={ir,...compileDesignIR(ir,{expectedContent:baselineContent})};inspector.set(ir,[...designResult.issues,...labIssues(transferNotices)],{resetHistory:true});setLabTransferStatus(referenceApplication,transferNotices);$('visualType').textContent=ir.typography?.[0]?.widthClass??'Automatique';drawDesignResult()}
else{designResult=null;localCommand=restoredLegacyCommand||generate(catalog,s);restoredLegacyCommand='';lastCommand=localCommand;$('aiStatus').textContent='V10 · compatibilité';$('output').textContent=lastCommand;$('outputCount').textContent=lastCommand.length.toLocaleString('fr')+' caractères';$('warnings').replaceChildren(...validate(s).map(w=>el('p',w,'warning')));$('irDownload').disabled=true;$('copy').disabled=false;$('download').disabled=false;}refreshLiveAdvice(s,p,v)}
$('form').onsubmit=e=>e.preventDefault();$('command').onchange=()=>{$('kind').value='auto';setChoices()};$('kind').onchange=()=>{fieldInputs();update()};$('mode').onchange=()=>{fieldInputs();update()};$('style').onchange=()=>{$('reference').value='auto';update()};$('reference').onchange=()=>{const r=catalog.references.find(x=>x.id===$('reference').value);if(r)$('style').value=r.style;update()};for(const k of keys.filter(k=>!['command','mode','style','reference'].includes(k)))$(k).addEventListener('input',update);$('research').onchange=update;
function load(s,id=null,storedCommand=''){clearOriginalBrief();referenceApplication=null;setLabTransferStatus(null);resetChat();currentId=id;$('commandEngine').value=s.commandEngine??(s.designIR||!id?'v11':'legacy');restoredIR=s.designIR??null;restoredLegacyCommand=storedCommand;referenceMeasurements=s.referenceMeasurements??null;fields={...(s.fields||{})};for(const [k,v] of Object.entries({kind:'auto',tone:'auto',scene:'',typeChoice:'auto',detailLevel:'standard'}))$(k).value=s[k]??v;$('emotion').value=s.emotion||'auto';$('effectIntensity').value=s.effectIntensity||'balanced';$('effectSearch').value='';for(const k of keys)if(s[k]!=null)$(k).value=s[k];$('research').checked=s.research!==false;setEffects(s.overlays||[]);setChoices(s.style,s.reference);setStep(0);show('studio')}
function reset(){load({projectName:'',command:'weekendflyer',mode:'custom',style:'auto',reference:'auto',format:'9:16',language:'fr',quality:'premium',paletteMode:'auto',palette:'',overlays:[],photo:'auto',support:'main-flyer',research:true,extra:'',fields:{}},null)}$('new').onclick=reset;$('quickGreeting').onclick=()=>load({...state(),command:'weekendflyer',kind:'auto',mode:'custom',reference:'auto',style:'auto',tone:'light',scene:'',fields:{'Occasion / titre':'Bon week-end','Message principal':'Prenez le temps de souffler, de sourire et de profiter de chaque instant.'}},null);$('quickNewYear').onclick=()=>load({...state(),command:'newyearflyer',kind:'auto',mode:'custom',reference:'auto',style:'auto',tone:'light',scene:'',fields:{'Occasion / titre':'Bonne année','Message principal':'Que cette nouvelle année vous apporte paix, joie et réussite.'}},null);$('quickEvent').onclick=()=>load({...state(),command:'eventcampaignflyer',kind:'event',mode:'custom',reference:'auto',style:'auto',scene:'',fields:{}},null);
async function copy(t){try{await navigator.clipboard.writeText(t);notify('Commande copiée.')}catch{const x=el('textarea');x.value=t;document.body.append(x);x.select();const ok=document.execCommand('copy');x.remove();notify(ok?'Copié.':'Sélectionne le texte manuellement.')}}
function download(data,name,type='text/plain'){const u=URL.createObjectURL(new Blob([data],{type})),a=el('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}
let localRefImages=new Map();let compressedMemory='',compressionBusy=false;let chatHistory=[],chatBusy=false,chatController=null,chatGeneration=0,liveTimer=null,lastLiveKey='',lastLiveAt=0,creativeSuggestion='',chatProjectEpoch=0;let savedPreferences={};let visualNotes='';let visionVersion=0;
const aiLabels={concept:'CONCEPT',composition:'COMPOSITION',typography:'TYPOGRAPHIE',lighting:'LUMIÈRE',effects:'EFFETS',photo:'PHOTO',copy:'TEXTES',constraints:'CONTRAINTES'};
function describeBrief(b){return Object.entries(b).map(([k,v])=>(aiLabels[k]||k)+' : '+v).join('\n')}
function applyConcept(b,original){if(usesDesignIR()){$('aiResults').textContent=describeBrief(b);$('aiResults').hidden=false;return}const lines=original.split('\n'),stop=lines.findIndex(x=>x.startsWith('RECHERCHE'));lastCommand=[...lines.slice(0,stop<0?lines.length:stop),...lines.filter(x=>/^(RECHERCHE|Référence :)/.test(x)),'','DIRECTION ARTISTIQUE — respecter les données prioritaires',describeBrief(b),'Contrôle qualité : netteté, typographie droite, effets motivés, aucune donnée inventée.'].join('\n');$('output').textContent=lastCommand;$('outputCount').textContent=lastCommand.length.toLocaleString('fr')+' caractères'}
$('aiVision').onclick=async()=>{const file=$('aiImage').files[0];if(!file){$('aiStatus').textContent='Choisis une image de référence.';return}const b=$('aiVision'),v=++visionVersion;b.disabled=true;$('aiStatus').textContent='Analyse visuelle NVIDIA…';try{const im=await createImageBitmap(file),c=el('canvas');const scale=Math.min(1,640/Math.max(im.width,im.height));c.width=Math.max(1,Math.round(im.width*scale));c.height=Math.max(1,Math.round(im.height*scale));c.getContext('2d').drawImage(im,0,0,c.width,c.height);im.close();let data=c.toDataURL('image/jpeg',.7);if(data.length>95000)data=c.toDataURL('image/jpeg',.42);if(data.length>95000)throw Error('Image trop détaillée : réduis sa taille.');const d=await aiRequest('vision',{image:data});if(v!==visionVersion)return;visualNotes=Object.entries(d.brief).filter(([k])=>k!=='copy').map(([k,v])=>(aiLabels[k]||k)+' : '+v).join('\n');$('aiResults').textContent=visualNotes;$('aiResults').hidden=false;$('aiStatus').textContent='Référence analysée · '+d.model;$('useVision').disabled=false}catch(e){$('aiStatus').textContent=e.message}finally{b.disabled=false}};
$('aiImage').onchange=()=>{visionVersion++;visualNotes='';$('useVision').disabled=true};
$('useVision').onclick=()=>{if(!visualNotes)return;$('scene').value=visualNotes.slice(0,3500);update();notify('Analyse intégrée à la composition.')};
$('aiConcepts').onclick=async()=>{const b=$('aiConcepts'),seq=aiSequence,original=localCommand;b.disabled=true;$('aiStatus').textContent='Trois directions artistiques…';try{const d=await aiRequest('concepts',{brief:preferenceBrief(original),mode:$('aiMode').value});if(seq!==aiSequence)return;$('conceptResults').replaceChildren(...d.variants.map((v,i)=>{const card=el('article',null,'concept-card');card.append(el('small','DIRECTION '+(i+1)),el('strong',v.concept),el('p',v.composition),btn('Choisir cette direction',()=>{if(seq!==aiSequence){notify('Le brief a changé.');return}applyConcept(v,original);$('aiStatus').textContent='Direction '+(i+1)+' · '+d.model},'primary'));return card}));$('aiStatus').textContent='3 propositions · '+d.model}catch(e){$('aiStatus').textContent=e.message}finally{b.disabled=false}};
$('pinterestSearch').onclick=()=>{const p=creativeProfile(catalog,state());const q=(p.query+' '+($('style').value==='auto'?'':$('style').value)).trim();window.open('https://www.pinterest.com/search/pins/?q='+encodeURIComponent(q),'_blank','noopener,noreferrer')};
function preferenceBrief(original){return savedPreferences.notes?original+'\nPréférences personnelles (secondaires aux instructions du projet) : '+savedPreferences.notes:original}
async function loadPreferences(){try{const r=await apiFetch('/api/preferences');if(!r.ok)throw Error('Préférences indisponibles');savedPreferences=await r.json();$('prefNotes').value=savedPreferences.notes||'';$('aiMode').value=savedPreferences.mode||'balanced'}catch(e){$('prefStatus').textContent=e.message}}
$('savePrefs').onclick=async()=>{const b=$('savePrefs');b.disabled=true;try{const r=await apiFetch('/api/preferences',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({notes:$('prefNotes').value,mode:$('aiMode').value})});if(!r.ok)throw Error('Enregistrement impossible');savedPreferences=await r.json();$('prefStatus').textContent='Préférences privées enregistrées'}catch(e){$('prefStatus').textContent=e.message}finally{b.disabled=false}};
async function compressReference(file){if(file.size>20*1024*1024)throw Error('Image trop volumineuse');const im=await createImageBitmap(file),c=el('canvas');const scale=Math.min(1,640/Math.max(im.width,im.height));c.width=Math.max(1,Math.round(im.width*scale));c.height=Math.max(1,Math.round(im.height*scale));c.getContext('2d').drawImage(im,0,0,c.width,c.height);im.close();let data=c.toDataURL('image/jpeg',.7);if(data.length>95000)data=c.toDataURL('image/jpeg',.35);if(data.length>95000)throw Error('Image trop détaillée');return data}
$('compareRefs').onclick=async()=>{const files=[...$('multiRefs').files];if(files.length<2||files.length>3){$('aiStatus').textContent='Choisis 2 ou 3 références.';return}const b=$('compareRefs'),v=++visionVersion;b.disabled=true;$('useVision').disabled=true;$('aiStatus').textContent='Comparaison des références…';try{const d=await aiRequest('compare',{images:await Promise.all(files.map(compressReference))});if(v!==visionVersion)return;visualNotes=Object.entries(d.brief).filter(([k])=>k!=='copy').map(([k,v])=>(aiLabels[k]||k)+' : '+v).join('\n');$('aiResults').textContent=visualNotes;$('aiResults').hidden=false;$('useVision').disabled=false;$('aiStatus').textContent='Comparaison disponible · '+d.model}catch(e){$('aiStatus').textContent=e.message}finally{b.disabled=false}};
$('multiRefs').onchange=()=>{visionVersion++;visualNotes='';$('useVision').disabled=true};
$('reviewCommand').onclick=async()=>{const b=$('reviewCommand'),original=localCommand,command=lastCommand;b.disabled=true;$('reviewResults').replaceChildren(el('p','Évaluation critique en cours…'));try{if(usesDesignIR()){
 if(!designResult?.valid)throw Error('Corrige les conflits déterministes avant la critique IA.');
 const previous=designResult;
 const report=await aiRequest('review-design',{ir:previous.ir});
 if(designResult!==previous)return;
 $('reviewResults').replaceChildren(el('strong','Critique IA · commande uniquement'),...(report.findings.length?report.findings.map(f=>{const row=el('div',null,'review-row');row.append(el('b',f.area+' · '+f.severity),el('p',f.detail),el('p',f.suggestion));return row}):[el('p','Aucun défaut supplémentaire signalé.')]));
 return;
 }const d=await aiRequest('review',{original,command});if(command!==lastCommand){$('reviewResults').replaceChildren(el('p','Commande modifiée : relance l’évaluation.'));return}const labels={fidelity:'Fidélité',composition:'Composition',typography:'Typographie',photography:'Photographie',effects:'Effets',emotion:'Émotion',clarity:'Clarté'};$('reviewResults').replaceChildren(el('strong',d.score+'/100 · estimation IA'),...Object.entries(d.criteria).map(([k,v])=>{const row=el('div',null,'review-row');row.append(el('b',labels[k]+' · '+v.score+'/'+v.max),el('p',v.reason));return row}),el('h3','Corrections proposées'),...d.improvements.map(x=>el('p',x)));}catch(e){$('reviewResults').replaceChildren(el('p',e.message))}finally{b.disabled=false}};
$('autoResearch').onclick=async()=>{const b=$('autoResearch'),p=creativeProfile(catalog,state()),q=(p.query+' '+($('style').value==='auto'?'':$('style').value)).trim();b.disabled=true;$('researchResults').replaceChildren(el('p','Recherche de références…'));try{const d=await aiRequest('research',{query:q.slice(0,240)});if(d.status==='not_configured'){$('researchResults').replaceChildren(el('p','Recherche automatisée non configurée : EXA_API_KEY nécessaire. Utilise Pinterest directement.'));return}const links=d.results.map(x=>{const row=el('div',null,'research-item'),link=el('a',x.title);link.href=x.url;link.target='_blank';link.rel='noopener noreferrer';row.append(link,el('p',x.excerpt||'Ouvre la référence pour examiner son visuel.'));return row});$('researchResults').replaceChildren(el('p',d.results.length+' résultats web. Les images n’ont pas été analysées.'),...links)}catch(e){$('researchResults').replaceChildren(el('p',e.message))}finally{b.disabled=false}};
function updateContextMeter(){$('contextMeter').textContent='Contexte : '+chatHistory.length+' messages · '+(compressedMemory?'mémoire compressée':'mémoire brute')}
async function compactChat(force){if(compressionBusy)throw Error('Compression déjà en cours');if(!force&&chatHistory.length<8&&chatHistory.reduce((n,m)=>n+m.content.length,0)<16000)return;if(chatHistory.length<3)return;const epoch=chatProjectEpoch,old=chatHistory.slice(0,-2);compressionBusy=true;$('contextMeter').textContent='Compression du contexte…';try{const d=await aiRequest('compress',{messages:old,previous:compressedMemory});if(epoch!==chatProjectEpoch)return;compressedMemory=d.summary;chatHistory=chatHistory.slice(-2);updateContextMeter();const memId='mem_'+(currentId||'default');await apiFetch('/api/v10/context_summaries/'+encodeURIComponent(memId),{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({projectId:currentId||'default',summary:compressedMemory,keptCount:chatHistory.length})}).catch(()=>{})}finally{compressionBusy=false}}
$('compressChat').onclick=async()=>{if(chatBusy)return;try{await compactChat(true);notify('Contexte compacté ou déjà court.')}catch(e){notify(e.message)}};
function resetChat(){chatGeneration++;chatProjectEpoch++;chatController?.abort();chatHistory=[];compressedMemory='';$('contextMeter').textContent='Contexte : nouveau';chatBusy=false;creativeSuggestion='';clearTimeout(liveTimer);lastLiveKey='';$('chatMessages').replaceChildren();$('chatStatus').textContent='Nouveau contexte';$('chatSend').disabled=false;$('chatStop').disabled=true}
function chatContext(){const s=state(),p=creativeProfile(catalog,s),v=visualDirection(catalog,s),r=catalog.references.find(x=>x.id===s.reference);const reportSummary=labReport?{id:labReport.id,measured:labReport.measured,regions:labReport.regions?.map(z=>({zone:z.zone,typography:z.sections?.typography?.slice(0,250),composition:z.sections?.geometry?.slice(0,250),effects:z.sections?.effects?.slice(0,200)})),coverage:labReport.coverage}:null;return JSON.stringify({project:s,memory:compressedMemory,profile:p,visualDirection:v,reference:r?{id:r.id,name:r.name,style:r.style,comp:r.comp,font:r.font,effects:r.effects,palette:r.palette}:null,labReport:reportSummary,preferences:savedPreferences.notes||'',analysis:visualNotes.slice(0,2400),command:lastCommand.slice(0,3000)}).slice(0,12000)}
function chatBubble(role,message){const box=el('div',null,'chat-bubble '+role),label=el('small',role==='user'?'TOI':'DIRECTEUR ARTISTIQUE'),content=el('div',message,'chat-content');box.append(label,content);$('chatMessages').append(box);$('chatMessages').scrollTop=$('chatMessages').scrollHeight;return {box,content}}
function refreshLiveAdvice(s,p,v){const hints=validate(s);$('liveAdvice').textContent=(hints[0]||('Intention : '+v.emotion+' · '+p.scene))+' — Vérifie la hiérarchie du titre et la cohérence des ombres.';clearTimeout(liveTimer);if(!$('liveAI').checked)return;const key=JSON.stringify(s);if(key===lastLiveKey)return;liveTimer=setTimeout(async()=>{if(chatBusy||Date.now()-lastLiveAt<45000||!$('liveAI').checked||key===lastLiveKey)return;lastLiveKey=key;lastLiveAt=Date.now();const seq=aiSequence,epoch=chatProjectEpoch;$('liveAdvice').textContent='Analyse du projet…';try{const d=await aiRequest('chat',{context:chatContext(),messages:[{role:'user',content:'Propose une amélioration créative concrète en deux phrases, adaptée à ce brief. Pas de répétition.'}],mode:'fast'});if(seq===aiSequence&&epoch===chatProjectEpoch&&$('liveAI').checked)$('liveAdvice').textContent=d.answer}catch(e){if(seq===aiSequence&&epoch===chatProjectEpoch)$('liveAdvice').textContent='Conseil IA indisponible : '+e.message}},1800)}
$('liveAI').onchange=()=>{if(!$('liveAI').checked)clearTimeout(liveTimer);const s=state();refreshLiveAdvice(s,creativeProfile(catalog,s),visualDirection(catalog,s))};
$('clearChat').onclick=resetChat;$('chatStop').onclick=()=>chatController?.abort();
async function sendChat(question){
 question=question.trim();if(!question||chatBusy)return;const gen=++chatGeneration,epoch=chatProjectEpoch,seq=aiSequence;chatBusy=true;$('chatSend').disabled=true;$('chatStop').disabled=false;$('chatStatus').textContent='Connexion NVIDIA…';$('chatInput').value='';chatBubble('user',question);const bubble=chatBubble('assistant','');let answer='',model='',sources=[],finished=false;chatController=new AbortController();
 let history;try{await compactChat(false);if(gen!==chatGeneration)return;history=[...chatHistory,{role:'user',content:question.slice(0,4000)}].slice(-11)}catch(e){if(gen===chatGeneration){bubble.content.textContent='Compression impossible : '+e.message+' — dialogue conservé.';chatBusy=false;$('chatSend').disabled=false;$('chatStop').disabled=true}return}
 try{const r=await apiFetch('/api/ai/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({context:chatContext(),messages:history,mode:$('aiMode').value,research:$('chatResearch').checked,query:(creativeProfile(catalog,state()).query+' '+question).slice(0,240),stream:true}),signal:chatController.signal});if(!r.ok){const d=await r.json();throw Error(d.error||'Erreur IA')}const reader=r.body.getReader(),decoder=new TextDecoder();let buffer='';for(;;){const {value,done}=await reader.read();if(done)break;if(gen!==chatGeneration){await reader.cancel();return}buffer+=decoder.decode(value,{stream:true});const lines=buffer.split('\n');buffer=lines.pop();for(const line of lines){if(!line)continue;const d=JSON.parse(line);if(d.type==='meta'){model=d.model;sources=d.sources||[];$('chatStatus').textContent=model}else if(d.type==='delta'){answer+=d.text;bubble.content.textContent=answer;$('chatMessages').scrollTop=$('chatMessages').scrollHeight}else if(d.type==='done')finished=true;else if(d.type==='error')throw Error(d.error)}}if(!finished||!answer.trim())throw Error('Réponse incomplète');chatHistory=[...history,{role:'assistant',content:answer.slice(0,4000)}];updateContextMeter();apiFetch('/api/v10/conversations/conv_'+encodeURIComponent(currentId||'default'),{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({projectId:currentId||'default',messages:chatHistory.slice(-12)})}).catch(()=>{});creativeSuggestion=answer;const actions=el('div',null,'actions');actions.append(btn('Copier',()=>copy(answer)),btn('Remplir les champs du Studio',()=>autofillFromMessage(question+'\n'+answer)),btn('Intégrer comme conseil',()=>{if(epoch!==chatProjectEpoch||seq!==aiSequence){notify('Le projet a changé : demande un conseil actualisé.');return}const old=$('scene').value.trim();$('scene').value=(old?old+'\n':'')+'Conseil créatif à adapter sans modifier les données : '+answer.slice(0,2200);update();notify('Conseil ajouté à la composition.')},'primary'));bubble.box.append(actions);if(sources.length){const list=el('div',null,'chat-sources');list.append(el('small','RÉFÉRENCES WEB · TITRES / EXTRAITS'));for(const s of sources){const link=el('a',s.title);link.href=s.url;link.target='_blank';link.rel='noopener noreferrer';list.append(link)}bubble.box.append(list)}if($('chatResearch').checked&&r.headers.get('X-Research-Status')!=='ok')bubble.box.append(el('small','Recherche indisponible : réponse sans sources web.'));$('chatStatus').textContent='Réponse terminée · '+model;
 }catch(e){if(gen!==chatGeneration)return;bubble.content.textContent=answer?answer+'\n[Réponse interrompue]':e.name==='AbortError'?'Réponse arrêtée.':e.message;$('chatStatus').textContent='Réponse non terminée'}finally{if(gen===chatGeneration){chatBusy=false;$('chatSend').disabled=false;$('chatStop').disabled=true}}
}
let previousStudioSnapshot=null;
function applyAutofillToStudio(extracted){
 previousStudioSnapshot=state();
 const s=state();
 const validCmds=new Set(commands.map(c=>c[0]));
 const merged={
  ...s,
  projectName:extracted.projectName??s.projectName,
  command:extracted.command&&validCmds.has(extracted.command)?extracted.command:s.command,
  kind:extracted.kind??s.kind,
  mode:extracted.mode||(extracted.fields&&Object.keys(extracted.fields).length?'custom':s.mode),
  tone:extracted.tone??s.tone,
  emotion:extracted.emotion&&EMOTIONS.includes(extracted.emotion)?extracted.emotion:s.emotion,
  effectIntensity:extracted.effectIntensity??s.effectIntensity,
  format:extracted.format??s.format,
  support:extracted.support??s.support,
  overlays:Array.isArray(extracted.overlays)&&extracted.overlays.length?extracted.overlays:s.overlays,
  paletteMode:extracted.paletteMode??s.paletteMode,
  palette:extracted.palette??s.palette,
  scene:extracted.scene??s.scene,
  extra:extracted.extra??s.extra,
  fields:{...(s.fields||{}),...(extracted.fields||{})}
 };
 load(merged,currentId);
 $('chatAutofillUndo').hidden=false;
 notify('Champs du Studio et commande mis à jour depuis le message.');
}
async function autofillFromMessage(sourceText){
 const text=String(sourceText||'').trim();
 if(text.length<5)return notify('Saisis ou sélectionne un message plus détaillé.');
 const b=$('chatAutofill');b.disabled=true;$('chatStatus').textContent='Extraction IA du brief…';
 try{
  const d=await aiRequest('autofill',{message:text,commands:commands.map(c=>c[0]),emotions:EMOTIONS});
  applyAutofillToStudio(d.extracted);
  $('chatStatus').textContent='Studio rempli · '+d.model;
 }catch(e){$('chatStatus').textContent=e.message;notify(e.message)}finally{b.disabled=false}
}
$('chatAutofill').onclick=()=>{const txt=$('chatInput').value.trim()||chatHistory.slice(-2).map(m=>m.content).join('\n');autofillFromMessage(txt)};
$('chatAutofillUndo').onclick=()=>{if(!previousStudioSnapshot)return;load(previousStudioSnapshot,currentId);previousStudioSnapshot=null;$('chatAutofillUndo').hidden=true;notify('Champs précédents restaurés.')};
$('chatSend').onclick=()=>sendChat($('chatInput').value);$('chatInput').onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();sendChat($('chatInput').value)}};document.querySelectorAll('[data-chat-prompt]').forEach(b=>b.onclick=()=>sendChat(b.dataset.chatPrompt));
let labFile=null,labURL=null,labReport=null,labEpoch=0,savedReports=[],labFileReportId=null,originalDraft=null,originalRun=0,reconstructing=false;
const originalPanel=el('section',null,'card original-brief');
originalPanel.id='originalBrief';originalPanel.hidden=true;
originalPanel.setAttribute('aria-label','Brief original à l’identique');
const originalHeading=el('h2','Brief original à l’identique');
const originalCaption=el('p');originalCaption.id='originalCaption';
const originalPreview=el('img');originalPreview.id='originalPreview';originalPreview.alt='Flyer original sans recadrage';
const originalText=el('pre');originalText.id='originalBriefText';
const originalActions=el('div',null,'actions');
const downloadSource=btn('Télécharger l’original',()=>{
 if(!originalDraft?.file)return;const a=el('a');a.href=originalDraft.url;a.download=originalDraft.file.name;a.click();
},'primary');downloadSource.id='originalDownload';
const originalCopy=btn('Copier le brief original',()=>{if(originalDraft)copy(originalDraft.exports.brief)});
const originalJSON=btn('Exporter le JSON DesignIR',()=>{if(originalDraft)download(originalDraft.exports.json,originalDraft.reportOnly?'5design-brief-analyse.json':'5design-original.design-ir.json','application/json')});
originalActions.append(downloadSource,originalCopy,originalJSON,btn('Exporter le rapport lié',()=>{if(originalDraft)download(JSON.stringify(originalDraft.report,null,2),'5design-analyse-visuelle.json','application/json')}),btn('Fermer et libérer l’image',()=>clearOriginalBrief()));
const reportReviews=new Map();
const reviewPanel=el('details',null,'source-review');reviewPanel.id='sourceBriefReview';reviewPanel.hidden=true;
const reviewHint=el('p',null,'muted');reviewHint.setAttribute('role','status');
const reviewZone=el('select');reviewZone.id='sourceReviewZone';
const reviewSection=el('select');reviewSection.id='sourceReviewSection';
const reviewText=el('textarea');reviewText.id='sourceReviewText';reviewText.rows=4;reviewText.maxLength=3000;
const reviewOriginal=el('p',null,'muted');reviewOriginal.id='sourceReviewOriginal';
function reviewLabel(name,input){const label=el('label',name);label.append(input);return label;}
const reviewApply=btn('Appliquer cette correction',()=>changeReview(false),'primary');
reviewText.oninput=()=>changeReview(false,true);
const reviewReset=btn('Rétablir cette rubrique',()=>changeReview(true),'secondary');
const reviewActions=el('div',null,'actions');reviewActions.append(reviewApply,reviewReset);
reviewPanel.append(el('summary','Relire et corriger le brief'),el('p','Corrige une rubrique à partir de ton affiche : le texte et le JSON suivent en direct. Tes corrections restent dans ce navigateur ; exporte le brief pour les garder. Le rapport du Labo n’est jamais modifié.','muted'),reviewHint,reviewLabel('Zone de l’affiche',reviewZone),reviewLabel('Rubrique à corriger',reviewSection),reviewLabel('Texte du brief',reviewText),reviewOriginal,reviewActions);
const evidence=mountFlyerEvidence({getDraft:()=>originalDraft,getOriginal:report=>labFileReportId===report.id?labFile:null,run:aiRequest,copy});
const rasterEditor=mountRasterOverlayEditor();
originalPanel.append(originalHeading,originalCaption,originalPreview,originalActions,rasterEditor.panel,reviewPanel,evidence.panel,originalText);
function reviewList(report){return reportReviews.get(report.id)??[];}
function reviewFields(resetSection=false){
 if(!originalDraft?.reportOnly)return;
 const row=originalDraft.exports.data.zones.find(z=>z.id===reviewZone.value);
 if(resetSection)select(reviewSection,Object.keys(row?.sections??{}).map(k=>[k,labBriefSections[k]]),reviewSection.value);
 const k=reviewSection.value,original=originalDraft.report.regions.find(r=>r.zone===row?.id)?.sections?.[k];
 const updated=row?.sections?.[k]??'';
 reviewText.value=updated;
 reviewOriginal.textContent=typeof original==='string'&&updated!==original?'Rapport original : '+original:'';
 reviewApply.disabled=typeof original!=='string';reviewReset.disabled=!reviewOriginal.textContent;
}
reviewZone.onchange=()=>reviewFields(true);reviewSection.onchange=()=>reviewFields(false);
function changeReview(reset,live=false){
 if(!originalDraft?.reportOnly)return;
 const report=originalDraft.report,zone=reviewZone.value,section=reviewSection.value;
 const original=report.regions.find(r=>r.zone===zone)?.sections?.[section],value=reviewText.value.trim();
 if(typeof original!=='string')return;
 if(!reset&&!value){if(live)reviewHint.textContent='Rubrique vide : le brief garde le dernier texte valide.';else notify('La correction est vide. Utilise « Rétablir cette rubrique » pour annuler.');return;}
 const next=reviewList(report).filter(x=>x.zone!==zone||x.section!==section);
 if(!reset&&value!==original)next.push({zone,section,original,text:value});
 reportReviews.set(report.id,next);
 originalDraft.exports=briefFromLabReport(report,next);originalText.textContent=originalDraft.exports.brief;
 if(live){reviewOriginal.textContent=value===original?'':'Rapport original : '+original;reviewReset.disabled=value===original;}else reviewFields();
 refreshReviewHint();
 if(!live)notify(reset?'Rubrique d’origine rétablie.':'Correction appliquée au brief et au JSON.');
}
function refreshReviewHint(){
 const {review,coverage}=originalDraft.exports.data;
 const conflicts=review.hints.filter(x=>x.code==='overlap-to-review');
 const names=conflicts.map(x=>originalDraft.exports.data.zones.find(z=>z.id===x.zone)?.label).filter(Boolean);
 reviewHint.textContent=review.corrections.length+' rubrique(s) corrigée(s).'+(names.length?' Chevauchements à vérifier : '+names.join(', ')+'.':'')+(coverage.missingZones.length?' Zones non analysées : '+coverage.missingZones.join(', ')+'.':'');
}

$('designIRPanel').before(originalPanel);
function clearOriginalBrief(){originalRun++;if(originalDraft?.url)URL.revokeObjectURL(originalDraft.url);originalDraft=null;originalPreview.removeAttribute('src');originalText.textContent='';originalCaption.textContent='';originalPanel.hidden=true;reviewPanel.hidden=true;reviewPanel.open=false;evidence.panel.hidden=true;evidence.reset();rasterEditor.reset();$('studio').classList.remove('source-brief-active');}
const originalInput=el('input');originalInput.type='file';originalInput.accept=originalTypes.join(',');originalInput.hidden=true;originalInput.id='originalReattach';originalInput.setAttribute('aria-label','Rattacher le fichier original');
const originalButton=btn('Envoyer l’original au brief',()=>{
 if(!labReport?.regions.some(r=>Object.keys(r.sections??{}).length))return;
 if(labFile&&labFileReportId===labReport.id)transferOriginal(labFile,labReport);else originalInput.click();
},'primary');originalButton.id='labSendOriginal';originalButton.disabled=true;
originalInput.onchange=()=>{const file=originalInput.files[0];originalInput.value='';if(file&&labReport)transferOriginal(file,labReport)};
const holdOriginal=el('input');holdOriginal.type='checkbox';holdOriginal.id='labHoldOriginal';
holdOriginal.onchange=()=>{if(!holdOriginal.checked&&labFileReportId&&labReport?.coverage?.isExhaustive)releaseTempSource(true);};
const holdLabel=el('label');holdLabel.append(holdOriginal,document.createTextNode(' Garder l’original le temps de l’envoyer au brief'));
const sourceInput=el('input');sourceInput.type='file';sourceInput.accept=originalTypes.join(',');sourceInput.hidden=true;sourceInput.id='sourceReattach';sourceInput.setAttribute('aria-label','Choisir l’image à reconstruire');
const sourceButton=btn('Vérifier sur l’image originale',()=>{
 const report=labReport;
 if(!hasLabFindings(report)||reconstructing)return;
 if(labFile&&labFileReportId===report.id)transferOriginal(labFile,report,true);else sourceInput.click();
},'secondary');sourceButton.id='labSendSource';sourceButton.disabled=true;
sourceInput.onchange=()=>{const file=sourceInput.files[0];sourceInput.value='';if(file&&hasLabFindings(labReport))transferOriginal(file,labReport,true)};
const sourceNotice=el('p');sourceNotice.setAttribute('role','status');sourceNotice.id='labSourceNotice';
function hasLabFindings(report){return Boolean(report?.regions.some(r=>Object.keys(r.sections??{}).length));}
const reportButton=btn('Envoyer l’analyse au brief',()=>{
 try{
  const report=labReport,compiled=briefFromLabReport(report,reviewList(report));
  clearOriginalBrief();
  originalDraft={report,reportOnly:true,exports:compiled};
  originalHeading.textContent='Brief d’analyse · '+compiled.data.source.fileName;
  originalPanel.setAttribute('aria-label','Brief d’analyse du rapport');
  originalCaption.textContent=compiled.data.canvas.width+' × '+compiled.data.canvas.height+' px · '+compiled.data.zones.length+' zone(s) du rapport · aucun modèle de flyer ajouté.';
  originalText.textContent=compiled.brief;
  originalCopy.textContent='Copier le brief d’analyse';originalJSON.textContent='Exporter le JSON du brief';
  originalPreview.hidden=true;downloadSource.hidden=true;
  reviewPanel.hidden=false;evidence.panel.hidden=false;
  select(reviewZone,compiled.data.zones.filter(z=>Object.keys(z.sections).length).map(z=>[z.id,z.label]),'global');
  reviewFields(true);refreshReviewHint();
  originalPanel.hidden=false;$('studio').classList.add('source-brief-active');show('studio');originalPanel.scrollIntoView({block:'start'});
 }catch(error){sourceNotice.textContent=error.message;notify(error.message);}
},'primary');reportButton.id='labSendAnalysis';reportButton.disabled=true;
$('labApply').before(reportButton,sourceButton,sourceInput,originalButton,originalInput);
$('labStatus').after(sourceNotice);
$('labStatus').before(holdLabel,el('p','Identique : conserve l’image et toutes ses infos sans retouche ni recadrage. Pour un rapport déjà sauvegardé, sélectionne de nouveau le fichier original.','muted'));
async function transferOriginal(file,report,fromSource=false){
 if(reconstructing)return;
 if(fromSource)clearOriginalBrief();
 const op=++originalRun;reconstructing=true;sourceButton.disabled=true;originalButton.disabled=true;sourceNotice.textContent='';
 let bitmap;
 try{
  if(!originalTypes.includes(file.type)||file.size<1||file.size>maxOriginalBytes)throw Error('Choisis un JPEG, PNG ou WebP de 25 Mo maximum.');
  bitmap=await createImageBitmap(file);
  const base=buildDesignIR(catalog,state());
  const source={fileName:file.name,mimeType:file.type,byteLength:file.size,width:bitmap.width,height:bitmap.height,sha256:await originalFingerprint(file)};
  if(op!==originalRun||labReport!==report)return;
  const actualReport=fromSource?{...report,measured:{...report.measured,paletteSample:paletteFromBitmap(bitmap)}}:report;
  const ir=makeOriginalDesignIR(base,actualReport,source);
  if(fromSource){
   sourceNotice.textContent='Lecture de cette image seule : composition et textes…';
   const cached=report.nativeReconstruction?.sha256===source.sha256?cleanSourceLayout(report.nativeReconstruction.layout):null;
   const x=cached?{layout:cached}:await aiRequest('source-artwork',{image:zoneImage(bitmap,{x:0,y:0,w:bitmap.width,h:bitmap.height}).image});
   if(op!==originalRun||labReport!==report)return;
   const verified=cleanSourceLayout(x.layout);
   if(!verified)throw Error('Aucun relevé fiable : aucun brief générique n’a été créé.');
   ir.sourceReconstruction=verified;
   actualReport.nativeReconstruction={sha256:source.sha256,layout:verified};
  }
  const result=compileDesignIR(ir);
  if(!result.valid)throw Error('Le cadre original n’a pas pu être validé.');
  clearOriginalBrief();
  const url=URL.createObjectURL(file);
  originalDraft={file,url,report:actualReport,exports:result.outputs};
  originalHeading.textContent=fromSource?'Brief de reconstruction · image source':'Brief original à l’identique';
  originalPanel.setAttribute('aria-label',originalHeading.textContent);
  originalCopy.textContent=fromSource?'Copier le brief de reconstruction':'Copier le brief original';
  originalJSON.textContent='Exporter le JSON DesignIR';originalPreview.hidden=false;downloadSource.hidden=false;
  originalPreview.src=url;originalPreview.width=ir.canvas.width;originalPreview.height=ir.canvas.height;
  rasterEditor.load({url,fileName:file.name,width:ir.canvas.width,height:ir.canvas.height});
  originalCaption.textContent=ir.canvas.width+' × '+ir.canvas.height+' px · cadrage natif intégral · '+(ir.sourceArtwork.match==='sha256'?'fichier vérifié par empreinte.':'rapport ancien : dimensions vérifiées. Compare l’aperçu à ton fichier.');
  originalText.textContent=result.outputs.brief;originalPanel.hidden=false;if(fromSource)$('studio').classList.add('source-brief-active');
  releaseTempSource(true);holdOriginal.checked=false;show('studio');originalPanel.scrollIntoView({block:'start'});
  sourceNotice.textContent=fromSource?'Brief construit à partir de cette image seule. Vérifie les lectures sur l’aperçu.':'';
  notify(fromSource?'Brief de reconstruction prêt.':'Original envoyé au brief, sans recadrage ni modification.');
 }catch(e){if(op===originalRun){
  const message=e.message==='NVIDIA_SOURCE_INCOMPLETE'?'Lecture trop incomplète : aucun brief générique n’a été créé.':e.message||'Impossible de transférer ce fichier.';
  sourceNotice.textContent=message;notify(message);
 }}
 finally{bitmap?.close();reconstructing=false;sourceButton.disabled=!hasLabFindings(labReport);originalButton.disabled=!hasLabFindings(labReport);}
}
function sendLabReportTo(page,event){
 if(!hasLabFindings(labReport))return;
 document.dispatchEvent(new CustomEvent(event,{detail:labReport}));show(page);
}
const labReverse=btn('Ouvrir ce rapport en rétro-conception',()=>sendLabReportTo('reverse','5design:reverse-report'));
const labDna=btn('Préparer l’ADN depuis ce rapport',()=>sendLabReportTo('dna','5design:dna-report'));
for(const b of [labDna,labReverse])b.disabled=true;
$('labApply').after(labReverse,labDna);
const labIRButton=btn('Adapter au projet',()=>applyLabDesignIR(),'secondary');labIRButton.id='labApplyDesignIR';labIRButton.disabled=true;$('labApply').before(labIRButton);
const labTransferHelp=el('p','Envoyer l’analyse au brief = reprendre ce rapport en texte et JSON, sans modèle ni nouvel appel IA. Vérifier sur l’image originale = relire ses textes et ses placements. Adapter au projet = utiliser la référence comme inspiration.','muted');
labIRButton.parentElement.before(labTransferHelp);
const transferStatus=el('p',null,'muted');transferStatus.setAttribute('role','status');
const undoLabTransfer=btn('Retirer la référence du brief',()=>{referenceApplication=null;update();notify('Référence retirée du brief.');},'secondary');
undoLabTransfer.hidden=true;
$('designIRPanel').before(transferStatus,undoLabTransfer);
const labIssues=messages=>messages.map(message=>({code:'reference-conversion',severity:'warning',message}));
function setLabTransferStatus(application,notices=[]){undoLabTransfer.hidden=!application;transferStatus.textContent=application?'Référence appliquée au brief : '+(application.report.title||'rapport du Labo')+' · '+(notices.length?'certaines observations demandent une vérification dans l’inspecteur.':'format et textes conservés.'):notices.join(' ');}
function labLocks(current){return {typography:current.typeChoice!=='auto',palette:current.paletteMode==='custom',effects:current.overlays.some(x=>x!=='clean'),lighting:current.tone!=='auto',photography:current.photo!=='auto',mood:current.emotion!=='auto'};}
function withLabPolicy(base,report,dimensions){
 const ir=structuredClone(base),m=report.measured;
 if(Number.isInteger(m?.width)&&Number.isInteger(m?.height)&&m.width>=1&&m.height>=1&&m.width<=100000&&m.height<=100000)ir.referencePolicy.sourceSize={width:m.width,height:m.height};
 ir.referencePolicy.id=report.id;ir.referencePolicy.mode='adaptation';
 ir.referencePolicy.dimensions=dimensions??{composition:1,typography:.65,palette:0,effects:.65,depth:.65,photography:.65,lighting:.65,mood:.65,layers:1};
 return ir;
}
const reviewedPanel=el('details');reviewedPanel.id='labReviewedPanel';reviewedPanel.hidden=true;
const reviewedLabel=el('label','Plan de référence vérifié (JSON)'),reviewedText=el('textarea');reviewedText.id='labReviewedText';reviewedText.rows=7;reviewedText.maxLength=22000;reviewedLabel.append(reviewedText);
const reviewedStatus=el('p');reviewedStatus.setAttribute('role','status');
const reviewedButton=btn('Appliquer le plan vérifié',()=>{
 try{
  const exact=designResult?.ir?.content?.find(x=>x.role==='headline')?.text;
  const report=withReviewedReference(labReport,reviewedText.value,exact);
  reviewedStatus.textContent=applyLabDesignIR(report)?'Plan vérifié appliqué au brouillon, sans remplacer le rapport NVIDIA.':'Le plan annoté n’a pas pu être appliqué à ce brouillon.';
 }catch(e){reviewedStatus.textContent=e.message}
},'secondary');
reviewedPanel.append(el('summary','Corriger les observations du Lab'),el('p','Utilise un plan relu : structure v1, éléments et masques normalisés. Le titre doit rester identique. Le rapport NVIDIA n’est pas modifié.','muted'),reviewedLabel,reviewedButton,reviewedStatus);labIRButton.after(reviewedPanel);

const labNames={inventory:'Inventaire et textes',geometry:'Géométrie et composition',typography:'Typographie',palette:'Palette',lighting:'Lumière et ombres',photography:'Photographie',effects:'Effets visuels',materials:'Matières',emotion:'Émotion',layers:'Calques probables',reconstruction:'Reconstruction Photoshop',uncertainty:'Incertitudes'};
function releaseTempSource(keepReport=true){$('v10LabMetrics')?.replaceChildren();if(labURL)URL.revokeObjectURL(labURL);labURL=null;labFile=null;labFileReportId=null;$('labImage').value='';$('labPreview').removeAttribute('src');$('labPreview').hidden=true;if(!keepReport){labEpoch++;labReport=null;$('labResults').replaceChildren();$('labExport').disabled=true;$('labApply').disabled=true;labIRButton.disabled=true;originalButton.disabled=true;sourceButton.disabled=true;reportButton.disabled=true;labReverse.disabled=labDna.disabled=true;reviewedPanel.hidden=true;reviewedText.value='';reviewedStatus.textContent='';$('labResume').hidden=true;$('labStatus').textContent='Aucune image temporaire';}else{$('labStatus').textContent='Image temporaire supprimée · rapport conservé';}}
$('labClear').onclick=()=>{clearOriginalBrief();holdOriginal.checked=false;labEpoch++;$('labResume').hidden=true;releaseTempSource(true)};
$('labImage').onchange=()=>{const file=$('labImage').files[0];if(!file)return;if(file.size>25*1024*1024){notify('Maximum 25 Mo');return}clearOriginalBrief();sourceNotice.textContent='';if(labURL)URL.revokeObjectURL(labURL);labEpoch++;labFileReportId=null;labFile=file;labURL=URL.createObjectURL(file);labReport=null;$('labPreview').src=labURL;$('labPreview').hidden=false;$('labResults').replaceChildren();$('labStatus').textContent=file.name+' · temporaire';$('labExport').disabled=true;$('labApply').disabled=true;labIRButton.disabled=true;originalButton.disabled=true;sourceButton.disabled=true;reportButton.disabled=true;labReverse.disabled=labDna.disabled=true;reviewedPanel.hidden=true;reviewedText.value='';reviewedStatus.textContent='';$('labResume').hidden=true};
function paletteFromBitmap(im){const c=el('canvas');c.width=80;c.height=80;const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(im,0,0,80,80);const d=ctx.getImageData(0,0,80,80).data,bins=new Map();for(let i=0;i<d.length;i+=4){if(d[i+3]<128)continue;const k=[d[i]>>4,d[i+1]>>4,d[i+2]>>4].join(','),b=bins.get(k)||[0,0,0,0];b[0]++;b[1]+=d[i];b[2]+=d[i+1];b[3]+=d[i+2];bins.set(k,b)}return [...bins.values()].sort((a,b)=>b[0]-a[0]).slice(0,10).map(b=>({hex:'#'+b.slice(1).map(x=>Math.round(x/b[0]).toString(16).padStart(2,'0')).join('').toUpperCase(),sampleShare:Math.round(b[0]/6400*1000)/10}))}
function zoneImage(im,region){const {x,y,w,h}=region;const c=el('canvas'),scale=Math.min(1,900/Math.max(w,h));c.width=Math.max(1,Math.round(w*scale));c.height=Math.max(1,Math.round(h*scale));c.getContext('2d').drawImage(im,x,y,w,h,0,0,c.width,c.height);let data;for(let q=.85;q>=.25;q-=.1){data=c.toDataURL('image/jpeg',q);if(data.length<=95000)break}if(data.length>95000){const small=el('canvas');small.width=Math.max(1,Math.round(c.width*.65));small.height=Math.max(1,Math.round(c.height*.65));small.getContext('2d').drawImage(c,0,0,small.width,small.height);data=small.toDataURL('image/jpeg',.35)}if(data.length>95000)throw Error('Zone trop détaillée');return {image:data,bounds:{x,y,width:w,height:h}}}
function renderLabReport(report){$('labResults').replaceChildren();const m=report.measured;$('labResults').append(el('h3',m.width+' × '+m.height+' px · '+(report.coverage?.coveragePercent??100)+'% couverture'),swatches(m.paletteSample.map(x=>x.hex)));if(report.coverage?.disclaimer)$('labResults').append(el('p',report.coverage.disclaimer,'muted'));for(const r of report.regions){const details=el('details');const present=Object.keys(r.sections).length;details.append(el('summary',r.zone+' · '+present+'/'+(present+(r.missingSections?.length||0))+' rubriques'));if(r.missingSections?.length)details.append(el('p','À reprendre : '+r.missingSections.map(k=>labNames[k]||k).join(', '),'warning'));for(const [k,v] of Object.entries(r.sections)){details.append(el('h4',labNames[k]||k),el('p',v))}details.open=r.zone==='global';$('labResults').append(details)}for(const err of report.errors||[]){$('labResults').append(el('p',err.zone+' : '+err.error,'warning'))}$('labExport').disabled=false;$('labApply').disabled=!report.regions.some(r=>Object.keys(r.sections).length);const count=collectVisualObservations(report).elements.length;labIRButton.disabled=!count;originalButton.disabled=reconstructing||!hasLabFindings(report);sourceButton.disabled=reconstructing||!hasLabFindings(report);reportButton.disabled=!hasLabFindings(report);labReverse.disabled=labDna.disabled=!hasLabFindings(report);reviewedPanel.hidden=false;if(count)$('labResults').append(el('p',count+' éléments structurés estimés · import possible sans reprendre les textes de la référence.','muted'))}
async function persistLabReport(report){const r=await apiFetch('/api/v10/visual_reports/'+encodeURIComponent(report.id),{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(report)});if(!r.ok)throw Error('Sauvegarde du rapport impossible');const saved=await r.json();savedReports=[saved,...savedReports.filter(x=>x.id!==saved.id)];renderSavedReports();return saved}
function renderSavedReports(){
 const box=$('labSavedReports');if(!box)return;
 if(!savedReports.length){box.replaceChildren();return;}
 box.replaceChildren(el('h4','Rapports sauvegardés ('+savedReports.length+')'),...savedReports.slice(0,15).map(rep=>{
  let saved=rep;
  const row=el('div',null,'v10-layer-item lab-report-live'),acts=el('div',null,'actions'),label=el('strong');
  const paint=report=>{label.textContent=(report.displayTitle||report.title||'Analyse visuelle')+' · '+report.measured?.width+'×'+report.measured?.height+' px';};
  paint(saved);
  const edit=mountLiveCardEditor({
   title:'Renommer le rapport en direct',fields:[{key:'displayTitle',label:'Nom du rapport',required:true,max:120}],
   read:()=>saved.displayTitle||saved.title,draft:({displayTitle})=>displayTitle.trim()?{...saved,displayTitle:displayTitle.trim()}:null,
   onPreview:paint,onRestore:()=>paint(saved),onSave:async next=>{
    const r=await apiFetch('/api/v10/visual_reports/'+encodeURIComponent(saved.id),{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(next)});
    if(!r.ok)throw Error('Le rapport n’a pas été renommé.');
    saved=await r.json();savedReports=savedReports.map(x=>x.id===saved.id?saved:x);
    if(labReport?.id===saved.id)labReport=saved;
    paint(saved);
   }
  });
  acts.append(btn('Ouvrir',()=>{
   clearOriginalBrief();sourceNotice.textContent='';
   if(labFileReportId!==saved.id){labEpoch++;releaseTempSource(true);}
   labReport=saved;renderLabReport(saved);$('labStatus').textContent='Rapport chargé depuis Supabase (sans image source)';
  }),btn('Supprimer',async()=>{
   if(!confirm('Supprimer ce rapport ?'))return;
   const r=await apiFetch('/api/v10/visual_reports/'+encodeURIComponent(saved.id),{method:'DELETE'});
   if(!r.ok){notify('Impossible de supprimer le rapport.');return;}
   savedReports=savedReports.filter(x=>x.id!==saved.id);renderSavedReports();notify('Rapport supprimé.');
  }));
  row.append(label,acts,edit);return row;
 }));
}

async function runLabAnalysis(resumeOnly=false){
 if(!labFile)return notify('Choisis une image.');
 const epoch=++labEpoch,b=$('labAnalyze');b.disabled=true;$('labResume').hidden=true;
 let im;
 try{
  const selected=labFile;im=await createImageBitmap(selected);
  if(epoch!==labEpoch)return;
  if(!resumeOnly||!labReport){
   const mode=$('labMode')?.value||'detailed';
   const sourceSha256=await originalFingerprint(selected);if(epoch!==labEpoch)return;
   labReport={id:'rep_'+Date.now().toString(36),version:3,mode,title:labFile.name,plannedRegions:planAdaptiveRegions(im.width,im.height,mode,20),measured:{width:im.width,height:im.height,aspectRatio:im.width/im.height,fileBytes:selected.size,sourceSha256,paletteSample:paletteFromBitmap(im)},regions:[],errors:[],notice:'Mesures locales et estimations IA. Aucun PSD original récupéré.'};
  }
  const report=labReport, planned=report.plannedRegions;labFileReportId=report.id;
  const regions=new Map(report.regions.map(r=>[r.zone,r]));
  const errors=new Map(report.errors.map(e=>[e.zone,e]));
  const todo=planned.filter(p=>!regions.has(p.id)||regions.get(p.id).missingSections?.length);
  const retryBudget={remaining:2};
  for(const region of todo){
   if(epoch!==labEpoch)return;
   const previous=regions.get(region.id);
   $('labStatus').textContent=(previous?'Réparation des rubriques · ':'Analyse · ')+region.label;
   try{
    const crop=zoneImage(im,region),payload={image:crop.image,zone:region.id,...(previous?.missingSections?.length?{sections:previous.missingSections}:{})};
    const d=await requestLabWithCooldown(()=>aiRequest('lab',payload),{
     budget:retryBudget,active:()=>epoch===labEpoch,
     onWait:seconds=>{$('labStatus').textContent='Pause IA · reprise de « '+region.label+' » dans '+seconds+' s. Garde cette page ouverte.';}
    });
    if(epoch!==labEpoch)return;
    regions.set(region.id,mergeLabRegion(previous,d,crop.bounds));
    errors.delete(region.id);
    if(d.diagnostics?.some(x=>x.code==='rate_limit')){
     errors.set(region.id,{zone:region.id,error:'Limite NVIDIA atteinte. Réessaie plus tard.'});
     break;
    }
   }catch(e){
    if(epoch!==labEpoch)return;
    errors.set(region.id,{zone:region.id,error:e.message});
    if(e.status===429||/429|limite.*requêtes/i.test(e.message))break;
   }
  }
  if(epoch!==labEpoch)return;
  report.regions=planned.filter(r=>regions.has(r.id)).map(r=>regions.get(r.id));
  report.errors=[...errors.values()];
  report.coverage=buildCoverageReport(planned,report.regions,report.errors);
  renderLabReport(report);
  await persistLabReport(report);
  if(epoch!==labEpoch)return;
  if(!report.coverage.isExhaustive){
   $('labResume').hidden=false;
   $('labStatus').textContent=report.coverage.completedCount+'/'+planned.length+' zones complètes · rapport sauvegardé. Reprendre relance uniquement les zones et rubriques manquantes.';
  }else if(holdOriginal.checked){
   $('labStatus').textContent='Rapport sauvegardé ('+planned.length+' zones) · original en mémoire, prêt à transférer';
  }else{
   releaseTempSource(true);
   $('labStatus').textContent='Rapport sauvegardé ('+planned.length+' zones) · image temporaire libérée';
  }
 }catch(e){if(epoch===labEpoch){$('labStatus').textContent=e.message;$('labResume').hidden=!labReport;}}
 finally{im?.close();b.disabled=false;}
}
$('labAnalyze').onclick=()=>runLabAnalysis(false);
$('labResume').onclick=()=>runLabAnalysis(true);
$('labExport').onclick=()=>{if(labReport)download(JSON.stringify(labReport,null,2),'5design-analyse-visuelle.json','application/json')};
$('labApply').onclick=()=>{if(!labReport?.regions.length)return;const text=labReport.regions.map(r=>[r.zone+':',...['reconstruction','geometry','typography','effects'].map(k=>r.sections[k]).filter(Boolean)]).filter(parts=>parts.length>1).map(parts=>parts.join(' ')).join('\n');if(!text)return notify('Aucune rubrique de reconstruction disponible.');const m=labReport.measured;if(m)referenceMeasurements={width:m.width,height:m.height,palette:(m.paletteSample??[]).map(p=>typeof p==='string'?p:p.hex).filter(Boolean)};$('scene').value=text.slice(0,3500);update();notify('Synthèse de reconstruction intégrée. Export JSON pour tous les détails.')};
function applyLabDesignIR(sourceReport=labReport){
 if(!sourceReport)return false;
 if(!usesDesignIR()){$('commandEngine').value='v11';update()}
 const previous=referenceApplication?.seed??designResult?.ir;
 if(!previous)return false;
 const locks=labLocks(state());
 const dimensions=sourceReport.id===referenceApplication?.report.id?designResult.ir.referencePolicy.dimensions:undefined;
 const baseIR=withLabPolicy(previous,sourceReport,dimensions);
 const result=visualReportToDesignIR(baseIR,sourceReport,{locks});
 if(!result.applied){notify(result.notices[0]||'Aucun élément compatible avec ce projet.');return false;}
 const compilation=compileDesignIR(result.ir,{expectedContent:baselineContent});
 if(!compilation.valid){notify('Transfert annulé : le brief actuel reste inchangé.');return false;}
 referenceApplication={seed:baseIR,report:sourceReport,locks};
 designResult={ir:result.ir,...compilation};
 inspector.set(result.ir,[...designResult.issues,...labIssues(result.notices)]);
 setLabTransferStatus(referenceApplication,result.notices);
 drawDesignResult();$('designIRPanel').open=true;show('studio');setStep(2);$('irExport').value='brief';
 transferStatus.scrollIntoView({block:'center',behavior:'instant'});
 notify(result.applied+' élément(s) DesignIR intégrés. Le projet n’est pas enregistré automatiquement.');
 return designResult.valid;
}
async function shrinkWebpForVault(dataUrl){if(dataUrl.length<=79000)return dataUrl;const res=await fetch(dataUrl),blob=await res.blob(),im=await createImageBitmap(blob),c=el('canvas'),scale=Math.min(1,440/Math.max(im.width,im.height));c.width=Math.max(1,Math.round(im.width*scale));c.height=Math.max(1,Math.round(im.height*scale));c.getContext('2d').drawImage(im,0,0,c.width,c.height);im.close();for(let q=.65;q>=.25;q-=.1){const out=c.toDataURL('image/webp',q);if(out.length<=79000)return out}throw Error('Image trop lourde pour la persistance')}
$('importVisualPack').onchange=async e=>{try{const file=e.target.files[0];if(!file)return;if(file.size>30*1024*1024)throw Error('Pack trop volumineux');const pack=JSON.parse(await file.text());if(!Array.isArray(pack.references)||pack.references.length>100)throw Error('Pack invalide');let savedCount=0;for(const r of pack.references){const baseRef=catalog.references.find(x=>x.id===r.id);if(!baseRef||typeof r.image!=='string'||r.image.length>1500000||!/^data:image\/(?:webp|png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(r.image))throw Error('Référence invalide : '+r.id);$('packStatus').textContent='Import sécurisé '+(savedCount+1)+'/'+pack.references.length+'…';const res=await apiFetch('/api/v10/templates/import',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...baseRef,image:r.image})});if(!res.ok){const err=await res.json().catch(()=>({}));throw Error(err.error||'Échec import '+r.id)}savedCount++}await refresh();$('packStatus').textContent=savedCount+' images stockées dans Supabase Storage privé';renderLibrary();notify(savedCount+' références importées durablement')}catch(e){notify(e.message)}finally{e.target.value=''}};
$('clearVisualPack').onclick=()=>{localRefImages.clear();$('packStatus').textContent='Pack local non chargé';renderLibrary()};
async function aiRequest(action,body={}){const r=await apiFetch('/api/ai/'+action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const d=await r.json();if(!r.ok)throw Object.assign(Error(d.error||'Erreur NVIDIA'),{status:r.status,code:d.code,retryAfterSeconds:Number(r.headers.get('Retry-After')||d.retryAfterSeconds)});return d}
$('aiModels').onclick=async()=>{const b=$('aiModels');b.disabled=true;$('aiStatus').textContent='Inventaire NVIDIA…';try{const d=await aiRequest('models');$('aiStatus').textContent=d.models.length+' modèles listés (disponibilité à tester)';$('aiResults').textContent=d.models.join('\n');$('aiResults').hidden=false}catch(e){$('aiStatus').textContent=e.message}finally{b.disabled=false}};
$('aiTest').onclick=async()=>{const b=$('aiTest');b.disabled=true;$('aiStatus').textContent='Test de modèles en cours…';try{const d=await aiRequest('benchmark');$('aiStatus').textContent=d.primary?'Principal : '+d.primary+' · secours : '+(d.fallback||'aucun'):'Aucun modèle validé';$('aiResults').textContent=d.results.map(x=>x.model+' | '+x.status+' | '+x.ms+' ms').join('\n');$('aiResults').hidden=false}catch(e){$('aiStatus').textContent=e.message}finally{b.disabled=false}};
$('aiGenerate').onclick=async()=>{const b=$('aiGenerate'),sequence=aiSequence,original=localCommand;b.disabled=true;$('aiStatus').textContent='Direction artistique NVIDIA…';try{const d=await aiRequest('generate',{brief:preferenceBrief(original),mode:$('aiMode').value});if(sequence!==aiSequence){notify('Le brief a changé : relance la génération IA.');return}if(usesDesignIR()){$('aiResults').textContent=describeBrief(d.brief);$('aiResults').hidden=false;$('aiStatus').textContent='Suggestion IA · DesignIR inchangé';return}const labels={concept:'CONCEPT',composition:'COMPOSITION',typography:'TYPOGRAPHIE',lighting:'LUMIÈRE',effects:'EFFETS',photo:'PHOTO',copy:'TEXTES PROPOSÉS',constraints:'CONTRAINTES'};const guard=original.split('\n').filter(x=>x.startsWith('/')||x.startsWith('--')||/^(DONNÉES|SALUTATION|Titre proposé|Message proposé|Aucun lien|Lien, réservation|Directives :|RECHERCHE|Référence :)/.test(x));const content=original.split('\n');const first=content.findIndex(x=>/^(DONNÉES|SALUTATION)/.test(x)),stop=content.findIndex(x=>x.startsWith('RECHERCHE'));const facts=first>=0?content.slice(first,stop>=0?stop:undefined).filter(Boolean):[];lastCommand=[...guard.filter(x=>x.startsWith('/')||x.startsWith('--')),'','BRIEF ORIGINAL — données prioritaires',...facts,...guard.filter(x=>/^(RECHERCHE|Référence :)/.test(x)),'','DIRECTION ARTISTIQUE NVIDIA — ne modifier aucune donnée fournie',...Object.entries(d.brief).map(([k,v])=>labels[k]+' : '+v),'Contrôle : photo sharp, typographie droite, émotion et effets par plans, aucune information inventée. Ne pas imprimer les instructions.'].join('\n');$('output').textContent=lastCommand;$('outputCount').textContent=lastCommand.length.toLocaleString('fr')+' caractères';$('aiStatus').textContent='IA : '+d.model}catch(e){$('aiStatus').textContent=e.message+' · commande locale conservée'}finally{b.disabled=false}};
$('copy').onclick=()=>copy(lastCommand);$('download').onclick=()=>download(lastCommand,'5design-commande.txt');$('save').onclick=async()=>{const b=$('save');if(b.disabled)return;if(usesDesignIR()&&!designResult?.valid){notify('Corrige les conflits avant d’enregistrer.');return}b.disabled=true;b.textContent='Enregistrement…';try{const s={...state(),commandEngine:$('commandEngine').value,...(referenceMeasurements?{referenceMeasurements}:{}),...(usesDesignIR()?{designIR:designResult.ir}:{})},id=currentId||crypto.randomUUID(),p=await api('projects','PUT',id,{name:s.projectName||s.fields[labels[0]]||'Projet '+new Date().toLocaleDateString('fr'),state:s,command:lastCommand});currentId=id;projects=[p,...projects.filter(x=>x.id!==id)];notify('Projet enregistré.')}catch(e){notify(e.message)}finally{b.disabled=false;b.textContent='Enregistrer'}};
function useRef(r){$('command').value=r.cmd;setChoices(r.style,r.id);$('paletteMode').value='reference';update();$('detail').close();show('studio');setStep(1)}
async function attachImage(r,file){if(!file)return;const im=await createImageBitmap(file),c=el('canvas'),scale=Math.min(1,480/Math.max(im.width,im.height));c.width=Math.max(1,Math.round(im.width*scale));c.height=Math.max(1,Math.round(im.height*scale));c.getContext('2d').drawImage(im,0,0,c.width,c.height);im.close();const blob=await new Promise(res=>c.toBlob(res,'image/webp',.72));if(!blob)throw Error('Conversion WebP impossible');try{const up=await apiFetch('/api/v10/storage/templates/'+encodeURIComponent(r.id),{method:'PUT',headers:{'Content-Type':'image/webp'},body:blob});if(up.ok){const meta=await up.json();await api('references','PUT',r.id,{...r,storagePath:meta.path,imageUrl:meta.url});await refresh();return}}catch{}const image=c.toDataURL('image/webp',.62);if(image.length>80000)throw Error('Image trop volumineuse');await api('references','PUT',r.id,{...r,image});await refresh()}
function openRef(r){
 const d=el('div',null,'detail-layout'),info=el('div'),type=el('p'),colors=el('div'),notes=el('div');
 d.append(picture(r));info.append(type,colors,notes);
 function draw(data){
  $('dialogTitle').textContent=data.id+' — '+data.name;type.textContent=[data.type,data.style].filter(Boolean).join(' · ');
  colors.replaceChildren(swatches(data.palette));
  notes.replaceChildren(...[['Composition','comp'],['Typographie estimée','font'],['Overlays / effets','effects'],['Principe','tip']].flatMap(([label,key])=>[el('h3',label),el('p',data[key]||'Non renseigné')]));
 }
 draw(r);
 if(r.dimensions)info.append(el('p','Dimensions source : '+r.dimensions.join(' × ')));
 const uploadLabel=el('label','Importer une image autorisée dans ton espace privé'),input=el('input');input.type='file';input.accept='image/jpeg,image/png,image/webp';
 input.onchange=async()=>{try{await attachImage(r,input.files[0]);openRef(catalog.references.find(x=>x.id===r.id));notify('Image enregistrée.')}catch(e){notify(e.message)}};
 uploadLabel.append(input);
 const edit=mountLiveCardEditor({
  title:'Modifier la référence en direct',
  fields:[{key:'name',label:'Nom',required:true},{key:'style',label:'Style',required:true},{key:'palette',label:'Palette HEX',required:true},{key:'font',label:'Typographie',multiline:true,max:1800},{key:'comp',label:'Composition',multiline:true,max:2200},{key:'effects',label:'Effets et overlays',multiline:true,max:1800},{key:'tip',label:'Principe',multiline:true,max:1800}],
  read:key=>key==='palette'?(r.palette??[]).join(', '):r[key],
  draft(values){
   const palette=values.palette.split(/[\s,;]+/).filter(Boolean).map(x=>x.toUpperCase());
   if(!values.name.trim()||!values.style.trim()||!palette.length||palette.length>12||palette.some(x=>!/^#[0-9A-F]{6}$/.test(x)))return null;
   return {...r,...Object.fromEntries(Object.entries(values).map(([k,v])=>[k,v.trim()])),palette};
  },
  onPreview:draw,onRestore:()=>draw(r),
  async onSave(data){await api('references','PUT',r.id,data);await refresh();renderLibrary();openRef(catalog.references.find(x=>x.id===r.id));notify('Référence mise à jour.');}
 });
 const acts=el('div',null,'actions');acts.append(btn('Utiliser cette référence',()=>useRef(r),'primary'));
 if(!base.references.some(b=>b.id===r.id))acts.append(btn('Supprimer référence',async()=>{if(!confirm('Supprimer cette référence ?'))return;await api('references','DELETE',r.id);await apiFetch('/api/v10/storage/templates/'+encodeURIComponent(r.id),{method:'DELETE'}).catch(()=>{});await refresh();$('detail').close();renderLibrary();notify('Référence supprimée.')}));
 info.append(uploadLabel,edit,acts);d.append(info);$('dialogBody').replaceChildren(d);if(!$('detail').open)$('detail').showModal();
}
$('closeDialog').onclick=()=>$('detail').close();
async function toggleFavorite(r){try{if(favorites.has(r.id)){await api('favorites','DELETE',r.id);favorites.delete(r.id)}else{await api('favorites','PUT',r.id,{reference:r.id});favorites.add(r.id)}renderLibrary()}catch(e){notify(e.message)}}
function renderLibrary(){const q=$('search').value.trim().toLowerCase(),f=$('filter').value,allowed=new Set(optionsFor(catalog,f).refs.map(x=>x.id));const matches=catalog.references.filter(r=>(f==='all'||r.cmd===f||allowed.has(r.id))&&(!$('favOnly').checked||favorites.has(r.id))&&(!q||[r.name,r.id,r.style,r.type,r.comp,r.effects].join(' ').toLowerCase().includes(q)));$('libraryMeta').textContent=matches.length+' référence'+(matches.length!==1?'s':'')+' disponible'+(matches.length!==1?'s':'');$('grid').replaceChildren(...matches.map(r=>{const card=el('article',null,'ref-card'),body=el('div',null,'ref-body'),a=el('div',null,'ref-actions');body.append(el('small',r.id),el('h3',r.name),el('small',r.style),swatches(r.palette));a.append(btn('Fiche',()=>openRef(r)),btn('Utiliser',()=>useRef(r),'primary'),btn(favorites.has(r.id)?'★':'☆',()=>toggleFavorite(r)));body.append(a);card.append(picture(r),body);return card}));if(!matches.length)$('grid').append(el('p','Aucune référence correspondante.'))}
for(const k of ['search','filter','favOnly'])$(k).addEventListener('input',renderLibrary);
$('addRef').onclick=()=>{const f=el('form'),inputs={};$('dialogTitle').textContent='Nouvelle référence';for(const [k,label] of [['id','Identifiant unique'],['name','Nom'],['style','Style (kebab-case)'],['type','Famille'],['palette','Palette HEX'],['comp','Composition'],['font','Typographie'],['effects','Overlays'],['tip','Principe']]){const l=el('label',label),i=el(['comp','effects','tip'].includes(k)?'textarea':'input');i.required=['id','name','style','palette'].includes(k);l.append(i);f.append(l);inputs[k]=i}const l=el('label','Catégorie'),c=el('select');select(c,catalog.categories.map(x=>[x.cmd,x.name]),'churcheventflyer');l.append(c);f.append(l);const imageLabel=el('label','Image autorisée (facultative)'),i=el('input');i.type='file';i.accept='image/jpeg,image/png,image/webp';imageLabel.append(i);f.append(imageLabel,el('button','Enregistrer','primary'));f.onsubmit=async e=>{e.preventDefault();const d=Object.fromEntries(Object.entries(inputs).map(([k,v])=>[k,v.value.trim()]));if(catalog.references.some(r=>r.id===d.id))return notify('Identifiant déjà utilisé.');d.palette=d.palette.split(/[,\s]+/).filter(Boolean);d.cmd=c.value;try{if(i.files[0])await attachImage(d,i.files[0]);else await api('references','PUT',d.id,d);await refresh();$('detail').close();renderLibrary();notify('Référence ajoutée.')}catch(e){notify(e.message)}};$('dialogBody').replaceChildren(f);$('detail').showModal()};
function renderProjects(){
 const list=$('projectList');
 list.replaceChildren(...projects.map(p=>{
  let saved=p;
  const card=el('article',null,'panel project project-live'),info=el('div'),actions=el('div',null,'actions');
  const title=el('h3',p.name),meta=el('p',null,'muted');
  const paint=project=>{title.textContent=project.name;meta.textContent=(project.state?.command||'')+' · '+new Date(project.updatedAt).toLocaleString('fr');};
  paint(saved);info.append(title,meta);
  const edit=mountLiveCardEditor({
   title:'Renommer le projet en direct',fields:[{key:'name',label:'Nom du projet',required:true,max:140}],
   read:()=>saved.name,draft:({name})=>name.trim()?{...saved,name:name.trim()}:null,
   onPreview:paint,onRestore:()=>paint(saved),onSave:async next=>{
    saved=await api('projects','PUT',saved.id,{name:next.name,state:{...saved.state,projectName:next.name},command:saved.command});
    projects=projects.map(x=>x.id===saved.id?saved:x);
    if(currentId===saved.id)$('projectName').value=saved.name;
    paint(saved);
   }
  });
  actions.append(btn('Ouvrir',()=>load(saved.state,saved.id,saved.command),'primary'),btn('Copier',()=>copy(saved.command||generate(catalog,saved.state))),btn('Supprimer',async()=>{
   if(!confirm('Supprimer ce projet ?'))return;
   try{await api('projects','DELETE',saved.id);projects=projects.filter(x=>x.id!==saved.id);if(currentId===saved.id)currentId=null;renderProjects();}catch(error){notify(error.message);}
  }));
  card.append(info,actions,edit);return card;
 }));
 if(!projects.length)list.append(el('p','Aucun projet enregistré.'));
}

$('exportProjects').onclick=()=>download(JSON.stringify(projects,null,2),'5design-projets.json','application/json');$('importProjects').onchange=async e=>{try{const file=e.target.files[0];if(!file)return;if(file.size>2e6)throw Error('Fichier trop volumineux');const a=JSON.parse(await file.text());if(!Array.isArray(a)||a.length>100||a.some(p=>!p.state||typeof p.name!=='string'||!commands.some(c=>c[0]===p.state.command)))throw Error('Export invalide');for(const p of a)await api('projects','PUT',crypto.randomUUID(),{name:p.name,state:p.state,command:p.state.designIR?compileDesignIR(p.state.designIR).outputs?.command??'':typeof p.command==='string'?p.command:generate(catalog,p.state)});await refresh();renderProjects();notify('Import terminé sans écrasement.')}catch(e){notify(e.message)}};
$('guideCommands').replaceChildren(...catalog.categories.map(c=>{const d=el('details');d.append(el('summary',c.name+' — /'+c.cmd),el('p','Données : '+c.inputs),el('p','Styles : '+c.styles.join(', ')),el('p','Règle : '+c.rule),btn('Utiliser',()=>load({...state(),command:c.cmd,reference:'auto',style:'auto'})));return d}),...Object.entries(catalog.aliases).map(([a,v])=>{const d=el('details');d.append(el('summary','/'+a),el('p','Alias de /'+v.category+' · '+v.refs.join(', ')));return d}));
reset();$('startup').hidden=true;await loadPreferences();try{await refresh();const [me,reps,mems,convs]=await Promise.all([apiFetch('/auth/session').then(r=>r.json()),apiFetch('/api/v10/visual_reports').then(r=>r.ok?r.json():[]).catch(()=>[]),apiFetch('/api/v10/context_summaries').then(r=>r.ok?r.json():[]).catch(()=>[]),apiFetch('/api/v10/conversations').then(r=>r.ok?r.json():[]).catch(()=>[])]);savedReports=Array.isArray(reps)?reps:[];renderSavedReports();const defMem=(Array.isArray(mems)?mems:[]).find(x=>x.projectId===(currentId||'default'));if(defMem?.summary){compressedMemory=defMem.summary}const defConv=(Array.isArray(convs)?convs:[]).find(x=>x.projectId===(currentId||'default'));if(Array.isArray(defConv?.messages)&&defConv.messages.length){chatHistory=defConv.messages;for(const m of chatHistory)chatBubble(m.role,m.content)}updateContextMeter();$('accountEmail').textContent=me.email||'Mon espace';$('connection').textContent='● Supabase connecté';if(!$('library').hidden)renderLibrary();if(!$('projects').hidden)renderProjects();update()}catch(e){$('connection').textContent='Connexion indisponible';notify(e.message)}
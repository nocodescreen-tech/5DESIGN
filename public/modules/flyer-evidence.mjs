import {assertOriginalMatch,originalFingerprint,originalTypes,maxOriginalBytes} from './original-artwork.mjs';
const labels={absent:'Absent',added:'Ajouté',moved:'Placement',text:'Texte',color:'Couleur',uncertain:'À vérifier', 'brief-conflict':'En conflit avec le brief'};
const zones={
  header:{top:0,bottom:.27},middle:{top:.21,bottom:.55},footer:{top:.82,bottom:1}
};
const el=(tag,text)=>Object.assign(document.createElement(tag),text===undefined?{}:{textContent:text});
function action(label,fn){const b=el('button',label);b.type='button';b.className='secondary';b.onclick=fn;return b;}
function field(name,input){const label=el('label',name);label.append(input);return label;}
function upload(id){const input=el('input');input.type='file';input.accept=originalTypes.join(',');input.id=id;return input;}
function fileOK(file){return file&&originalTypes.includes(file.type)&&file.size>0&&file.size<=maxOriginalBytes;}
function canvasJpeg(canvas){
 for(const size of [1,.84,.70,.56]){
  const target=size===1?canvas:el('canvas');
  if(size!==1){target.width=Math.max(1,Math.round(canvas.width*size));target.height=Math.max(1,Math.round(canvas.height*size));target.getContext('2d').drawImage(canvas,0,0,target.width,target.height);}
  for(const quality of [.86,.72,.58,.43,.30]){
   const bytes=target.toDataURL('image/jpeg',quality);
   if(bytes.length<=95000)return bytes;
  }
 }
 throw Error('Aperçu trop détaillé pour l’analyse.');
}
function crop(im,zone,alternate=false){
 const canvas=el('canvas'),top=Math.floor(zone.top*im.height),height=Math.max(1,Math.min(im.height-top,Math.ceil(zone.bottom*im.height)-top));
 const scale=Math.min(alternate?1.35:1.65,1240/Math.max(im.width,height));
 canvas.width=Math.round(im.width*scale)||1;canvas.height=Math.round(height*scale)||1;
 const ctx=canvas.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);
 if(alternate)ctx.filter='grayscale(1) contrast(1.13)';
 ctx.drawImage(im,0,top,im.width,height,0,0,canvas.width,canvas.height);return canvasJpeg(canvas);
}
function pair(a,b){
 const canvas=el('canvas'),panels=[a,b],h=710,w=470,space=38;canvas.width=w*2+space;canvas.height=h+42;
 const ctx=canvas.getContext('2d');ctx.fillStyle='#f0f0f0';ctx.fillRect(0,0,canvas.width,canvas.height);
 ctx.fillStyle='#202020';ctx.font='bold 20px sans-serif';ctx.textAlign='center';
 panels.forEach((im,i)=>{
  const start=i*(w+space);ctx.fillText(i?'2. RENDU':'1. ORIGINAL',start+w/2,27);
  const scale=Math.min(w/im.width,h/im.height),pw=im.width*scale,ph=im.height*scale;
  ctx.drawImage(im,start+(w-pw)/2,42,pw,ph);
 });
 return canvasJpeg(canvas);
}
function reportExcerpt(compiled){
 // Send the reviewed observations, not the Studio template. Keep priority
 // fields from every zone even when the full report is too long to send.
 const data=compiled.data;
 const compact={source:data.source.fileName,canvas:data.canvas,zones:data.zones.map(z=>({zone:z.label,sections:Object.fromEntries(['inventory','geometry','typography','palette','photography','layers','uncertainty'].filter(k=>z.sections[k]).map(k=>[k,z.sections[k].slice(0,400)]))})), corrections:data.review?.corrections??[]};
 if(compiled.brief.length<=13500)return compiled.brief;
 // Shorten individual observations, never slice otherwise-valid JSON.
 for(const size of [400,240,120]){for(const z of compact.zones)for(const k of Object.keys(z.sections))z.sections[k]=z.sections[k].slice(0,size);const text=JSON.stringify(compact);if(text.length<=13500)return text;}
 throw Error('Le brief est trop long pour la comparaison visuelle.');
}
export function mountFlyerEvidence({getDraft,getOriginal,run,copy}){
 const panel=el('details');panel.className='source-evidence';panel.id='sourceEvidence';panel.hidden=true;
 const source=upload('flyerEvidenceSource'),rendered=upload('flyerEvidenceRender');
 const area=el('select');area.id='flyerEvidenceArea';
 for(const [v,name] of [['footer','Bas : contacts et adresses'],['header','Haut : date et logo'],['middle','Milieu : slogan et texte']]){const opt=el('option',name);opt.value=v;area.append(opt);}
 const status=el('p');status.setAttribute('role','status');
 const preview=el('img');preview.alt='Aperçu de la zone ou des deux images analysées';preview.hidden=true;
 const result=el('div');result.id='flyerEvidenceResult';
 let version=0;
 function clean(){version++;ocrButton.disabled=false;compareButton.disabled=false;status.textContent='';result.replaceChildren();preview.hidden=true;preview.removeAttribute('src');}
 function reset(){panel.open=false;source.value='';rendered.value='';clean();}
 source.onchange=rendered.onchange=area.onchange=clean;
 async function inspect(compare){
  const shot=getDraft();if(!shot?.reportOnly)return;
  const selected=source.files[0]??getOriginal(shot.report),target=rendered.files[0];
  if(!fileOK(selected)){status.textContent='Choisis l’original JPEG, PNG ou WebP (25 Mo maximum).';return;}
  if(compare&&!fileOK(target)){status.textContent='Ajoute aussi le rendu généré à comparer.';return;}
  clean();ocrButton.disabled=true;compareButton.disabled=true;const task=version,brief=shot.exports;
  const current=()=>task===version&&getDraft()===shot&&(!compare||shot.exports===brief);
  status.textContent=compare?'Comparaison en cours…':'Deux lectures de la même zone en cours…';
  let bitmap,other;
  try{
   bitmap=await createImageBitmap(selected);
   const sourceSize={width:bitmap.width,height:bitmap.height},sourceInfo={...sourceSize,mimeType:selected.type,byteLength:selected.size,sha256:await originalFingerprint(selected)};
   const identified=assertOriginalMatch(shot.report,sourceInfo);
   if(!current())return;
   if(compare)other=await createImageBitmap(target);
   if(!current())return;
   const visual=compare?pair(bitmap,other):crop(bitmap,zones[area.value]);
   preview.src=visual;preview.hidden=false;
   const response=compare?await run('compare-flyer',{original:crop(bitmap,{top:0,bottom:1}),render:crop(other,{top:0,bottom:1}),pairedPreview:visual,brief:reportExcerpt(brief),sourceSize,renderSize:{width:other.width,height:other.height}}):
    await run('verify-small-text',{images:[visual,crop(bitmap,zones[area.value],true)]});
   if(!current()){if(task===version)status.textContent='Le brief a changé. Relance la comparaison avec la version corrigée.';return;}
   const sourceNote=identified?'':' Rapport ancien : seules les dimensions du fichier source ont été vérifiées.';
   if(compare){
    const m=response.measurements;
    status.textContent=(response.status==='unavailable'?'Comparaison visuelle indisponible.':'Observations visuelles à vérifier.')+sourceNote;
    result.append(el('p','Cadrage mesuré : '+m.sourceSize.width+' × '+m.sourceSize.height+' px (original), '+m.renderSize.width+' × '+m.renderSize.height+' px (rendu). '+(m.sameRatio?'Même rapport largeur/hauteur.':'Rapports largeur/hauteur différents.')));
    if(response.findings.length){const list=el('ul');for(const f of response.findings)list.append(el('li',(labels[f.kind]??'Observation')+' : '+f.detail));result.append(list);}
    else if(response.status!=='unavailable')result.append(el('p','Aucun écart relevé dans cette analyse ; cela ne garantit pas l’identité des images.'));
   }else{
    status.textContent=(response.status==='unavailable'?'Lecture indisponible.':'Deux lectures comparées. Vérifie les lignes sur l’aperçu avant de les reprendre.')+sourceNote;
    if(response.agreed.length){
     const list=el('ul');for(const line of response.agreed)list.append(el('li',line));result.append(list,action('Copier les lignes concordantes',()=>copy(response.agreed.join('\n'))));
    }else if(response.status!=='unavailable')result.append(el('p','Aucune ligne confirmée par les deux lectures.'));
    if(response.uncertainCount)result.append(el('p',response.uncertainCount+' ligne(s) ou fragment(s) non concordant(s), non recopié(s).'));
   }
  }catch(error){if(current())status.textContent=error.message==='NVIDIA_ERROR'?'L’analyse est indisponible pour cette image.':error.message;}
  finally{bitmap?.close();other?.close();if(task===version){ocrButton.disabled=false;compareButton.disabled=false;}}
 }
 const ocrButton=action('Vérifier les petits textes',()=>inspect(false)),compareButton=action('Comparer le rendu à l’original et au brief',()=>inspect(true));
 panel.append(el('summary','Vérifier les textes et le rendu'),el('p','L’original reste temporaire. Une vérification envoie seulement des aperçus réduits ou des recadrages, pas le fichier original. Rien n’est ajouté au brief sans ton choix.'),field('Image originale à vérifier',source),field('Zone de texte',area),ocrButton,field('Rendu généré à comparer',rendered),compareButton,status,preview,result);
 return {panel,reset};
}

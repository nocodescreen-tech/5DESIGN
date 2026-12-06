// The source bitmap is read-only. The artwork composed here is a separate export.
const MAX_PIXELS=16_000_000,MAX_SIDE=8192,HISTORY_LIMIT=60;
const el=(tag,text,className)=>{const node=document.createElement(tag);if(text)node.textContent=text;if(className)node.className=className;return node;};
const field=(title,input)=>{const label=el('label',title);label.append(input);return label;};
const button=(title,action,style='secondary')=>{const b=el('button',title,style);b.type='button';b.onclick=action;return b;};
const clamp=(x,max)=>Math.min(Math.max(x,0),max);
export function normalizeRasterOverlay(layer){
 const v=layer??{};
 const num=(key,backup,max=100)=>Number.isFinite(v[key])?clamp(v[key],max):backup;
 const width=Math.max(1,num('width',65)),height=Math.max(1,num('height',12));
 return {kind:v.kind==='rect'?'rect':'text',text:typeof v.text==='string'?v.text.slice(0,200):'',color:/^#[0-9a-f]{6}$/i.test(v.color??'')?v.color:'#ffffff',
  x:Math.min(num('x',10),100-width),y:Math.min(num('y',80),100-height),width,height,
  opacity:num('opacity',100),size:Math.max(1,num('size',5,20))};
}
export function paintRasterOverlays(ctx,width,height,layers){
 for(const raw of layers){
  const l=normalizeRasterOverlay(raw),x=l.x/100*width,y=l.y/100*height,w=l.width/100*width,h=l.height/100*height;
  ctx.save();
  ctx.globalAlpha=l.opacity/100;ctx.fillStyle=l.color;
  if(l.kind==='rect')ctx.fillRect(x,y,w,h);
  else if(l.text){
   const font=Math.max(1,width*l.size/100);
   ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();
   ctx.font='700 '+font+'px system-ui, sans-serif';ctx.textBaseline='top';
   l.text.split(/\r?\n/).forEach((line,i)=>ctx.fillText(line,x,y+i*font*1.16,w));
  }
  ctx.restore();
 }
}
export function mountRasterOverlayEditor(){
 const panel=el('details',null,'raster-edit');panel.id='rasterOverlayEditor';panel.hidden=true;
 const canvas=el('canvas');canvas.setAttribute('aria-label','Aperçu des retouches sur le flyer');canvas.setAttribute('role','img');
 const list=el('select');list.id='rasterOverlayList';
 const controls=el('div',null,'raster-controls'),form=el('div',null,'raster-fields');
 const hint=el('p',null,'muted');hint.setAttribute('role','status');
 let source=null,snapshot=null,draft=null,history=[],index=0;
 const values={};
 const addField=(key,label,input)=>{values[key]=input;form.append(field(label,input));};
 const message=text=>{hint.textContent=text;};
 const active=()=>panel.open&&Boolean(source);
 const canExport=()=>source&&source.width<=MAX_SIDE&&source.height<=MAX_SIDE&&source.width*source.height<=MAX_PIXELS;
 const copy=value=>structuredClone(value);
 const current=()=>history[index]??{layers:[],selected:-1};
 function preview(){
  if(!active()||!snapshot?.naturalWidth)return;
  const scale=Math.min(1,960/Math.max(source.width,source.height));
  const width=Math.max(1,Math.round(source.width*scale)),height=Math.max(1,Math.round(source.height*scale));
  if(canvas.width!==width)canvas.width=width;if(canvas.height!==height)canvas.height=height;
  const ctx=canvas.getContext('2d');ctx.clearRect(0,0,width,height);ctx.drawImage(snapshot,0,0,width,height);
  paintRasterOverlays(ctx,width,height,(draft??current()).layers);
 }
 function sync(){
  const {layers,selected}=current(),layer=layers[selected];
  const opt=layers.map((l,i)=>{const o=el('option',(i+1)+' · '+(l.kind==='rect'?'Rectangle':l.text.split('\n')[0].trim().slice(0,45)||'Texte vide'));o.value=i;return o;});
  list.replaceChildren(...opt);list.disabled=!layers.length;list.value=String(selected);
  form.hidden=!layer;remove.disabled=!layer;front.disabled=!layer||selected>=layers.length-1;back.disabled=!layer||selected<=0;
  undo.disabled=index===0;redo.disabled=index>=history.length-1;save.disabled=!canExport()||!layers.length;
  addText.disabled=addRect.disabled=layers.length>=24;
  if(layer)for(const [k,input] of Object.entries(values)){input.value=layer[k];input.parentElement.hidden=(k==='size'||k==='text')&&layer.kind==='rect';}
  preview();
 }
 function commit(next){
  draft=null;
  history=[...history.slice(0,index+1),next].slice(-HISTORY_LIMIT-1);
  index=history.length-1;sync();
 }
 function add(kind){
  if(current().layers.length>=24)return;
  message('');
  const next=copy(current());next.layers.push(normalizeRasterOverlay({kind,color:kind==='rect'?'#172331':'#ffffff'}));next.selected=next.layers.length-1;commit(next);
  values[kind==='rect'?'color':'text'].focus();
 }
 function reorder(shift){
  const next=copy(current()),i=next.selected,j=i+shift;
  if(i<0||j<0||j>=next.layers.length)return;
  [next.layers[i],next.layers[j]]=[next.layers[j],next.layers[i]];next.selected=j;commit(next);
 }
 function changed(){
  const next=copy(current());if(!next.layers[next.selected])return;
  const layer={...next.layers[next.selected]};
  for(const [key,control] of Object.entries(values))if(control.value!=='')layer[key]=control.type==='number'?Number(control.value):control.value;
  if(layer.kind==='text')layer.text=values.text.value;
  next.layers[next.selected]=normalizeRasterOverlay(layer);return next;
 }
 addField('text','Texte ajouté',el('textarea'));values.text.maxLength=200;values.text.rows=2;
 addField('color','Couleur',el('input'));values.color.type='color';
 for(const [key,label,min,max] of [['x','Position X (%)',0,100],['y','Position Y (%)',0,100],['width','Largeur (%)',1,100],['height','Hauteur (%)',1,100],['size','Taille du texte (% largeur)',1,20],['opacity','Opacité (%)',0,100]]){
  const n=el('input');n.type='number';n.step='.1';n.min=min;n.max=max;addField(key,label,n);
 }
 form.addEventListener('input',()=>{draft=changed();preview();});
 form.addEventListener('change',()=>{const next=changed();if(next&&JSON.stringify(current())!==JSON.stringify(next))commit(next);else{draft=null;sync();}});
 list.onchange=()=>{current().selected=Number(list.value);draft=null;sync();};
 const addText=button('Ajouter du texte',()=>add('text')),addRect=button('Ajouter un rectangle',()=>add('rect'));
 const undo=button('Annuler',()=>{if(index>0){draft=null;index--;sync();}}),redo=button('Rétablir',()=>{if(index<history.length-1){draft=null;index++;sync();}});
 const front=button('Avancer le calque',()=>reorder(1)),back=button('Reculer le calque',()=>reorder(-1));
 const remove=button('Retirer le calque',()=>{const next=copy(current());if(next.selected<0)return;next.layers.splice(next.selected,1);next.selected=Math.min(next.selected,next.layers.length-1);commit(next);});
 const save=button('Exporter la copie retouchée (PNG)',()=>{
  if(!canExport()||!snapshot?.naturalWidth)return;
  const target=source,result=el('canvas');result.width=target.width;result.height=target.height;
  try{
   const ctx=result.getContext('2d');if(!ctx)throw Error();
   ctx.drawImage(snapshot,0,0,target.width,target.height);paintRasterOverlays(ctx,target.width,target.height,current().layers);
   result.toBlob(blob=>{
    result.width=result.height=1;
    if(target!==source)return;
    if(!blob){message('PNG impossible à exporter.');return;}
    const url=URL.createObjectURL(blob),a=el('a');
    a.href=url;a.download=target.fileName.replace(/\.[^.]+$/,'')+'-retouche.png';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
    message('Copie PNG exportée au format natif. L’original est intact.');
   },'image/png');
  }catch{result.width=result.height=1;message('Ce navigateur ne peut pas exporter cette image à sa résolution native.');}
 },'primary');
 controls.append(addText,addRect,undo,redo);
 const options=el('div',null,'actions');options.append(front,back,remove);
 panel.append(el('summary','Retoucher une copie en direct'),el('p','Ajoute du texte ou des formes par-dessus le flyer. Le fond est verrouillé : ses éléments ne sont pas des calques séparés. Exporte le PNG avant de fermer, les retouches restent temporaires.','muted'),canvas,controls,field('Calque ajouté',list),options,form,save,hint);
 panel.addEventListener('toggle',()=>{if(active())sync();});
 function reset(){
  if(snapshot){snapshot.onload=null;snapshot.removeAttribute('src');}
  source=null;snapshot=null;canvas.width=canvas.height=1;draft=null;index=0;history=[];panel.hidden=true;panel.open=false;message('');
 }
 function load(options){
  reset();source=options;
  history=[{layers:[],selected:-1}];
  snapshot=new Image();snapshot.onload=preview;snapshot.src=options.url;
  panel.hidden=false;sync();
  if(!canExport())message('Aperçu disponible. Ce fichier dépasse la limite locale d’export natif (16 Mpx et 8 192 px par côté).');
 }
 return {panel,load,reset};
}
